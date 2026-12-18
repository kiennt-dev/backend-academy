import { strToU8 as enc, strFromU8 as dec, zipSync, unzipSync } from "fflate";
import {
  library,
  progress,
  State,
  Progress,
  Lesson,
  day,
  syncRubrics,
} from "./model";
import { download } from "./store";
export type Pack = {
  lessons?: Lesson[];
  supplement?: boolean;
  verified?: boolean;
  data?: Progress;
};
const bytes = (a: Uint8Array) => new Uint8Array(a);
const hash = async (a: Uint8Array) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(a))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
async function key(pass: string, salt: Uint8Array) {
  let base = await crypto.subtle.importKey(
    "raw",
    bytes(enc(pass)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: bytes(salt) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function backup(pack: Pack, pass = "", label = "Full") {
  let raw = enc(JSON.stringify(pack));
  if (raw.length > 64000000)
    throw Error("Dữ liệu vượt 64 MB. Hãy xuất riêng từng chương.");
  if (pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)),
      iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await key(pass, salt),
      bytes(raw),
    );
    raw = new Uint8Array(28 + encrypted.byteLength);
    raw.set(salt);
    raw.set(iv, 16);
    raw.set(new Uint8Array(encrypted), 28);
  }
  const manifest = {
    format: "BA1",
    created: Date.now(),
    encrypted: !!pass,
    sha256: await hash(raw),
  };
  download(
    "Academy-" + label + "-" + day() + ".zip",
    zipSync({
      "manifest.json": enc(JSON.stringify(manifest)),
      [pass ? "private.bin" : "academy.json"]: raw,
    }),
  );
}
export async function unpack(
  file: File,
  pass = "",
  base: Lesson[] = [],
): Promise<Pack> {
  if (file.size > 66000000) throw Error("Gói quá lớn");
  let total = 0;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter(f) {
      if (!["manifest.json", "private.bin", "academy.json"].includes(f.name))
        return false;
      total += f.originalSize;
      if (total > 65000000) throw Error("Gói vượt giới hạn giải nén");
      return true;
    },
  });
  let raw = files["academy.json"];
  if (files["manifest.json"]) {
    const m = JSON.parse(dec(files["manifest.json"]));
    if (m.format !== "BA1") throw Error("Sai phiên bản gói");
    if (m.encrypted) raw = files["private.bin"];
    if (!raw || m.sha256 !== (await hash(raw)))
      throw Error("Tệp hỏng hoặc nội dung không khớp");
    if (m.encrypted) {
      if (!pass) throw Error("Nhập mật khẩu rồi chọn lại tệp");
      try {
        raw = new Uint8Array(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: bytes(raw.slice(16, 28)) },
            await key(pass, raw.slice(0, 16)),
            bytes(raw.slice(28)),
          ),
        );
      } catch {
        throw Error("Sai mật khẩu hoặc dữ liệu hỏng");
      }
    }
  }
  if (!raw)
    throw Error("Không có academy.json. Hãy chọn gói bài học hoặc backup BA1.");
  const p = JSON.parse(dec(raw));
  if (p.supplements) {
    if (p.lessons || p.data)
      throw Error("Hãy tách gói bổ sung khỏi bản sao lưu");
    return {
      verified: !!files["manifest.json"],
      lessons: supplement(base, p.supplements),
      supplement: true,
    };
  }
  if (!p.lessons && !p.data) throw Error("Gói rỗng");
  return {
    verified: !!files["manifest.json"],
    lessons: p.lessons ? library.parse(p.lessons) : undefined,
    data: p.data ? progress.parse(p.data) : undefined,
  };
}
export function merge(old: Progress, incoming: Progress) {
  let d = structuredClone(old);
  Object.assign(d.rubrics, incoming.rubrics);
  for (const k of [
    "done",
    "marks",
    "text",
    "files",
    "answers",
    "reviews",
  ] as const)
    Object.assign(d[k], incoming[k]);
  for (const k of ["numbers", "days"] as const)
    for (let [name, n] of Object.entries(incoming[k]))
      d[k][name] =
        k === "days" || /^(quiz|exam:|other:)/.test(name)
          ? Math.max(d[k][name] || 0, n)
          : n;
  for (let [k, list] of Object.entries(incoming.history))
    d.history[k] = Array.from(
      new Map(
        [...list, ...(d.history[k] || [])].map((a) => [a.time, a]),
      ).values(),
    ).sort((a, b) => b.time - a.time);
  for (let c of incoming.custom)
    if (!d.custom.some((a) => a.front === c.front)) d.custom.push(c);
  if (incoming.current) d.current = incoming.current;
  if (Object.hasOwn(d.files, incoming.active)) d.active = incoming.active;
  if (incoming.exam) d.exam = incoming.exam;
  return d;
}
export function install(s: State, p: Pack, replace = false) {
  syncRubrics(s.lessons, s.data);
  if (p.lessons) {
    const incoming = p.lessons;
    s.previous = s.lessons;
    const merged = s.lessons.map(
      (l) => incoming.find((a) => a.id === l.id) ?? l,
    );
    if (!replace) {
      // Insert earlier numbered chapters ahead of a later demo while preserving existing custom order.
      for (const item of incoming) {
        if (s.lessons.some((a) => a.id === item.id)) continue;
        const numbered = /^PY-\d{2}\.\d{2}$/;
        const index =
          numbered.test(item.id) && !p.data
            ? merged.findIndex(
                (a) =>
                  a.course === item.course &&
                  numbered.test(a.id) &&
                  a.id > item.id,
              )
            : -1;
        if (index < 0) merged.push(item);
        else merged.splice(index, 0, item);
      }
    }
    s.lessons = library.parse(replace ? incoming : merged);
  }
  syncRubrics(s.lessons, s.data);
  if (p.data) {
    const input = structuredClone(p.data);
    if (p.lessons) syncRubrics(p.lessons, input);
    syncRubrics(
      s.lessons,
      input,
      !!p.lessons || !Object.keys(input.rubrics).length,
    );
    if (input.exam) {
      const ids = new Set(
        s.lessons.flatMap((l) =>
          [...l.quiz, ...l.tasks, ...(l.final ? [l.final.code] : [])].map(
            (q) => q.id,
          ),
        ),
      );
      if (!input.exam.ids.length || input.exam.ids.some((id) => !ids.has(id)))
        throw Error(
          "Nạp đúng bài của kỳ thi đang dở trước khi khôi phục tiến độ.",
        );
    }
    s.data = replace ? input : merge(s.data, input);
  }
  if (!Object.keys(s.data.files).length) s.data.files["main.py"] = "";
  if (!Object.hasOwn(s.data.files, s.data.active))
    s.data.active = Object.keys(s.data.files)[0];
  if (!s.lessons.some((l) => l.id === s.data.current))
    s.data.current = s.lessons.find((l) => !l.draft)?.id || "";
}

// A supplement only targets an existing lesson. Validate the reconstructed
// lesson through the same schema before previewing it as a normal update.
function supplement(base: Lesson[], items: unknown) {
  if (!Array.isArray(items) || !items.length)
    throw Error("Danh sách bổ sung rỗng");
  const out = items.map((item) => {
    if (!item || typeof item !== "object")
      throw Error("Mục bổ sung không hợp lệ");
    const old = base.find((a) => a.id === item.id);
    if (!old) throw Error("Cần nạp bài gốc " + item.id + " trước");
    if (item.baseVersion !== old.version)
      throw Error("Cần đúng phiên bản " + item.baseVersion + " của " + item.id);
    if (!item.version || item.version === old.version)
      throw Error("Cần số phiên bản mới");
    const next = structuredClone(old);
    next.version = item.version;
    for (const k of ["sections", "quiz", "tasks", "terms", "cards"] as const) {
      if (item[k] !== undefined) {
        if (!Array.isArray(item[k])) throw Error("Cần một mảng cho " + k);
        Object.assign(next, { [k]: [...old[k], ...item[k]] });
      }
    }
    if (item.project) next.project = item.project;
    return next;
  });
  return library.parse(out);
}

export function conflicts(old: Progress, incoming: Progress) {
  return (["text", "files", "marks", "numbers", "reviews"] as const).flatMap(
    (group) =>
      Object.keys(incoming[group])
        .filter(
          (k) =>
            Object.hasOwn(old[group], k) &&
            JSON.stringify(old[group][k]) !==
              JSON.stringify(incoming[group][k]) &&
            !(group === "numbers" && /^(quiz|exam:|other:)/.test(k)),
        )
        .map((k) => ({
          group,
          k,
          key: group + ":" + k,
          local: old[group][k],
          incoming: incoming[group][k],
        })),
  );
}

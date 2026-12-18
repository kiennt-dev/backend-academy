import { Forms } from "./forms";
import { useState, useEffect } from "react";
import { Upload, PenLine, ArrowUp, ArrowDown, Download } from "lucide-react";
import {
  Lesson,
  lesson,
  library,
  day,
  fresh,
  date,
  syncRubrics,
} from "./model";
import { Pack, backup, install, unpack, conflicts } from "./backup";
import {
  useDB,
  toast,
  update,
  checkpoint,
  save,
  snapshot,
  points,
  Point,
  ensureSaved,
  openLesson,
  go,
  write,
  num,
  download,
} from "./store";
import { MD } from "./learning";
import { z } from "zod";
function message(e: unknown) {
  return e instanceof z.ZodError
    ? e.issues
        .slice(0, 4)
        .map((i) => i.path.join(".") + " · " + i.message)
        .join("\n")
    : String(e);
}
const newLesson = lesson.parse({
  id: "PY-01.01",
  title: "Bài mới",
  course: "Python",
  version: "1.0",
  chapter: "Chương 1",
  minutes: 30,
  priority: "Bắt buộc",
  draft: true,
  requires: [],
  goals: ["Viết mục tiêu"],
  sections: [{ title: "Mở đầu", body: "Nhập nội dung **Markdown**" }],
  tasks: [],
  quiz: [],
  terms: [],
  cards: [],
});
const json = (v: unknown) => JSON.stringify(v, null, 2);
function Composer({ item, close }: { item: Lesson; close: () => void }) {
  let [l, set] = useState(item),
    [raw, mode] = useState(false),
    [extra, edit] = useState(
      json({
        goals: item.goals,
        requires: item.requires,
        tasks: item.tasks,
        quiz: item.quiz,
        cards: item.cards,
        terms: item.terms,
        project: item.project,
        final: item.final,
      }),
    ),
    [error, err] = useState("");
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const patch = (p: Partial<Lesson>) => set({ ...l, ...p });
  const section = (i: number, p: Partial<Lesson["sections"][number]>) =>
    patch({
      sections: l.sections.map((s, j) => (i === j ? { ...s, ...p } : s)),
    });
  async function submit() {
    try {
      if (document.querySelector(".forms [role=alert]"))
        throw Error("Hãy sửa các giá trị JSON chưa hợp lệ.");
      let parsed = lesson.parse({ ...l, ...JSON.parse(extra) });
      await checkpoint("Trước khi soạn bài");
      update((_, s) => install(s, { lessons: [parsed] }), true);
      await ensureSaved();
      toast("Đã lưu " + parsed.id);
      close();
    } catch (e) {
      err(message(e));
    }
  }
  return (
    <div>
      <div className="bar sticky">
        <h3>Soạn bài</h3>
        <button className="right" onClick={close}>
          Hủy
        </button>
        <button className="primary" onClick={submit}>
          Lưu bài
        </button>
      </div>
      {error && <pre className="bad">{error}</pre>}
      <div className="pair">
        {(
          [
            "course",
            "chapter",
            "id",
            "title",
            "version",
            "priority",
            "minutes",
          ] as const
        ).map((k, i) => (
          <label key={k}>
            {
              [
                "Khóa học",
                "Chương",
                "Mã duy nhất",
                "Tiêu đề",
                "Phiên bản",
                "Ưu tiên",
                "Số phút",
              ][i]
            }
            <input
              value={l[k]}
              onChange={(e) =>
                patch({
                  [k]: k === "minutes" ? +e.target.value : e.target.value,
                })
              }
            />
          </label>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={l.draft}
          onChange={() => patch({ draft: !l.draft })}
        />{" "}
        Bản nháp · ẩn khỏi danh sách học
      </label>
      {l.sections.map((s, i) => (
        <section key={i}>
          <div className="bar">
            <b>Mục {i + 1}</b>
            <button
              onClick={() =>
                patch({ sections: l.sections.filter((_, j) => i !== j) })
              }
            >
              Xóa mục
            </button>
          </div>
          <input
            value={s.title}
            onChange={(e) => section(i, { title: e.target.value })}
          />
          <textarea
            rows={6}
            value={s.body}
            onChange={(e) => section(i, { body: e.target.value })}
          />
          <textarea
            rows={3}
            placeholder="Mã Python (nếu có)"
            value={s.code ?? ""}
            onChange={(e) => section(i, { code: e.target.value || undefined })}
          />
          <textarea
            placeholder="Giải thích sau ví dụ"
            value={s.after ?? ""}
            onChange={(e) => section(i, { after: e.target.value })}
          />
          <details>
            <summary>Xem trước</summary>
            <h2>{s.title}</h2>
            <MD>{s.body}</MD>
            <pre>{s.code}</pre>
            <MD>{s.after || ""}</MD>
          </details>
        </section>
      ))}
      <button
        onClick={() =>
          patch({
            sections: [...l.sections, { title: "Mục mới", body: "Nội dung" }],
          })
        }
      >
        + Thêm mục
      </button>
      <h3>Bài tập, quiz, thuật ngữ và dự án</h3>
      <p>
        Khi lưu cùng ID, bài cũ sẽ được thay thế. Tạo mã khác để lưu bản riêng.
      </p>
      <button
        onClick={() => {
          try {
            if (raw) {
              const { tasks, quiz, goals, requires } = JSON.parse(extra);
              if (![tasks, quiz, goals, requires].every(Array.isArray))
                throw Error("Thiếu mảng dữ liệu");
              lesson.parse({ ...l, ...JSON.parse(extra), draft: true });
            }
            if (document.querySelector(".forms [role=alert]"))
              throw Error("Sửa giá trị JSON trước khi chuyển.");
            mode(!raw);
            err("");
          } catch (e) {
            err(message(e));
          }
        }}
      >
        {raw ? "Dùng biểu mẫu" : "JSON nâng cao · thẻ, thuật ngữ và dự án"}
      </button>
      {raw ? (
        <textarea
          className="mono"
          rows={20}
          value={extra}
          onChange={(e) => edit(e.target.value)}
        />
      ) : (
        <Forms
          data={JSON.parse(extra)}
          change={(p) => edit(json({ ...JSON.parse(extra), ...p }))}
        />
      )}
    </div>
  );
}
export function Manage() {
  let s = useDB(),
    d = s.data,
    [pack, preview] = useState<Pack>(),
    [saved, list] = useState<Point[]>([]),
    [keep, choose] = useState<Record<string, boolean>>({}),
    [busy, lock] = useState(false),
    [pass, password] = useState(""),
    [error, err] = useState(""),
    [item, edit] = useState<Lesson>(),
    [replace, set] = useState(false),
    [filter, scope] = useState(""),
    [size, measure] = useState("");
  useEffect(() => {
    void points().then(list);
  }, [item, busy]);
  useEffect(() => {
    navigator.storage
      ?.estimate()
      .then((x) =>
        measure(
          ((x.usage || 0) / 1048576).toFixed(1) +
            " MB / " +
            Math.round((x.quota || 0) / 1048576) +
            " MB" +
            ((x.usage || 0) > (x.quota || 1) * 0.8 ? " · Sắp đầy" : ""),
        ),
      );
  }, [s.lessons.length]);
  async function run(f: () => Promise<void>) {
    if (busy) return;
    lock(true);
    err("");
    try {
      await f();
    } catch (e) {
      err(message(e));
    } finally {
      lock(false);
    }
  }
  function exportPack(p: Pack, name: string) {
    run(async () => {
      await backup(p, pass, name);
      if (name === "Full") write("backup", day());
      toast("Đã tạo tệp. Hãy kiểm tra trong thư mục tải xuống.");
    });
  }
  async function apply() {
    if (!pack) return;
    if (replace && !confirm("Ghi đè dữ liệu tương ứng bằng bản đã chọn?"))
      return;
    if (d.exam) throw Error("Hãy hoàn tất bài thi trước khi nhập.");
    const input = pack.data ? structuredClone(pack.data) : undefined;
    if (input && !replace)
      for (const { group, k, key } of collisions)
        if (keep[key]) delete input[group][k];
    await checkpoint("Trước khi nạp gói");
    const target =
      pack.lessons?.find((a) => !a.draft && a.id === input?.current) ??
      pack.lessons?.find((a) => !a.draft);
    update((_, st) => {
      install(st, { ...pack, data: input }, replace);
      if (target) st.data.current = target.id;
    }, true);
    await ensureSaved();
    if (document.body.classList.contains("save-error"))
      throw Error("Không lưu được. Hãy kiểm tra bộ nhớ.");
    preview(undefined);
    set(false);
    toast("Nạp thành công");
    if (target) go("hoc");
  }
  function move(i: number, j: number) {
    update((_, st) => {
      st.previous = st.lessons.slice();
      [st.lessons[i], st.lessons[j]] = [st.lessons[j], st.lessons[i]];
    });
  }
  let selected = s.lessons.filter(
    (l) =>
      !filter ||
      [l.id, l.course, l.course + " / " + l.chapter].includes(filter),
  );
  const collisions = pack?.data ? conflicts(d, pack.data) : [];
  async function restore(id?: number) {
    const old = await snapshot(id);
    if (!old) throw Error("Chưa có mốc khôi phục");
    preview({ lessons: old.lessons, data: old.data });
    choose({});
    set(true);
    window.scrollTo(0, 0);
  }
  if (item)
    return (
      <main>
        <Composer item={item} close={() => edit(undefined)} />
      </main>
    );
  return (
    <main>
      <div className="eyebrow">Thư viện cá nhân</div>
      <h1>Quản lý nội dung</h1>
      {(!d.text.backup || d.text.backup < day(-7)) && s.lessons.length > 0 && (
        <blockquote>
          Đã đến lúc xuất Full Backup. Mốc trên máy cũng sẽ mất nếu xóa dữ liệu
          trình duyệt.
        </blockquote>
      )}
      <p>
        Giáo trình và tiến độ nằm trong trình duyệt này. Chỉ nạp gói tin cậy.
        Hãy lưu một bản ZIP bên ngoài trước khi xóa dữ liệu hoặc đổi máy.
      </p>
      <div className="bar">
        <label className="btn primary">
          <Upload />
          Nạp ZIP
          <input
            hidden
            type="file"
            accept=".zip"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              preview(undefined);
              if (f)
                run(async () => {
                  const pack = await unpack(f, pass, s.lessons);
                  set(false);
                  choose({});
                  preview(pack);
                });
            }}
          />
        </label>
        <button disabled={!!d.exam} onClick={() => edit(newLesson)}>
          <PenLine />
          Soạn bài
        </button>
        <input
          aria-label="Mật khẩu"
          type="password"
          autoComplete="off"
          value={pass}
          onChange={(e) => password(e.target.value)}
          placeholder="Mật khẩu ZIP (tùy chọn)"
        />
      </div>
      {error && (
        <pre role="alert" className="bad">
          {error}
        </pre>
      )}
      {pack && (
        <div className="panel">
          <h3>Xem trước dữ liệu</h3>
          <p className={pack.verified ? "ok" : "muted"}>
            {pack.verified
              ? "Đã kiểm tra SHA-256 và cấu trúc dữ liệu."
              : "Đã kiểm tra cấu trúc. Gói này không có mã đối chiếu SHA-256."}
          </p>
          {pack.lessons?.some((a) => s.lessons.some((l) => a.id === l.id)) && (
            <p>
              Giữ ghi chú và lịch sử. Bài tập đổi đề hoặc kiểm thử cần nộp lại.
              Quiz thay đổi sẽ cần thi lại.
            </p>
          )}
          {!replace && collisions.length > 0 && (
            <section>
              <h3>{collisions.length} mục khác với dữ liệu trên máy</h3>
              <div className="bar">
                <button
                  onClick={() =>
                    choose(
                      Object.fromEntries(collisions.map((c) => [c.key, true])),
                    )
                  }
                >
                  Giữ tất cả trên máy
                </button>
                <button onClick={() => choose({})}>Dùng tất cả từ ZIP</button>
              </div>
              {collisions.map((c) => (
                <details key={c.key}>
                  <summary>
                    {c.k} · {keep[c.key] ? "Giữ trên máy" : "Dùng bản nhập"}
                  </summary>
                  <div className="pair">
                    {[c.local, c.incoming].map((v, i) => (
                      <label key={i}>
                        <input
                          type="radio"
                          name={c.key}
                          checked={i === 0 ? !!keep[c.key] : !keep[c.key]}
                          onChange={() => choose({ ...keep, [c.key]: i === 0 })}
                        />
                        {i ? " Bản nhập" : " Trên máy"}
                        <pre className="comparison">
                          {typeof v === "string" ? v : JSON.stringify(v)}
                        </pre>
                      </label>
                    ))}
                  </div>
                </details>
              ))}
            </section>
          )}
          {pack.supplement && (
            <p>Gói bổ sung · Nối thêm nội dung vào bài đã nạp.</p>
          )}
          {pack.lessons?.map((a) => (
            <details key={a.id}>
              <summary>
                {a.id} · {a.title} · v{a.version} ·{" "}
                {s.lessons.some((x) => x.id === a.id) ? "Cập nhật" : "Thêm mới"}
              </summary>
              <p>
                {a.sections.length} mục · {a.tasks.length} bài tập ·{" "}
                {a.quiz.length} câu hỏi
              </p>
              <MD>{a.sections[0].body}</MD>
              {s.lessons.find((x) => x.id === a.id) && (
                <p>
                  Phiên bản đang lưu ·{" "}
                  {s.lessons.find((x) => x.id === a.id)?.version}. Kiểm tra
                  phiên bản trước khi thay.
                </p>
              )}
              {a.requires
                .filter(
                  (k) =>
                    ![...s.lessons, ...pack.lessons!].some((v) => v.id === k),
                )
                .map((k) => (
                  <p key={k}>Chưa có bài tiên quyết {k}</p>
                ))}
            </details>
          ))}
          {pack.data && (
            <p>
              Có tiến độ · {Object.keys(pack.data.history).length} mục lịch sử ·{" "}
              {Object.keys(pack.data.files).length} tệp mã
            </p>
          )}
          <label>
            <input
              type="checkbox"
              disabled={pack.supplement}
              checked={replace}
              onChange={() => set(!replace)}
            />{" "}
            Ghi đè toàn bộ phần được nạp
          </label>
          <p>
            Mặc định hợp nhất lịch sử, giữ điểm cao hơn và ưu tiên nội dung, mã,
            ghi chú trong tệp khi trùng khóa.
          </p>
          <div className="bar">
            <button
              disabled={busy}
              className="primary"
              onClick={() => run(apply)}
            >
              Xác nhận nạp
            </button>
            <button onClick={() => preview(undefined)}>Hủy</button>
          </div>
        </div>
      )}
      <h2>Giáo trình · {s.lessons.length} bài</h2>
      {s.lessons.map((l, i) => (
        <div className="row" key={l.id}>
          <button
            className="ghost"
            disabled={l.draft}
            onClick={() => openLesson(l.id)}
          >
            {l.id} · {l.title}
          </button>
          <small>
            v{l.version} {l.draft ? "Nháp" : ""}
          </small>
          <button
            className="right"
            title="Lên"
            disabled={!i}
            onClick={() => move(i, i - 1)}
          >
            <ArrowUp />
          </button>
          <button
            title="Xuống"
            disabled={i === s.lessons.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown />
          </button>
          <button disabled={!!d.exam} onClick={() => edit(l)}>
            Sửa
          </button>
          <button
            onClick={() =>
              run(async () => {
                if (confirm("Xóa bài và giữ lại lịch sử theo mã bài?")) {
                  if (d.exam)
                    throw Error("Hãy hoàn tất bài thi trước khi xóa.");
                  await checkpoint("Trước khi xóa bài");
                  update((_, st) => {
                    st.previous = st.lessons;
                    st.lessons = st.lessons.filter((a) => a.id !== l.id);
                  });
                }
              })
            }
          >
            Xóa
          </button>
        </div>
      ))}
      {!!s.previous.length && (
        <button
          disabled={!!d.exam}
          onClick={() =>
            run(async () => {
              await checkpoint("Trước khi đổi giáo trình");
              update((_, st) => {
                [st.lessons, st.previous] = [st.previous, st.lessons];
                syncRubrics(st.lessons, st.data);
              }, true);
            })
          }
        >
          Đổi về giáo trình trước
        </button>
      )}
      <h2>Sao lưu & khôi phục</h2>
      <p>
        Full Backup gần nhất · {d.text.backup || "Chưa xuất"}　 /　 Bộ nhớ ước
        tính · {size || "—"}
      </p>
      <p>
        Đóng những tab khác trước khi sửa nội dung. Nhập mật khẩu ở trên để mã
        hóa AES-GCM trước khi xuất, hoặc để trống để lưu ZIP thường. Nếu quên
        mật khẩu, bạn sẽ không thể mở bản mã hóa. Dùng Nạp ZIP để khôi phục.
      </p>
      <div className="bar">
        <button
          className="primary"
          onClick={() => exportPack({ lessons: s.lessons, data: d }, "Full")}
        >
          <Download />
          Full Backup
        </button>
        <button onClick={() => exportPack({ data: d }, "Progress")}>
          Xuất tiến độ
        </button>
      </div>
      <div className="bar">
        <select value={filter} onChange={(e) => scope(e.target.value)}>
          <option value="">Tất cả giáo trình</option>
          {Array.from(
            new Set(
              s.lessons.flatMap((l) => [
                l.course,
                l.course + " / " + l.chapter,
                l.id,
              ]),
            ),
          ).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button
          disabled={!selected.length}
          onClick={() => exportPack({ lessons: selected }, "Course")}
        >
          Xuất nội dung
        </button>
      </div>
      <hr />
      <h3>Mốc khôi phục trên máy · {saved.length}/5</h3>
      <p>
        Giữ 5 mốc gần nhất trong trình duyệt. Hãy xuất ZIP riêng để phòng trường
        hợp xóa dữ liệu web.
      </p>
      <button
        disabled={busy}
        onClick={() =>
          run(async () => {
            await checkpoint("Mốc thủ công");
            toast("Đã lưu mốc");
          })
        }
      >
        Tạo mốc khôi phục
      </button>
      {saved.map((v) => (
        <button
          key={v.id}
          className="listitem"
          onClick={() => run(() => restore(v.id))}
        >
          {date(v.id)} · {v.label}
          <span className="right">Xem lại →</span>
        </button>
      ))}
      <hr />
      <button onClick={() => run(() => restore(saved[0]?.id))}>
        Xem bản trước lần nhập / xóa
      </button>{" "}
      <button
        onClick={() =>
          run(async () => {
            if (
              confirm("Xóa tiến độ, code và ghi chú? Giáo trình vẫn được giữ.")
            ) {
              await checkpoint("Trước khi đặt lại tiến độ");
              update((_, st) => {
                st.data = fresh().data;
                syncRubrics(st.lessons, st.data);
              });
            }
          })
        }
      >
        Đặt lại tiến độ
      </button>
    </main>
  );
}

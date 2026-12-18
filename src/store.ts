import { useSyncExternalStore } from "react";
import { createStore, get, getMany, promisifyRequest } from "idb-keyval";
import { State, Progress, fresh, schema, day, syncRubrics } from "./model";
const db = createStore(
  "backend-academy:" + location.pathname.replace(/index.html$/, ""),
  "state",
);
let state = fresh(),
  timer = 0,
  pending = Promise.resolve(),
  notice = "",
  msgTimer = 0;
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const emit = () => listeners.forEach((f) => f());
export function toast(s: string) {
  notice = s;
  emit();
  clearTimeout(msgTimer);
  msgTimer = window.setTimeout(() => {
    notice = "";
    emit();
  }, 4000);
}
export const useNotice = () => useSyncExternalStore(subscribe, () => notice);
export const useDB = () => useSyncExternalStore(subscribe, () => state);
let revision = 0,
  persisted: State | undefined,
  conflict = false;
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("ba:" + location.pathname.replace(/index.html$/, ""))
    : undefined;
export const useConflict = () =>
  useSyncExternalStore(subscribe, () => conflict);
function stale() {
  conflict = true;
  clearTimeout(timer);
  emit();
}
function same(a: State["lessons"], b: State["lessons"]) {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}
// Compare and write in a single IDB transaction, even without BroadcastChannel.
async function persist(value: State) {
  if (conflict || value === persisted) return;
  await db("readwrite", (store) => {
    const req = store.get("revision");
    req.onsuccess = () => {
      if ((req.result ?? 0) !== revision) {
        stale();
        return;
      }
      try {
        if (
          !persisted ||
          !same(value.lessons, persisted.lessons) ||
          !same(value.previous, persisted.previous)
        ) {
          store.put(
            { lessons: value.lessons, previous: value.previous },
            "library",
          );
        }
        store.put(value.data, "progress");
        store.put(revision + 1, "revision");
      } catch {
        store.transaction.abort();
      }
    };
    return promisifyRequest(store.transaction);
  });
  if (conflict) return;
  persisted = value;
  document.body.classList.remove("save-error");
  revision++;
  channel?.postMessage(revision);
}
export function save() {
  clearTimeout(timer);
  timer = 0;
  const value = state;
  pending = pending
    .then(() => persist(value))
    .catch(() => {
      toast("Không thể lưu. Hãy xuất bản sao ngay!");
      document.body.classList.add("save-error");
    });
  return pending;
}
export async function ensureSaved() {
  await save();
  if (conflict || document.body.classList.contains("save-error"))
    throw Error("Chưa lưu được. Hãy xuất bản sao trước khi tải lại.");
}
export function update(fn: (d: Progress, s: State) => void, immediate = false) {
  if (conflict) return toast("Tab đã cũ. Hãy tải lại trước khi sửa.");
  let v = {
    ...state,
    lessons: state.lessons.slice(),
    previous: state.previous.slice(),
    data: structuredClone(state.data),
  };
  fn(v.data, v);
  state = v;
  emit();
  clearTimeout(timer);
  if (immediate) void save();
  else timer = window.setTimeout(save, 260);
}
export const write = (k: string, v: string) =>
  update((d) => {
    d.text[k] = v;
  });
export const mark = (k: string, value?: boolean) =>
  update((d) => {
    d.marks[k] = value ?? !d.marks[k];
  });
export const num = (k: string, v: number) =>
  update((d) => {
    d.numbers[k] = v;
  });
export function log(
  d: Progress,
  k: string,
  score: number,
  code: string,
  detail: string,
) {
  (d.history[k] ??= []).unshift({ score, time: Date.now(), code, detail });
  d.done[k] = day();
}
export type Point = { id: number; label: string };
export async function points(): Promise<Point[]> {
  return (await get("points", db)) ?? [];
}
export async function checkpoint(label = "Trước khi đổi dữ liệu") {
  await ensureSaved();
  const point = { id: Date.now(), label };
  await db("readwrite", (store) => {
    const req = store.get("points");
    req.onsuccess = () => {
      const items: Point[] = [point, ...(req.result ?? [])];
      try {
        store.put(
          { lessons: state.lessons, data: state.data },
          "snapshot:" + point.id,
        );
        store.put(items.slice(0, 5), "points");
        for (const old of items.slice(5)) store.delete("snapshot:" + old.id);
      } catch {
        store.transaction.abort();
      }
    };
    return promisifyRequest(store.transaction);
  });
}
export async function snapshot(id?: number) {
  const raw = await get(id ? "snapshot:" + id : "snapshot", db);
  if (raw) return schema.parse(raw);
}
export async function load() {
  const [rev, contents, data] = await getMany(
    ["revision", "library", "progress"],
    db,
  );
  if (rev) {
    revision = rev;
    state = schema.parse({ ...contents, data });
    persisted = state;
  } else {
    const raw = await get("current", db);
    if (raw) state = schema.parse(raw);
  }
  syncRubrics(state.lessons, state.data);
  if (channel)
    channel.onmessage = (event) => {
      if (event.data > revision) stale();
    };
  window.addEventListener("pageshow", async (event) => {
    if (event.persisted && (await get("revision", db)) > revision) stale();
  });
  window.addEventListener("pagehide", () => {
    if (timer) save();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer) save();
  });
  let last = Date.now();
  for (const key of ["pointerdown", "keydown", "scroll", "touchmove", "focus"])
    window.addEventListener(key, () => (last = Date.now()), true);
  setInterval(() => {
    if (
      !conflict &&
      document.hasFocus() &&
      !document.hidden &&
      Date.now() - last < 180000
    )
      update((d) => {
        d.days[day()] = (d.days[day()] || 0) + 15;
      });
  }, 15000);
}
export function download(name: string, content: string | Uint8Array) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([typeof content === "string" ? content : new Uint8Array(content)]),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Đã sao chép");
  } catch {
    prompt("Sao chép nội dung", text);
  }
}
export function go(route: string) {
  location.hash = route;
  window.scrollTo(0, 0);
}
export const openLesson = (id: string, route = "hoc") => {
  update((d) => {
    d.current = id;
  });
  go(route);
};

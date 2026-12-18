import { useSyncExternalStore } from "react";
import { createStore, get, set } from "idb-keyval";
import { State, Progress, fresh, schema, day } from "./model";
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
export function save() {
  clearTimeout(timer);
  timer = 0;
  let value = state;
  pending = pending
    .then(() => set("current", value, db))
    .catch(() => {
      toast("Không thể lưu. Hãy xuất bản sao ngay!");
      document.body.classList.add("save-error");
    });
  return pending;
}
export function update(fn: (d: Progress, s: State) => void, immediate = false) {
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
export async function checkpoint() {
  await set("snapshot", state, db);
}
export async function snapshot() {
  return (await get("snapshot", db)) as State | undefined;
}
export async function load() {
  const raw = await get("current", db);
  if (raw) state = schema.parse(raw);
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
    if (!document.hidden && Date.now() - last < 180000)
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

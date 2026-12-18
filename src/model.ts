import { z } from "zod";
const txt = z.string().trim().min(1),
  safe = txt
    .regex(/^[a-zA-Z0-9][\w.-]{0,64}$/)
    .refine((s) => !(s in Object.prototype)),
  lines = z.array(txt),
  id = safe;
const test = z.object({
  args: z
    .array(z.union([z.number(), z.boolean(), z.string(), z.null()]))
    .default([]),
  expected: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  stdout: z.string().optional(),
  stdin: z.string().default(""),
});
const task = z.object({
  id,
  title: txt,
  level: z.number().int().min(1).max(5),
  required: z.boolean(),
  prompt: txt,
  starter: z.string(),
  hints: lines.min(1),
  solution: txt,
  why: txt,
  fn: safe.optional(),
  pure: z.boolean().default(false),
  helper: safe.optional(),
  tests: z.array(test).min(1),
});
const question = z
  .object({
    id,
    ask: txt,
    options: lines.default([]),
    answers: lines.min(1),
    explain: txt,
    topic: txt,
  })
  .refine(
    (q) =>
      new Set(q.options).size === q.options.length &&
      (!q.options.length || q.answers.every((a) => q.options.includes(a))),
  );
const card = z.object({ front: txt, back: txt });
const section = z.object({
  title: txt,
  body: txt,
  code: z.string().optional(),
  example: id.optional(),
  stdin: z.string().optional(),
  expected: z.string().optional(),
  after: z.string().optional(),
  image: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
  video: z.string().url().startsWith("https://").optional(),
});
export const lesson = z
  .object({
    id,
    title: txt,
    course: txt,
    chapter: txt,
    version: txt,
    draft: z.boolean().default(false),
    minutes: z.number().int().positive(),
    priority: txt,
    requires: lines,
    goals: lines.min(1),
    sections: z.array(section).min(1),
    tasks: z.array(task),
    quiz: z.array(question),
    cards: z.array(card),
    terms: z.array(card),
    project: z
      .object({
        title: txt,
        brief: txt,
        steps: lines.min(1),
        starter: txt,
        tests: txt,
        solution: txt,
      })
      .optional(),
  })
  .superRefine((l, c) => {
    if (!l.draft && (!l.quiz.length || !l.tasks.length))
      c.addIssue({
        code: "custom",
        message: "Bài chính thức cần bài tập và quiz",
      });
    if (!l.draft && l.tasks.some((t) => t.tests.length > 100))
      c.addIssue({ code: "custom", message: "Tối đa 100 ca cho một bài tập" });
    if (l.requires.includes(l.id))
      c.addIssue({ code: "custom", message: "Trùng điều kiện tiên quyết" });
  });
export const library = z.array(lesson).superRefine((ls, c) => {
  let ids = new Set<string>();
  for (let l of ls)
    for (let k of [
      l.id,
      ...l.tasks.map((t) => t.id),
      ...l.quiz.map((q) => q.id),
      ...l.sections.flatMap((s) => (s.example ? [s.example] : [])),
    ]) {
      if (ids.has(k)) c.addIssue({ code: "custom", message: "Trùng mã " + k });
      ids.add(k);
    }
});
export type Lesson = z.infer<typeof lesson>;
export type Task = Lesson["tasks"][number];
export type Q = Lesson["quiz"][number];
export type Card = z.infer<typeof card>;
const str = z.string(),
  n = z.number().nonnegative(),
  map = <T extends z.ZodTypeAny>(v: T) =>
    z
      .record(
        str.refine(
          (k) => !["__proto__", "constructor", "prototype"].includes(k),
        ),
        v,
      )
      .default({});
const attempt = z.object({ time: n, code: str, score: n, detail: str });
export const progress = z.object({
  current: str.default(""),
  text: map(str),
  marks: map(z.boolean()),
  numbers: map(n),
  history: map(z.array(attempt)),
  custom: z.array(card).default([]),
  reviews: map(z.object({ due: n, rank: n })),
  files: map(str),
  active: str.default("main.py"),
  days: map(n),
  done: map(str),
  answers: map(z.array(str)),
  exam: z.object({ kind: txt, ids: lines, until: n, start: n }).optional(),
  version: z.literal(1).default(1),
});
export type Progress = z.infer<typeof progress>;
export const schema = z.object({
  data: progress,
  lessons: library,
  previous: z.array(lesson).default([]),
});
export type State = z.infer<typeof schema>;
export const fresh = () =>
  schema.parse({ lessons: [], data: { files: { "main.py": "" } } });
export const day = (delta = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export const date = (t: number) => new Date(t).toLocaleString("vi-VN");
export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("đ", "d");
export function complete(l: Lesson, d: Progress) {
  return (
    !!d.marks["read" + l.id] &&
    d.numbers["quiz" + l.id] >= 80 &&
    l.tasks.every((t) => !t.required || passed(t, d))
  );
}
export function passed(t: Task, d: Progress) {
  return d.history[t.id]?.some((h) => h.score === 100);
}
export function cards(ls: Lesson[], d: Progress) {
  return [
    ...ls.flatMap((l) =>
      [
        ...l.cards,
        ...l.terms,
        ...l.quiz
          .filter((q) => d.marks["wrong" + q.id])
          .map((q) => ({
            front: q.ask,
            back: q.answers.join(", ") + " — " + q.explain,
          })),
      ].map((c) => ({ ...c, key: l.id + ":" + c.front })),
    ),
    ...d.custom.map((c, i) => ({ ...c, key: "own" + i })),
  ];
}
export const levels = [10, 20, 35, 60, 100];
export function awards(ls: Lesson[], d: Progress) {
  const xp: Record<string, number> = {};
  for (let l of ls) {
    if (complete(l, d)) xp[l.id] = 50;
    if (d.numbers["quiz" + l.id] >= 80) xp["quiz" + l.id] = 30;
    for (let t of l.tasks) if (passed(t, d)) xp[t.id] = levels[t.level - 1];
    if (l.project?.steps.every((_, i) => d.marks[l.id + "step" + i]))
      xp["da" + l.id] = 300;
  }
  for (let k in d.numbers)
    if (k.startsWith("exam:") && d.numbers[k] >= 80) xp[k] = 150;
  for (let k in d.done) if (k.startsWith("review:")) xp[k] = 25;
  return Object.values(xp).reduce((a, b) => a + b, 0);
}

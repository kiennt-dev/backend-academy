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
  expected: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.object({
      calls: z
        .array(
          z.object({
            inputs: z.string().max(4096),
            output: txt.max(4096),
            rules: z.string().default(""),
          }),
        )
        .min(1)
        .max(20),
    }),
  ]),
  stdout: z.string().optional(),
  stdin: z.string().default(""),
  substitute: z.tuple([z.number(), z.number()]).optional(),
  comment: z.boolean().optional(),
});
const worksheet = z
  .array(
    z
      .object({
        label: txt,
        accept: lines.min(1).optional(),
        rubric: txt.optional(),
        explain: txt.optional(),
        exact: z.boolean().optional(),
      })
      .refine(
        (x) => !!x.accept !== !!x.rubric,
        "Mỗi ô cần đáp án hoặc tiêu chí tự chấm",
      ),
  )
  .min(1)
  .max(40);
const task = z
  .object({
    id,
    title: txt,
    level: z.number().int().min(1).max(5),
    required: z.boolean(),
    prompt: txt,
    starter: z.string(),
    predict: z.boolean().optional(),
    hints: lines.min(1),
    solution: txt,
    why: txt,
    fn: safe.optional(),
    pure: z.boolean().default(false),
    helper: safe.optional(),
    tests: z.array(test).max(100),
    sheet: worksheet.optional(),
  })
  .refine(
    (t) => (t.sheet ? !t.tests.length : t.tests.length > 0),
    "Chọn phiếu trả lời hoặc bộ kiểm thử Python",
  );
const question = z
  .object({
    id,
    ask: txt,
    options: lines.default([]),
    answers: lines.min(1),
    explain: txt,
    topic: txt,
    level: z.number().int().min(1).max(5).optional(),
    feedback: z.record(z.string()).optional(),
  })
  .refine(
    (q) =>
      (!!q.options.length || q.answers.length === 1) &&
      new Set(q.answers).size === q.answers.length &&
      new Set(q.options).size === q.options.length &&
      (!q.options.length || q.answers.every((a) => q.options.includes(a))),
  );
const card = z.object({ front: txt, back: txt });
const section = z.object({
  title: txt,
  body: txt,
  demo: z.literal("split").optional(),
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
    final: z
      .object({
        minutes: z.number().int().min(1).max(180),
        code: task.refine((t) => !t.sheet),
        sheet: worksheet,
      })
      .optional(),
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
  const nodes = new Map(ls.map((l) => [l.id, l]));
  const seen = new Set<string>(),
    pending = new Set<string>();
  function visit(k: string) {
    if (pending.has(k)) {
      c.addIssue({ code: "custom", message: "Vòng lặp tiên quyết tại " + k });
      return;
    }
    if (seen.has(k)) return;
    pending.add(k);
    seen.add(k);
    nodes.get(k)?.requires.forEach(visit);
    pending.delete(k);
  }
  nodes.forEach((_, k) => visit(k));
  const finals = new Set<string>();
  for (const l of ls)
    if (l.final && !l.draft) {
      const k = chapterKey(l);
      if (finals.has(k))
        c.addIssue({
          code: "custom",
          message: "Mỗi chương chỉ có một đề tổng kết",
        });
      finals.add(k);
    }
  let ids = new Set<string>();
  for (let l of ls)
    for (let k of [
      l.id,
      ...l.tasks.map((t) => t.id),
      ...(l.final ? [l.final.code.id] : []),
      ...l.quiz.map((q) => q.id),
      ...l.sections.flatMap((s) => (s.example ? [s.example] : [])),
    ]) {
      if (ids.has(k)) c.addIssue({ code: "custom", message: "Trùng mã " + k });
      ids.add(k);
    }
});
export type Lesson = z.infer<typeof lesson>;
export type Worksheet = z.infer<typeof worksheet>;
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
const attempt = z.object({
  time: n,
  code: str,
  score: n,
  detail: str,
  archived: z.boolean().optional(),
});
export const progress = z.object({
  current: str.default(""),
  text: map(str),
  rubrics: map(str),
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
  return d.history[t.id]?.some((h) => !h.archived && h.score === 100);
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
    if (projectDone(l, d)) xp["da" + l.id] = 300;
  }
  for (const k of new Set(ls.map(chapterKey)))
    if (d.numbers[k] >= 80) xp[k] = 150;
  for (let k in d.done) if (k.startsWith("review:")) xp[k] = 25;
  return Object.values(xp).reduce((a, b) => a + b, 0);
}

export const prediction = (t: Task) =>
  t.predict ??
  (!!t.fn &&
    /dự đoán/i.test(t.title + " " + t.prompt) &&
    t.starter.trim() === t.solution.trim());
export const projectDone = (l: Lesson, d: Progress) =>
  l.project?.steps.every((_, i) => d.marks[l.id + "step" + i]) &&
  d.history["project:" + l.id]?.some((h) => !h.archived && h.score === 100);
export const chapterKey = (l: Lesson) =>
  "exam:Kiểm tra chương · " + l.course + " / " + l.chapter;
export const sameChapter = (l: Lesson, a: Lesson) =>
  a.chapter === l.chapter && a.course === l.course;
export const chapterDone = (l: Lesson, all: Lesson[], d: Progress) =>
  d.numbers[chapterKey(l)] >= 80 &&
  all.filter((a) => sameChapter(l, a)).every((a) => complete(a, d));

// Compact change detector for grading rules. Package integrity uses SHA-256 separately.
function signature(criteria: unknown) {
  const json = JSON.stringify(criteria);
  let a = 5381,
    b = 2166136261;
  for (let i = 0; i < json.length; i++) {
    a = (Math.imul(a, 33) ^ json.charCodeAt(i)) >>> 0;
    b = Math.imul(b ^ json.charCodeAt(i), 16777619) >>> 0;
  }
  return [a, b, json.length].join(".");
}
// Preserve attempts for comparison. Only apply results to the criteria they used.
export function syncRubrics(ls: Lesson[], d: Progress, trustLegacy = true) {
  const check = (key: string, criteria: unknown) => {
    const next = signature(criteria);
    const changed =
      d.rubrics[key] !== undefined ? d.rubrics[key] !== next : !trustLegacy;
    d.rubrics[key] = next;
    if (changed) {
      d.history[key]?.forEach((h) => (h.archived = true));
      delete d.numbers[key];
    }
    return changed;
  };
  const chapters = new Map<string, string[]>();
  const legacy = Object.keys(d.rubrics).length === 0;
  if (legacy && trustLegacy) {
    for (const l of ls) {
      const oldKey = "exam:Kiểm tra chương · " + l.chapter;
      if (
        d.numbers[oldKey] != null &&
        !ls.some((a) => a.chapter === l.chapter && a.course !== l.course)
      )
        d.numbers[chapterKey(l)] = d.numbers[oldKey];
    }
  }
  for (const l of ls) {
    for (const t of l.tasks) {
      if (prediction(t) && !d.rubrics[t.id])
        d.history[t.id]?.forEach((h) => (h.archived = true));
      check(t.id, [
        t.prompt,
        t.fn,
        t.helper,
        t.pure,
        t.tests,
        prediction(t) ? t.starter : null,
        ...(t.sheet ? [t.sheet] : []),
      ]);
    }
    if (
      l.project &&
      check("project:" + l.id, [
        l.project.tests,
        l.project.steps,
        l.project.brief,
      ])
    )
      l.project.steps.forEach((_, i) => delete d.marks[l.id + "step" + i]);
    for (const q of l.quiz) {
      if (check("question:" + q.id, [q.ask, q.options, q.answers])) {
        delete d.marks["wrong" + q.id];
        delete d.numbers["answer:" + q.id];
        delete d.reviews[l.id + ":" + q.ask];
      }
    }
    const key = "quiz" + l.id;
    check(
      key,
      l.quiz.map((q) => [q.id, d.rubrics["question:" + q.id]]),
    );
    if (l.draft) continue;
    const ch = chapterKey(l);
    if (!chapters.has(ch)) chapters.set(ch, []);
    chapters.get(ch)!.push(l.id);
  }
  for (const [k, ids] of chapters)
    check(
      k,
      ids.sort().map((id) => {
        const final = ls.find((l) => l.id === id)?.final;
        return [id, d.rubrics["quiz" + id], ...(final ? [final] : [])];
      }),
    );
}

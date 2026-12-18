import {
  Lesson,
  Progress,
  day,
  cards,
  complete,
  passed,
  chapterKey,
  sameChapter,
} from "./model";
import { useDB, openLesson, update, toast } from "./store";
import { CalendarDays, ArrowRight } from "lucide-react";

type Action = { title: string; minutes: number; id: string; route: string };
export function studyPlan(all: Lesson[], d: Progress) {
  const actions: Action[] = [];
  const due = cards(all, d).filter(
    (c) =>
      (d.reviews[c.key]?.due ?? 0) <= Date.now() &&
      (d.reviews[c.key] ||
        d.marks["read" + c.key.split(":")[0]] ||
        c.key.startsWith("own")),
  ).length;
  if (d.exam)
    actions.push({
      title: "Tiếp tục bài thi",
      minutes: Math.max(1, Math.ceil((d.exam.until - Date.now()) / 60000)),
      id: d.current,
      route: "thi",
    });
  if (due)
    actions.push({
      title: "Ôn " + due + " thẻ đến hạn",
      minutes: Math.min(25, due),
      id: d.current,
      route: "on",
    });
  const ordered: Lesson[] = [],
    seen = new Set<string>();
  function add(l: Lesson) {
    if (seen.has(l.id)) return;
    seen.add(l.id);
    for (const k of l.requires) {
      const req = all.find((a) => a.id === k);
      if (req && !complete(req, d)) add(req);
    }
    ordered.push(l);
  }
  const weak = (l: Lesson) => l.quiz.filter((q) => d.marks["wrong" + q.id]);
  function priority(a: Lesson) {
    if (weak(a).length || a.tasks.some((t) => d.history[t.id] && !passed(t, d)))
      return 0;
    if (a.id === d.current) return 1;
    if (a.requires.some((k) => !all.some((x) => x.id === k))) return 3;
    return 2;
  }
  all
    .slice()
    .sort((a, b) => priority(a) - priority(b))
    .forEach(add);
  const covered = new Set<string>();
  for (const a of ordered) {
    const step = (title: string, minutes: number, route = "hoc") =>
      actions.push({ id: a.id, title: a.id + " · " + title, minutes, route });
    const errors = weak(a);
    if (errors.length)
      step(
        "Đọc lại phần " +
          [...new Set(errors.map((q) => q.topic))].slice(0, 3).join(", "),
        10,
      );
    if (!d.marks["read" + a.id])
      step("Đọc và chạy ví dụ", Math.max(1, Math.ceil(a.minutes * 0.4)));
    const needed = a.tasks.filter((t) => t.required && !passed(t, d));
    for (const t of needed)
      step(
        (d.history[t.id] ? "Sửa lại " : "Làm ") + t.title,
        Math.ceil(
          (a.minutes * 0.5) /
            Math.max(1, a.tasks.filter((x) => x.required).length),
        ),
        "tap/" + t.id,
      );
    if (errors.length || !(d.numbers["quiz" + a.id] >= 80))
      step("Quiz bài học", Math.max(5, Math.ceil(a.minutes * 0.1)), "thi");
    const key = chapterKey(a);
    if (
      !covered.has(key) &&
      all.filter((x) => sameChapter(a, x)).every((x) => complete(x, d)) &&
      !(d.numbers[key] >= 80)
    ) {
      covered.add(key);
      step("Kiểm tra " + a.chapter, 20, "thi");
    }
    if (complete(a, d)) {
      for (const t of a.tasks.filter((t) => !t.required && !passed(t, d)))
        step("Thử thách " + t.title, 25, "tap/" + t.id);
      if (
        a.project &&
        !d.history["project:" + a.id]?.some(
          (h) => h.score === 100 && !h.archived,
        )
      )
        step(a.project.title, 30, "du-an");
    }
  }
  let remaining = actions.map((x) => ({ ...x })),
    weekly = d.numbers.goal7 || 1260;
  const days = Array.from({ length: 7 }, (_, i) => {
    const budget = Math.max(
      0,
      Math.min(
        weekly,
        (d.numbers.goal1 || 180) -
          (i === 0 ? Math.floor((d.days[day()] || 0) / 60) : 0),
      ),
    );
    let free = budget;
    const parts: string[] = [];
    while (free && remaining.length) {
      const act = remaining[0],
        time = Math.min(free, act.minutes);
      parts.push(act.title + " (" + time + "′)");
      act.minutes -= time;
      free -= time;
      if (!act.minutes) remaining.shift();
    }
    weekly -= budget - free;
    return { key: day(i), plan: parts.join(" • "), minutes: budget - free };
  });
  return { actions, days };
}
export function topics(all: Lesson[], d: Progress) {
  const groups = new Map<
    string,
    { id: string; total: number; seen: number; right: number }
  >();
  for (const l of all)
    for (const q of l.quiz) {
      const entry = groups.get(q.topic) ?? {
        id: l.id,
        total: 0,
        seen: 0,
        right: 0,
      };
      entry.total++;
      if (d.numbers["answer:" + q.id] != null || d.marks["wrong" + q.id]) {
        entry.seen++;
        if (d.numbers["answer:" + q.id] === 1) entry.right++;
        else entry.id = l.id;
      }
      groups.set(q.topic, entry);
    }
  return Array.from(groups, ([name, x]) => ({ ...x, name })).sort(
    (a, b) => b.seen - b.right - (a.seen - a.right),
  );
}
export function Coach({ all }: { all: Lesson[] }) {
  const d = useDB().data,
    { actions, days } = studyPlan(all, d),
    first = actions[0],
    target = all.find((a) => a.id === first?.id);
  const missing = target?.requires.filter(
    (id) => !all.some((a) => a.id === id),
  );
  return (
    <section className="coach">
      <div className="bar">
        <CalendarDays />
        <b>Gợi ý hôm nay</b>
        <small className="right">
          {days[0].minutes} phút đã xếp · mục tiêu {d.numbers.goal1 || 180} phút
        </small>
      </div>
      {first ? (
        <>
          <button
            className="listitem"
            onClick={() => openLesson(first.id, first.route)}
          >
            <strong>{first.title}</strong>
            <span className="right">
              Bắt đầu <ArrowRight />
            </span>
          </button>
          {!!missing?.length && (
            <small>
              Chưa nạp bài tiên quyết {missing.join(", ")}. Có thể tiếp tục học
              thử.
            </small>
          )}
        </>
      ) : (
        <p>Đã xử lý hết nhiệm vụ hiện có. Quay lại ôn khi có thẻ đến hạn.</p>
      )}
      <details>
        <summary>Lịch gợi ý 7 ngày</summary>
        <p>
          Ước tính theo thời lượng bài, lỗi sai, bài tiên quyết và mục tiêu
          trong <a href="#cai-dat">Cài đặt</a>. Lịch thay đổi theo kết quả học.
        </p>
        {days.map((a) => (
          <div key={a.key} className="row">
            <code>{a.key}</code>
            <span className="grow">{a.plan || "Chưa xếp nhiệm vụ"}</span>
          </div>
        ))}
        <button
          disabled={!days.some((a) => a.plan && !d.text["plan" + a.key])}
          onClick={() => {
            update((p) => {
              for (const a of days)
                if (a.plan && !p.text["plan" + a.key])
                  p.text["plan" + a.key] = a.plan;
            });
            toast("Đã điền các ngày còn trống trong Kế hoạch tuần");
          }}
        >
          Điền vào ngày trống
        </button>
      </details>
    </section>
  );
}
export function TopicList({ all }: { all: Lesson[] }) {
  const d = useDB().data,
    items = topics(all, d);
  return (
    <details>
      <summary>Chi tiết theo {items.length} chủ đề</summary>
      <p>
        Mỗi câu tính theo lần trả lời mới nhất. Tỉ lệ đúng chỉ tính các câu đã
        thi.
      </p>
      {items.map((a) => (
        <button
          key={a.name}
          className="listitem"
          onClick={() => openLesson(a.id)}
        >
          <b>{a.name}</b>
          <small>
            {a.seen}/{a.total} câu đã thi
          </small>
          <span className="right">
            {a.seen
              ? Math.round((a.right * 100) / a.seen) + "% đúng"
              : "Chưa đánh giá"}{" "}
            {a.seen > a.right ? "· Ôn lại →" : ""}
          </span>
        </button>
      ))}
    </details>
  );
}

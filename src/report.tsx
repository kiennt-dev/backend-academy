import { Lesson, day, passed, complete } from "./model";
import { useDB, openLesson, download, go } from "./store";
export function Skills({ all }: { all: Lesson[] }) {
  const d = useDB().data,
    attempts = Object.entries(d.history)
      .flatMap(([key, list]) => list.map((h) => ({ ...h, key })))
      .sort((a, b) => b.time - a.time);
  let week = attempts.filter((a) => a.time >= Date.now() - 604800000);
  const topics = all.map((a) => {
    const solved = a.tasks.filter((t) => passed(t, d)).length;
    let quiz = d.numbers["quiz" + a.id] || 0;
    let review = a.quiz
      .filter((q) => d.marks["wrong" + q.id])
      .map((q) => q.topic);
    return { a, solved, quiz, review };
  });
  function weekly() {
    const content = [
      "# Báo cáo tuần đến " + day(),
      "Tổng số phút học trong 7 ngày gần đây " +
        Math.floor(
          Array.from({ length: 7 }, (_, i) => d.days[day(-i)] || 0).reduce(
            (a, b) => a + b,
            0,
          ) / 60,
        ),
      "",
      ...topics.map(({ a, solved, quiz, review }) =>
        [
          a.id,
          a.title,
          solved + "/" + a.tasks.length + " bài tập",
          quiz + "% quiz",
          review.length ? "Ôn " + review.join(", ") : "",
        ].join(" · "),
      ),
      "",
      "## Lịch sử 7 ngày",
      ...week.map(
        (h) =>
          "- " +
          new Date(h.time).toLocaleString("vi-VN") +
          " · " +
          h.key +
          " · " +
          h.score +
          "%",
      ),
    ].join("\n");
    download("Tuan-" + day() + ".md", content);
  }
  return (
    <section>
      <h2>Mức độ nắm bài</h2>
      {topics.map(({ a, solved, quiz, review }) => (
        <div className="panel" key={a.id}>
          <div className="bar">
            <b>{a.title}</b>
            <button className="right" onClick={() => openLesson(a.id)}>
              {complete(a, d) ? "Học lại" : "Học tiếp"} →
            </button>
          </div>
          <small>Quiz tốt nhất · {quiz}%</small>
          <progress value={quiz} max={100} />
          <small>
            Bài tập · {solved}/{a.tasks.length}
          </small>
          <progress value={solved} max={a.tasks.length} />
          {!!review.length && <p>Cần ôn · {review.join(", ")}</p>}
        </div>
      ))}
      <div className="bar">
        <button onClick={weekly}>Tải báo cáo tuần</button>
        <button onClick={() => go("on")}>Mở sổ lỗi sai →</button>
      </div>
      <details>
        <summary>Lịch sử hoạt động</summary>
        {attempts.map((h, i) => (
          <p key={i}>
            {new Date(h.time).toLocaleString("vi-VN")} · {h.key} · {h.score}%
          </p>
        ))}
      </details>
    </section>
  );
}

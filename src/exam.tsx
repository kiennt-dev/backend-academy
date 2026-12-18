import { Fields, checkSheet } from "./worksheet";
import { Lab } from "./editor";
import { MD } from "./learning";
import { useState, useEffect, useRef } from "react";
import {
  useDB,
  update,
  go,
  write,
  mark,
  log,
  toast,
  openLesson,
} from "./store";
import {
  Lesson,
  day,
  cards,
  date,
  Q,
  complete,
  chapterKey,
  sameChapter,
  chapterDone,
  Progress,
} from "./model";
const match = (q: Q, a: string[]) =>
  a.length === q.answers.length &&
  q.answers.every((v) => a.map((s) => s.trim()).includes(v));
const types = [
  "Quiz bài học",
  "Kiểm tra chương",
  "Tổng hợp",
  "Đầu vào",
  "Cuối khóa",
  "Ôn nhanh",
];

function buildExam(
  kind: string,
  l: Lesson,
  all: Lesson[],
  d: Progress,
  random: boolean,
) {
  const index = types.indexOf(kind);
  const source = (
    index === 0
      ? [l]
      : all.filter((x) =>
          index === 1 ? sameChapter(x, l) : x.course === l.course,
        )
  ).flatMap((a) => a.quiz);
  if (random || index === 5)
    for (let i = source.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [source[i], source[j]] = [source[j], source[i]];
    }
  if (index === 0) return source;
  if (index === 3) source.sort((a, b) => (a.level ?? 1) - (b.level ?? 1));
  if (index === 4) source.sort((a, b) => (b.level ?? 1) - (a.level ?? 1));
  if (index === 2 || index === 5)
    source.sort(
      (a, b) =>
        Number(!!d.marks["wrong" + b.id]) - Number(!!d.marks["wrong" + a.id]),
    );
  const byTopic = new Map<string, Q[]>();
  for (const q of source) {
    if (!byTopic.has(q.topic)) byTopic.set(q.topic, []);
    byTopic.get(q.topic)!.push(q);
  }
  const result: Q[] = [],
    cap = [Infinity, 20, 25, 10, 50, 5][index];
  while (result.length < Math.min(cap, source.length)) {
    for (const group of byTopic.values()) {
      if (group.length) result.push(group.shift()!);
      if (result.length >= cap) break;
    }
  }
  return result;
}
export function Exams({
  l,
  all,
  background = false,
}: {
  l: Lesson;
  all: Lesson[];
  background?: boolean;
}) {
  const d = useDB().data,
    e = d.exam,
    [clock, tick] = useState(Date.now()),
    [minutes, set] = useState(10),
    [review, view] = useState(""),
    [random, shuffle] = useState(false);
  let pool = all.flatMap((a) => a.quiz),
    questions =
      e?.ids
        .map((k) => pool.find((q) => q.id === k))
        .filter((q): q is Q => !!q) ?? [];
  const final = all.find((x) => sameChapter(x, l) && x.final)?.final;
  const paper = e
    ? all.find((x) => x.final?.code.id === e.ids[0])?.final
    : undefined;
  const coding =
    paper?.code ??
    all.flatMap((x) => x.tasks).find((t) => e?.ids[0] === t.id && !t.sheet);
  const practice = l.tasks.filter((t) => !t.sheet);
  const locks = useRef(false);
  function start(kind: string) {
    const special = kind === types[1] ? final : undefined;
    let ids = special
      ? [special.code.id]
      : buildExam(kind, l, all, d, random).map((q) => q.id);
    if (!ids.length) return toast("Chưa có câu phù hợp.");
    locks.current = false;
    update((p) => {
      p.answers = {};
      p.exam = {
        kind:
          kind +
          " · " +
          (kind === types[0]
            ? l.id
            : kind === types[1]
              ? l.course + " / " + l.chapter
              : l.course),
        ids,
        until:
          Date.now() +
          (special?.minutes ?? (kind === types[5] ? 5 : minutes)) * 60000,
        start: Date.now(),
      };
    }, true);
    tick(Date.now());
    window.scrollTo(0, 0);
  }
  function finish() {
    if (!e || locks.current) return;
    if (coding && Date.now() < e.until) {
      const last = d.history["exam-" + e.start]?.[0];
      if (
        (!last ||
          last.code !== (d.text["code:exam-" + e.start] ?? coding.starter)) &&
        !confirm(
          "Mã hiện tại chưa được chấm. Hoàn tất với điểm lần nộp gần nhất, hoặc 0 nếu chưa nộp?",
        )
      )
        return;
    }
    locks.current = true;
    const key = "thi:" + e.kind;
    update((p) => {
      let count = 0,
        details = questions.map((q) => {
          const a = p.answers[q.id] || [],
            ok = match(q, a);
          if (ok) count++;
          p.marks["wrong" + q.id] = !ok;
          p.numbers["answer:" + q.id] = ok ? 1 : 0;
          if (!ok) {
            p.done["wrong" + q.id] = day();
            let owner = all.find((l) => l.quiz.includes(q));
            delete p.reviews[owner?.id + ":" + q.ask];
          }
          return [
            ok ? "Đạt" : "Sai",
            q.topic,
            q.ask,
            "Bạn chọn " + (a.join(", ") || "—"),
            "Đáp án " + q.answers.join(", "),
            ...a
              .map((x) => q.feedback?.[x])
              .filter((x) => typeof x === "string"),
            q.explain,
          ].join("\n");
        });
      let score = Math.floor((100 * count) / e.ids.length);
      if (coding) {
        const last = p.history["exam-" + e.start]?.find(
          (h) => h.time <= e.until,
        );
        score = last?.score ?? 0;
        details = [
          coding.title,
          last?.code || "Chưa gửi bài trước khi hết giờ",
          last?.detail || "",
          ...(paper ? ["Mã tham khảo", coding.solution, coding.why] : []),
        ];
        if (paper) {
          const sheet = checkSheet(paper.sheet, "exam-" + e.start, p);
          const total = sheet.right + Number(score === 100);
          score = Math.floor((100 * total) / (paper.sheet.length + 1));
          details = [
            total +
              "/" +
              (paper.sheet.length + 1) +
              " điểm · gồm phần tự đối chiếu",
            ...sheet.details,
            ...details,
          ];
        }
      }
      if (!coding) {
        const topics = Array.from(new Set(questions.map((q) => q.topic))).map(
          (topic) => {
            const items = questions.filter((q) => q.topic === topic);
            const missed = items.filter((q) => p.marks["wrong" + q.id]);
            const owners = all.filter((a) =>
              a.quiz.some((q) => missed.includes(q)),
            );
            return (
              topic +
              " · " +
              (items.length - missed.length) +
              "/" +
              items.length +
              (missed.length
                ? " · Ôn " + owners.map((a) => a.id).join(", ")
                : "")
            );
          },
        );
        details.unshift(topics.join("\n"));
      }
      log(p, key, score, "", details.join("\n\n"));
      let k = e.kind.startsWith(types[0])
        ? "quiz" + e.kind.split(" · ")[1]
        : e.kind.startsWith(types[1])
          ? "exam:" + e.kind
          : "other:" + e.kind;
      p.numbers[k] = Math.max(score, p.numbers[k] || 0);
      delete p.exam;
      p.answers = {};
    }, true);
    if (background) {
      toast("Đã hết giờ. Xem kết quả trong Lịch sử thi.");
      return;
    }
    view(key);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!e) return;
    const t = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(t);
  }, [e?.start]);
  useEffect(() => {
    if (e && clock >= e.until) finish();
  }, [clock, e?.start]);
  if (background) return null;
  if (e) {
    let left = Math.max(0, Math.ceil((e.until - clock) / 1000));
    return (
      <main>
        <div className="sticky bar">
          <b>{e.kind}</b>
          <code>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </code>
          {!coding && (
            <span>
              {questions.filter((q) => d.answers[q.id]?.length).length}/
              {e.ids.length}
            </span>
          )}
          <button className="right primary" onClick={finish}>
            Nộp bài thi
          </button>
        </div>
        {coding && (
          <>
            {paper && (
              <>
                <h2>
                  {coding.id} · {paper.minutes} phút
                </h2>
                <p>
                  Mỗi ô và bài Python tính một điểm. Các mục tự đánh giá cần có
                  bài làm và dấu xác nhận. Đồng hồ tiếp tục chạy nếu đổi tab.
                </p>
                <Fields
                  fields={paper.sheet}
                  id={"exam-" + e.start}
                  until={e.until}
                />
              </>
            )}
            <h2>{coding.title}</h2>
            <MD>{coding.prompt}</MD>
            <p>
              Bấm Nộp bài ở trình soạn thảo để chấm. Bài thi tính lần chấm gần
              nhất hoàn tất trước hạn. Bấm Hoàn tất để ghi điểm thi.
            </p>
            <Lab
              key={e.start}
              id={"exam-" + e.start}
              starter={coding.starter}
              task={coding}
              stdin={coding.tests[0].stdin}
            />
          </>
        )}
        {questions.map((q, i) => {
          const a = d.answers[q.id] || [],
            multi = q.answers.length > 1;
          const answer = (v: string[]) => {
            if (Date.now() < e.until)
              update((p) => {
                p.answers[q.id] = v;
              });
          };
          return (
            <section key={q.id}>
              <small>
                Câu {i + 1} ·{" "}
                {multi
                  ? "Chọn nhiều đáp án"
                  : q.options.length
                    ? "Chọn một đáp án"
                    : "Điền đáp án"}
              </small>
              <MDText text={q.ask} />
              {q.options.length ? (
                q.options.map((x) => (
                  <label className="choice" key={x}>
                    <input
                      type={multi ? "checkbox" : "radio"}
                      name={q.id}
                      checked={a.includes(x)}
                      onChange={() =>
                        answer(
                          multi
                            ? a.includes(x)
                              ? a.filter((y) => y !== x)
                              : [...a, x]
                            : [x],
                        )
                      }
                    />
                    {x}
                  </label>
                ))
              ) : (
                <input
                  value={a[0] || ""}
                  placeholder="Câu trả lời"
                  onChange={(event) => answer([event.target.value])}
                />
              )}
            </section>
          );
        })}
        <button className="primary" onClick={finish}>
          Hoàn tất
        </button>
      </main>
    );
  }
  return (
    <main>
      <div className="eyebrow">Đánh giá / {l.id}</div>
      <h1>Phòng thi</h1>
      {review && d.history[review] && (
        <section className="panel assessment">
          <h2>
            {d.history[review][0].score}% ·{" "}
            {d.history[review][0].score >= 80 ? "Đạt" : "Cần ôn lại"}
          </h2>
          <pre>{d.history[review][0].detail}</pre>
          <a href="#on">Ôn câu sai →</a>
          {all
            .filter((a) => a.quiz.some((q) => d.marks["wrong" + q.id]))
            .map((a) => (
              <button
                className="listitem"
                key={a.id}
                onClick={() => openLesson(a.id)}
              >
                Ôn lại {a.id} · {a.title} →
              </button>
            ))}
        </section>
      )}
      <p>
        Đề dùng câu hỏi đã nạp từ {all.length} bài. Khi chỉ có một bài, các chế
        độ sẽ dùng chung ngân hàng. Mốc đạt 80%. Hết giờ tự nộp kể cả khi rời
        trang rồi quay lại.
      </p>
      <div className="bar">
        <select value={minutes} onChange={(e) => set(+e.target.value)}>
          {[1, 5, 10, 15, 30, 45, 60, 90].map((x) => (
            <option key={x} value={x}>
              {x} phút
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={random}
            onChange={() => shuffle(!random)}
          />{" "}
          Trộn đề
        </label>
      </div>
      <div className="row">
        <strong>{l.chapter}</strong>
        <small>
          {chapterDone(l, all, d)
            ? "Đã đạt chương"
            : "Hoàn thành từng bài và đạt 80% kiểm tra chương"}{" "}
          · Điểm chương{" "}
          {d.numbers[chapterKey(l)] == null
            ? "chưa có"
            : d.numbers[chapterKey(l)] + "%"}
        </small>
      </div>
      {types.map((x, i) => (
        <button key={x} className="listitem" onClick={() => start(x)}>
          <b>{x}</b>
          <small>
            {i === 0
              ? l.title
              : i === 1
                ? l.chapter
                : i === 5
                  ? "5 phút · Ưu tiên lỗi sai"
                  : [
                      "",
                      "",
                      "Ưu tiên chủ đề yếu",
                      "Ưu tiên câu cơ bản",
                      "Ưu tiên câu nâng cao",
                    ][i]}
            {i === 1 && final
              ? " · " +
                final.code.id +
                " · " +
                final.minutes +
                " phút · lý thuyết và thực hành"
              : " · " + buildExam(x, l, all, d, false).length + " câu"}
          </small>
          <span className="right">Bắt đầu →</span>
        </button>
      ))}
      {practice.length > 0 && (
        <button
          className="listitem"
          onClick={() => {
            const t = practice[Math.floor(Math.random() * practice.length)];
            locks.current = false;
            const start = Date.now();
            update((p) => {
              p.answers = {};
              p.exam = {
                start,
                until: start + minutes * 60000,
                kind: "Lập trình · " + t.id,
                ids: [t.id],
              };
            }, true);
            tick(start);
            window.scrollTo(0, 0);
          }}
        >
          <b>Thi lập trình</b>
          <small>Một bài ngẫu nhiên trong {l.id}</small>
          <span className="right">Bắt đầu →</span>
        </button>
      )}
      <details>
        <summary>Phỏng vấn thử · tự đánh giá</summary>
        <p>
          Hãy diễn giải bằng lời và viết một ví dụ. Sau đó mở tiêu chí, ghi nhận
          xét vào ô bên dưới.
        </p>
        {l.goals.map((g, i) => (
          <div key={i}>
            <h3>{g}</h3>
            <textarea
              value={d.text["note:pv" + l.id + i] || ""}
              placeholder="Giải thích của bạn"
              onChange={(event) =>
                write("note:pv" + l.id + i, event.target.value)
              }
            />
            <details>
              <summary>Tiêu chí</summary>2 điểm nêu đúng khái niệm, 2 điểm ví dụ
              chạy được, 1 điểm chỉ ra lỗi thường gặp.{" "}
              <label>
                <input
                  type="checkbox"
                  checked={!!d.marks["pv" + l.id + i]}
                  onChange={() => mark("pv" + l.id + i)}
                />{" "}
                Tôi đạt từ 4/5 điểm
              </label>
            </details>
          </div>
        ))}
      </details>
      <h2>Lịch sử thi</h2>
      {Object.entries(d.history)
        .filter(([k]) => k.startsWith("thi:"))
        .flatMap(([k, v]) =>
          v.map((h) => (
            <details key={h.time}>
              <summary>
                {k.slice(4)} · {date(h.time)} · {h.score}%
              </summary>
              <pre>{h.detail}</pre>
            </details>
          )),
        )}
    </main>
  );
}
function MDText({ text }: { text: string }) {
  return <h3 style={{ whiteSpace: "pre-wrap" }}>{text}</h3>;
}
export function Review({ all }: { all: Lesson[] }) {
  let d = useDB().data,
    [flip, turn] = useState(false),
    [mode, set] = useState("Đến hạn"),
    [front, a] = useState(""),
    [back, b] = useState(""),
    [i, next] = useState(0);
  let deck = cards(all, d),
    due = deck.filter((c) => (d.reviews[c.key]?.due || 0) <= Date.now());
  let wrong = all.flatMap((l) => l.quiz).filter((q) => d.marks["wrong" + q.id]);
  let queue =
      mode === "Đến hạn"
        ? due
        : mode === "Câu sai"
          ? deck.filter((c) => wrong.some((q) => q.ask === c.front))
          : deck,
    c = queue[i % queue.length];
  function grade(good: boolean) {
    update((p) => {
      let rank = good ? Math.min(5, (p.reviews[c.key]?.rank || 0) + 1) : 0;
      p.reviews[c.key] = {
        due:
          Date.now() + (rank ? [1, 3, 7, 14, 30][rank - 1] * 86400000 : 600000),
        rank,
      };
      p.done["review:" + day()] = day();
    });
    turn(false);
    if (mode !== "Đến hạn") next(i + 1);
  }
  return (
    <main>
      <div className="eyebrow">Ghi nhớ / {due.length} thẻ đến hạn</div>
      <h1>Ôn tập</h1>
      <div className="bar">
        {["Đến hạn", "Tất cả", "Câu sai"].map((m) => (
          <button
            key={m}
            className={m === mode ? "active" : ""}
            onClick={() => {
              next(0);
              set(m);
              turn(false);
            }}
          >
            {m}
          </button>
        ))}
      </div>
      {c ? (
        <div key={mode + c.key} className="panel flash">
          <small>
            {(i % queue.length) + 1} / {queue.length}
          </small>
          <h2>{c.front}</h2>
          {flip ? (
            <>
              <p className="flash-answer">{c.back}</p>
              <div className="bar">
                <button onClick={() => grade(false)}>Chưa nhớ · 10 phút</button>
                <button className="primary" onClick={() => grade(true)}>
                  Đã nhớ
                </button>
              </div>
            </>
          ) : (
            <button className="primary" onClick={() => turn(true)}>
              Lật thẻ
            </button>
          )}
        </div>
      ) : (
        <p>Không còn thẻ trong nhóm này.</p>
      )}
      <small>Lịch ôn khi nhớ đúng liên tiếp · 1, 3, 7, 14, 30 ngày.</small>
      <details>
        <summary>Thêm thẻ cá nhân</summary>
        <input
          placeholder="Mặt trước"
          value={front}
          onChange={(e) => a(e.target.value)}
        />
        <textarea
          placeholder="Giải thích"
          value={back}
          onChange={(e) => b(e.target.value)}
        />
        <button
          disabled={!front.trim() || !back.trim()}
          onClick={() => {
            update((p) => {
              p.custom.push({ front, back });
            });
            a("");
            b("");
            turn(false);
          }}
        >
          Tạo thẻ
        </button>
      </details>
      <details>
        <summary>Lịch ôn</summary>
        {deck.map((x, j) => (
          <p key={j}>
            {x.front} · {d.reviews[x.key] ? date(d.reviews[x.key].due) : "Mới"}
          </p>
        ))}
      </details>
      <h2>Sổ lỗi sai</h2>
      {wrong.map((q) => (
        <div key={q.id}>
          <b>{q.topic}</b>
          <p>{q.ask}</p>
          <blockquote>{q.explain}</blockquote>
        </div>
      ))}
      {all.flatMap((l) =>
        l.tasks
          .filter((t) => d.history[t.id]?.some((h) => h.score < 100))
          .map((t) => (
            <a className="listitem" key={t.id} href={"#tap/" + t.id}>
              {t.title} · {d.history[t.id].filter((h) => h.score < 100).length}{" "}
              lần chưa đạt →
            </a>
          )),
      )}
    </main>
  );
}

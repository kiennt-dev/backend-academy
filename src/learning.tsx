import { WrittenTask, SplitMoney } from "./worksheet";
import { Term } from "./terms";
import { useState, useEffect } from "react";
import Markdown from "react-markdown";
import { Bookmark, ArrowRight, Maximize, NotebookPen } from "lucide-react";
import {
  Lesson,
  Task,
  passed,
  complete,
  norm,
  prediction,
  chapterDone,
} from "./model";
import {
  go,
  mark,
  update,
  write,
  num,
  copy,
  openLesson,
  useDB,
  download,
} from "./store";
import { Lab } from "./editor";
export function MD({ children }: { children: string }) {
  return (
    <Markdown
      components={{
        code: ({ children }) =>
          String(children).includes("\n") ? (
            <code>{children}</code>
          ) : (
            <Term value={String(children)} />
          ),
        img: () => null,
        a: ({ href, children }) =>
          href?.startsWith("https://") ? (
            <a target="_blank" rel="noreferrer" href={href}>
              {children}
            </a>
          ) : (
            <span>{children}</span>
          ),
      }}
    >
      {children}
    </Markdown>
  );
}
export function Notes({ id }: { id: string }) {
  let d = useDB().data,
    k = "note:" + id;
  return (
    <>
      <textarea
        rows={5}
        value={d.text[k] || ""}
        placeholder="Ghi lại điều vừa hiểu bằng Markdown…"
        onChange={(e) => write(k, e.target.value)}
      />
      <MD>{d.text[k] || ""}</MD>
      <button onClick={() => mark("ask" + id)}>
        {d.marks["ask" + id] ? "Đã đánh dấu cần hỏi" : "Đánh dấu chưa hiểu"}
      </button>
    </>
  );
}
export function Reader({ l, all }: { l: Lesson; all: Lesson[] }) {
  const d = useDB().data,
    i = all.indexOf(l),
    next = all[i + 1],
    prev = all[i - 1],
    focus = d.marks.focus;
  const [at, select] = useState(0),
    [percent, bar] = useState(0);
  const jump = (i: number) =>
    document.getElementById("s" + i)?.scrollIntoView({
      behavior:
        d.marks.reduced ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
  useEffect(() => {
    let lastY = d.numbers["scroll" + l.id] ?? 0,
      allow = false,
      t = setTimeout(() => {
        window.scrollTo(0, d.numbers["scroll" + l.id] || 0);
        allow = true;
        onScroll();
      }, 90),
      save = 0;
    function onScroll() {
      if (!allow) return;
      let y = window.scrollY;
      bar(
        Math.min(
          100,
          (y * 100) /
            Math.max(
              1,
              document.documentElement.scrollHeight - window.innerHeight,
            ),
        ),
      );
      select(
        Math.max(
          0,
          l.sections.findLastIndex(
            (_, j) =>
              (document.getElementById("s" + j)?.getBoundingClientRect().top ??
                200) < 145,
          ),
        ),
      );
      if (lastY === y) return;
      lastY = y;
      clearTimeout(save);
      save = window.setTimeout(() => num("scroll" + l.id, y), 400);
    }
    window.addEventListener("scroll", onScroll);
    return () => {
      clearTimeout(t);
      clearTimeout(save);
      window.removeEventListener("scroll", onScroll);
    };
  }, [l.id]);
  const blocked = l.requires.filter(
    (k) => !all.some((a) => a.id === k && complete(a, d)),
  );
  return (
    <div className={"reading " + (focus ? "focus" : "")}>
      <div className="rail" style={{ width: percent + "%" }} />
      <aside className="chapters">
        <div className="eyebrow">{l.course}</div>
        {Array.from(new Set(all.map((a) => a.chapter))).map((ch) => (
          <div key={ch}>
            <h4>{ch}</h4>
            {all
              .filter((a) => a.chapter === ch)
              .map((a) => (
                <button
                  key={a.id}
                  className={l === a ? "selected" : ""}
                  onClick={() => openLesson(a.id)}
                >
                  {complete(a, d) ? "✓ " : ""}
                  {a.title}
                </button>
              ))}
          </div>
        ))}
        <hr />
        <h4>Thực hành</h4>
        <button onClick={() => go("tap")}>
          Bài tập{" "}
          <small>
            {l.tasks.filter((t) => passed(t, d)).length}/{l.tasks.length}
          </small>
        </button>
        <button onClick={() => go("thi")}>
          Kiểm tra <small>{d.numbers["quiz" + l.id] ?? 0}%</small>
        </button>
        <button onClick={() => go("on")}>Ôn tập</button>
        <button onClick={() => go("tu-dien")}>Tra cứu</button>
        <button onClick={() => go("mo-phong")}>Mô phỏng</button>
        <hr />
        <button onClick={() => go("quan-ly")}>Nạp bài học</button>
      </aside>
      <article
        style={{
          fontSize: d.numbers.font || 17,
          lineHeight: (d.numbers.leading || 175) / 100,
        }}
      >
        <div className="bar crumbs">
          {l.course} <span>/</span> {l.chapter} <span>/</span> {l.id}
          <button
            className={"right ghost " + (d.marks["fav" + l.id] ? "active" : "")}
            title="Đánh dấu bài"
            onClick={() => mark("fav" + l.id)}
          >
            <Bookmark />
          </button>
          <button
            className="ghost"
            title="Tập trung"
            onClick={() => mark("focus")}
          >
            <Maximize />
            {focus ? "Thoát" : ""}
          </button>
        </div>
        <h1>{l.title}</h1>
        <div className="meta">
          {l.priority}　·　{l.minutes} phút　·　v{l.version}　·　Pyodide 0.27.7
        </div>
        {blocked.length > 0 && (
          <small>
            Khuyến nghị học trước {blocked.join(", ")}. Bạn vẫn có thể học tiếp.
          </small>
        )}
        <details className="compact-index">
          <summary>Trong bài này</summary>
          {l.sections.map((s, j) => (
            <button className="listitem" key={j} onClick={() => jump(j)}>
              {s.title}
            </button>
          ))}
        </details>
        <details>
          <summary>Mục tiêu bài học</summary>
          {l.goals.map((g) => (
            <p key={g}>{g}</p>
          ))}
        </details>
        {l.sections.map((s, j) => (
          <section key={j} id={"s" + j}>
            <h2>{s.title}</h2>
            {s.example && <small>{s.example}</small>}
            <MD>{s.body}</MD>
            {s.demo === "split" && <SplitMoney />}
            {s.image && <img src={s.image} alt={s.title} />}
            {s.video && (
              <a href={s.video} target="_blank" rel="noreferrer">
                Mở video bài giảng ↗
              </a>
            )}
            {s.code !== undefined && (
              <details>
                <summary>Ghi dự đoán trước khi chạy</summary>
                <textarea
                  rows={2}
                  value={d.text["note:predict" + l.id + j] || ""}
                  onChange={(e) =>
                    write("note:predict" + l.id + j, e.target.value)
                  }
                  placeholder="Dự đoán output hoặc lỗi và giải thích ngắn…"
                />
              </details>
            )}
            {s.code !== undefined && (
              <Lab
                id={s.example || l.id + "-" + j}
                starter={s.code}
                stdin={s.stdin}
              />
            )}
            {s.expected !== undefined && (
              <details>
                <summary>Đối chiếu kết quả dự kiến</summary>
                <pre>{s.expected || "Không có dòng nào được in."}</pre>
              </details>
            )}
            {s.after && <MD>{s.after}</MD>}
          </section>
        ))}
        <details>
          <summary>Thuật ngữ Anh – Việt</summary>
          {l.terms.map((c) => (
            <p key={c.front}>
              <strong>{c.front}</strong> · {c.back}
            </p>
          ))}
        </details>
        <details id="notes">
          <summary>Ghi chú cá nhân</summary>
          <Notes id={l.id} />
        </details>
        <div className="panel">
          <h3>{complete(l, d) ? "Đã hoàn thành bài" : "Tự đánh giá"}</h3>
          <label>
            <input
              type="checkbox"
              checked={!!d.marks["read" + l.id]}
              onChange={() => mark("read" + l.id)}
            />{" "}
            Đã đọc và tự giải thích được lý thuyết
          </label>
          <p>Hoàn thành bài bắt buộc và đạt ít nhất 80% quiz.</p>
          <div className="bar">
            <button className="primary" onClick={() => go("tap")}>
              Luyện tập <ArrowRight />
            </button>
            <button onClick={() => go("thi")}>Kiểm tra</button>
            <button
              onClick={() =>
                copy(
                  [
                    l.id,
                    l.title,
                    window.getSelection()?.toString(),
                    d.text["note:" + l.id],
                    "Giải thích bằng một ví dụ đơn giản.",
                  ].join("\n"),
                )
              }
            >
              Chép câu hỏi
            </button>
          </div>
        </div>
        <div className="bar">
          {prev && (
            <button onClick={() => openLesson(prev.id)}>← {prev.title}</button>
          )}
          {l.final && !chapterDone(l, all, d) ? (
            <button className="right" onClick={() => go("thi")}>
              Kiểm tra chương · {l.final.code.id} →
            </button>
          ) : (
            next && (
              <button className="right" onClick={() => openLesson(next.id)}>
                {next.title} →
              </button>
            )
          )}
        </div>
      </article>
      <aside className="toc">
        <div className="eyebrow">Trong bài này</div>
        {l.sections.map((s, j) => (
          <button
            className={at === j ? "selected" : ""}
            key={j}
            onClick={() => jump(j)}
          >
            {s.title}
          </button>
        ))}
        <hr />
        <button
          onClick={() => {
            const el = document.getElementById("notes") as HTMLDetailsElement;
            el.open = true;
            el.scrollIntoView();
          }}
        >
          <NotebookPen /> Ghi chú
        </button>
        <button
          onClick={() => {
            num("font", Math.max(14, (d.numbers.font || 17) - 1));
          }}
        >
          A−
        </button>
        <button
          onClick={() => num("font", Math.min(24, (d.numbers.font || 17) + 1))}
        >
          A+
        </button>
      </aside>
    </div>
  );
}
export function Exercises({
  all,
  l,
  id,
}: {
  all: Lesson[];
  l: Lesson;
  id?: string;
}) {
  const d = useDB().data,
    [level, set] = useState(""),
    [filter, status] = useState(""),
    [search, find] = useState(""),
    [scope, change] = useState(l.id);
  const list = all.flatMap((a) => a.tasks),
    subset = all
      .filter((a) => !scope || a.id === scope)
      .flatMap((a) => a.tasks)
      .filter(
        (t) =>
          (!level || t.level === +level) &&
          norm(t.id + t.title + t.prompt).includes(norm(search)) &&
          (!filter ||
            (filter === "fav"
              ? d.marks["fav" + t.id]
              : filter === "done"
                ? passed(t, d)
                : filter === "failed"
                  ? d.history[t.id] && !passed(t, d)
                  : !passed(t, d))),
      );
  let t = list.find((t) => t.id === id);
  if (t) return <Exercise key={id} t={t} />;
  return (
    <main>
      <div className="eyebrow">Thực hành / Python</div>
      <h1>Ngân hàng bài tập</h1>
      <div className="bar">
        <select value={scope} onChange={(e) => change(e.target.value)}>
          <option value="">Tất cả bài học</option>
          {all.map((a) => (
            <option key={a.id} value={a.id}>
              {a.chapter} · {a.title}
            </option>
          ))}
        </select>
        <select value={level} onChange={(e) => set(e.target.value)}>
          <option value="">Mọi cấp độ</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              Cấp {n}
            </option>
          ))}
        </select>
        <select value={filter} onChange={(e) => status(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          <option value="done">Đã giải</option>
          <option value="no">Chưa đạt</option>
          <option value="failed">Làm lại</option>
          <option value="fav">Yêu thích</option>
        </select>
        <input
          placeholder="Tìm bài tập…"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <button
          disabled={!subset.length}
          onClick={() =>
            go("tap/" + subset[Math.floor(Math.random() * subset.length)].id)
          }
        >
          Ngẫu nhiên
        </button>
      </div>
      {subset.map((t) => (
        <button
          className="listitem"
          key={t.id}
          onClick={() => go("tap/" + t.id)}
        >
          <small>{t.id}</small>
          <b>{t.title}</b>
          <span>
            Cấp {t.level} · {t.required ? "Bắt buộc" : "Thử thách"}
          </span>
          <span className="right">
            {passed(t, d)
              ? "Đã giải"
              : d.history[t.id]
                ? "Làm lại"
                : d.text["code:" + t.id]
                  ? "Đang làm"
                  : "Chưa làm"}{" "}
            →
          </span>
        </button>
      ))}
      {!subset.length && <p>Không tìm thấy bài phù hợp.</p>}
    </main>
  );
}
function Exercise({ t }: { t: Task }) {
  let d = useDB().data,
    k = "hint" + t.id,
    v = d.numbers[k] || 0;
  return (
    <main className="wide">
      <a href="#tap">← Bài tập</a>
      <div className="split">
        <div>
          <div className="eyebrow">
            {t.id} · Cấp {t.level} · {t.required ? "Bắt buộc" : "Thử thách"}
          </div>
          <h1>{t.title}</h1>
          <MD>
            {prediction(t)
              ? t.prompt.split("Nút nộp")[0] +
                " Nhập kết quả vào các ô dự đoán để được chấm."
              : t.prompt}
          </MD>
          <div className="bar">
            <button onClick={() => mark("fav" + t.id)}>
              {d.marks["fav" + t.id] ? "Bỏ yêu thích" : "Yêu thích"}
            </button>
            {!t.sheet && (
              <button onClick={() => download(t.id + ".py", t.starter)}>
                Tải đề .py
              </button>
            )}
          </div>
          {!d.marks.blind && (
            <>
              <h3>Gợi ý</h3>
              {t.hints.slice(0, v).map((h) => (
                <blockquote key={h}>{h}</blockquote>
              ))}
              {v < t.hints.length && (
                <button onClick={() => num(k, v + 1)}>Mở gợi ý {v + 1}</button>
              )}
              <details>
                <summary>Xem lời giải</summary>
                <MD>{t.why}</MD>
                {t.sheet ? <MD>{t.solution}</MD> : <pre>{t.solution}</pre>}
              </details>
            </>
          )}
          <details>
            <summary>Ghi chú</summary>
            <Notes id={t.id} />
          </details>
        </div>
        {t.sheet ? (
          <WrittenTask task={t} />
        ) : (
          <Lab
            id={t.id}
            starter={t.starter}
            task={t}
            stdin={t.tests[0].stdin}
          />
        )}
      </div>
    </main>
  );
}

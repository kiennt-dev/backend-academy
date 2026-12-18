import { Reference } from "./reference";
import { Coach, TopicList, topics, studyPlan } from "./plan";
import { Lab } from "./editor";
import { Skills } from "./report";
import { useEffect, useState } from "react";
import {
  day,
  date,
  Lesson,
  passed,
  projectDone,
  complete,
  awards,
  cards,
  norm,
} from "./model";
import {
  update,
  useDB,
  go,
  mark,
  num,
  write,
  download,
  openLesson,
  copy,
  toast,
} from "./store";
import { MD, Notes } from "./learning";
import { zipSync, strToU8 } from "fflate";
export function Dashboard({ all, l }: { all: Lesson[]; l: Lesson }) {
  let d = useDB().data,
    tasks = all.flatMap((a) => a.tasks),
    xp = awards(all, d),
    done = all.filter((a) => complete(a, d)),
    solved = tasks.filter((t) => passed(t, d)),
    due = cards(all, d).filter(
      (c) => !(d.reviews[c.key]?.due > Date.now()),
    ).length,
    days = Array.from({ length: 91 }, (_, i) => day(i - 90)),
    goal = d.numbers.goal1 || 180;
  let streak = 0,
    offset = d.days[day()] ? 0 : 1;
  while (d.days[day(-streak - offset)]) streak++;
  let record = 0,
    run = 0,
    prev = "";
  for (const k of Object.keys(d.days).sort()) {
    run = Date.parse(k) - Date.parse(prev) === 86400000 ? run + 1 : 1;
    record = Math.max(record, run);
    prev = k;
  }
  const scores = Object.entries(d.history)
    .filter(([k]) => k.startsWith("thi:"))
    .flatMap(([, v]) => v.map((a) => a.score));
  let level = Math.min(100, 1 + Math.floor(xp / 200)),
    titles = [
      "Beginner",
      "Python Learner",
      "Problem Solver",
      "Python Developer",
      "Backend Learner",
      "API Builder",
      "Backend Developer",
      "Advanced Developer",
      "System Builder",
      "Master Learner",
    ];
  const minutes = (n: number) =>
    Math.floor(
      Array.from({ length: n }, (_, i) => d.days[day(-i)] || 0).reduce(
        (x, y) => x + y,
        0,
      ) / 60,
    );
  const daily = tasks[Number(day().replaceAll("-", "")) % tasks.length];
  return (
    <main>
      <div className="eyebrow">Tổng quan / {day()}</div>
      <h1>Góc học tập</h1>
      {(!d.text.backup || d.text.backup <= day(-7)) && (
        <blockquote>
          <a href="#quan-ly">Sao lưu tuần này →</a> Dữ liệu hiện chỉ nằm trong
          trình duyệt.
        </blockquote>
      )}
      <div className="row">
        <h2>{l.title}</h2>
        <a className="btn primary right" href="#hoc">
          Tiếp tục học →
        </a>
      </div>
      <Coach all={all} />
      <div className="metrics">
        {[
          ["Bài đã học", done.length + "/" + all.length],
          ["Bài đã giải", solved.length + "/" + tasks.length],
          ["Chuỗi ngày", streak],
          [
            "Điểm thi TB",
            scores.length
              ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) +
                "%"
              : "—",
          ],
        ].map(([a, b]) => (
          <div key={a}>
            <small>{a}</small>
            <h2>{b}</h2>
          </div>
        ))}
      </div>
      <div className="pair">
        <div>
          <h2>Hôm nay</h2>
          {[
            ["Lý thuyết", d.marks["read" + l.id], "hoc"],
            [
              "Bài bắt buộc",
              l.tasks.every((t) => !t.required || passed(t, d)),
              "tap",
            ],
            ["Quiz ≥ 80%", d.numbers["quiz" + l.id] >= 80, "thi"],
            ["Ôn tập · " + due + " thẻ", !due, "on"],
          ].map(([k, v, to]) => (
            <a key={String(k)} className="listitem" href={"#" + to}>
              {v ? "✓" : "○"} {k} →
            </a>
          ))}
          {daily && (
            <a className="listitem" href={"#tap/" + daily.id}>
              Thử thách ngày · {daily.title}
            </a>
          )}
        </div>
        <div>
          <h2>Mục tiêu</h2>
          {[1, 7, 30].map((n) => (
            <div className="meter" key={n}>
              <div>
                {n} ngày · {minutes(n)}/{d.numbers["goal" + n] || goal * n} phút
              </div>
              <progress
                value={minutes(n)}
                max={d.numbers["goal" + n] || goal * n}
              />
            </div>
          ))}
          <a href="#cai-dat">Chỉnh mục tiêu</a>
        </div>
      </div>
      <h2>Hoạt động trong 13 tuần</h2>
      <small>
        Ước tính khi tab hiển thị và có thao tác trong 3 phút gần nhất.
      </small>
      <div className="heat">
        {days.map((k) => (
          <div
            key={k}
            title={k + " · " + Math.floor((d.days[k] || 0) / 60) + " phút"}
            style={
              d.days[k]
                ? {
                    background: "var(--accent)",
                    opacity: Math.min(1, 0.28 + d.days[k] / 10000),
                  }
                : {}
            }
          />
        ))}
      </div>
      <p>
        7 ngày qua · {minutes(7)} phút　/　Tuần trước ·{" "}
        {minutes(14) - minutes(7)} phút　/　Kỷ lục · {record} ngày
      </p>
      <h2>
        Cấp {level} · {titles[Math.floor((level - 1) / 10)]}
      </h2>
      <p>{xp} XP · Mỗi cấp 200 XP</p>
      <progress value={xp % 200} max={200} />
      <div className="bar">
        {[
          ["Bước đầu", done.length > 0],
          ["Giải đúng", solved.length > 0],
          ["Điểm tuyệt đối", scores.includes(100)],
          ["Bền bỉ", record >= 7],
          ["Hoàn thành dự án", all.some((a) => projectDone(a, d))],
        ].map(([label, unlocked]) => (
          <span
            key={String(label)}
            className={"badge " + (unlocked ? "active" : "")}
          >
            {unlocked ? "✓ " : ""}
            {label}
          </span>
        ))}
      </div>
      <TopicList all={all} />
      <Skills all={all} />
      <h2>Kế hoạch tuần</h2>
      {days.slice(-7).map((_, i) => (
        <div className="row" key={i}>
          <label>{day(i)}</label>
          <input
            className="grow"
            placeholder="Nhiệm vụ cá nhân"
            value={d.text["plan" + day(i)] || ""}
            onChange={(e) => write("plan" + day(i), e.target.value)}
          />
          <input
            type="checkbox"
            checked={!!d.marks[day(i)]}
            onChange={() => mark(day(i))}
          />
        </div>
      ))}
    </main>
  );
}
const routes = [
  [
    "Python",
    "Hàm, dữ liệu, xử lý lỗi, tệp, kiểm thử, OOP và bất đồng bộ.",
    "Giải thích và tự sửa được một chương trình nhiều hàm.",
  ],
  [
    "Git & Linux",
    "Commit, nhánh, terminal và môi trường ảo.",
    "Dựng lại dự án trong WSL từ README.",
  ],
  [
    "Tự động hóa",
    "Xử lý CSV, đối soát đơn hàng, báo cáo.",
    "Giao công cụ kèm dữ liệu mẫu và hướng dẫn sử dụng cho khách hàng.",
  ],
  [
    "SQL & PostgreSQL",
    "Quan hệ, JOIN, transaction, index.",
    "Thiết kế và truy vấn hệ thống bán hàng.",
  ],
  [
    "HTTP & REST",
    "Phương thức, mã trạng thái, JSON.",
    "Giải thích một request từ client đến server.",
  ],
  [
    "FastAPI & Django",
    "API, xác thực, ORM và kiểm thử.",
    "Viết dịch vụ có phân quyền và test.",
  ],
  [
    "Triển khai",
    "Docker, CI/CD, Redis và giám sát.",
    "Đưa dịch vụ lên mạng và đọc được log.",
  ],
  [
    "Ứng tuyển",
    "CV, portfolio, phỏng vấn, tiếng Anh kỹ thuật.",
    "Trình bày bằng tiếng Anh quyết định thiết kế và cách debug.",
  ],
];
export function Roadmap({ all }: { all: Lesson[] }) {
  const d = useDB().data;
  return (
    <main>
      <div className="eyebrow">Lộ trình / Backend Developer</div>
      <h1>Từ Python tới Backend</h1>
      <p>
        Đánh dấu từng mốc sau khi tự làm được yêu cầu thực hành. Danh sách bài
        học phụ thuộc các gói bạn đã nạp.
      </p>
      {!!all.length && <Coach all={all} />}
      {routes.map(([title, desc, out], i) => (
        <section key={i}>
          <div className="bar">
            <small>0{i + 1}</small>
            <h2>{title}</h2>
          </div>
          <p>{desc}</p>
          <label>
            <input
              type="checkbox"
              checked={!!d.marks["path" + i]}
              onChange={() => mark("path" + i)}
            />
            {out}
          </label>
          {all
            .filter(
              (l) =>
                title.toLowerCase().includes(l.course.toLowerCase()) ||
                (i === 0 &&
                  !routes.some((r) =>
                    r[0].toLowerCase().includes(l.course.toLowerCase()),
                  )),
            )
            .map((l) => (
              <button
                key={l.id}
                className="listitem"
                onClick={() => openLesson(l.id)}
              >
                {l.id} · {l.title}
                <small>
                  {l.minutes} phút · {l.priority}
                </small>
                <span className="right">
                  {complete(l, d) ? "Đạt" : "Học →"}
                </span>
              </button>
            ))}
        </section>
      ))}
      <blockquote>
        {[0, 1, 3, 4].every((i) => d.marks["path" + i])
          ? "Bạn đã tự xác nhận các nền tảng để bắt đầu framework."
          : "Trước framework, hãy kiểm tra các mốc Python, Git, SQL và HTTP."}
      </blockquote>
    </main>
  );
}
export function Notebook({ all, l }: { all: Lesson[]; l?: Lesson }) {
  let d = useDB().data,
    [now, clock] = useState(Date.now()),
    [plan, set] = useState("");
  useEffect(() => {
    let h = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);
  let seconds = Math.max(0, Math.ceil(((d.numbers.timer || 0) - now) / 1000));
  let notes = Object.entries(d.text)
    .filter(([k]) => /^(note:|snippet:|journal)/.test(k))
    .map(([k, v]) => "## " + k + "\n" + v)
    .join("\n\n");
  let report = all
    .map((a) =>
      [
        a.id,
        a.title,
        complete(a, d) ? "Đạt" : "Đang học",
        day(),
        "Quiz " + (d.numbers["quiz" + a.id] || 0) + "%",
        a.tasks
          .map((t) => t.id + " " + (passed(t, d) ? "Đạt" : "Chưa đạt"))
          .join(", "),
        "Ôn " +
          a.quiz
            .filter((q) => d.marks["wrong" + q.id])
            .map((q) => q.topic)
            .join(", "),
        d.marks["ask" + a.id] ? "Cần gia sư giải thích" : "",
        d.text["note:" + a.id],
      ].join("\n"),
    )
    .join("\n\n");
  const [only, limit] = useState(false),
    [showCode, include] = useState(false);
  const selected = only && l ? [l] : all;
  const tutor = [
    "# Báo cáo học Python · " + day(),
    "Hãy kiểm tra điểm yếu, gợi ý từng bước và giao bài tiếp theo.",
    ...selected.map((a) =>
      [
        a.id + " · " + a.title,
        complete(a, d) ? "Đạt" : "Đang học",
        "Quiz tốt nhất " + (d.numbers["quiz" + a.id] ?? "—") + "%",
        ...a.tasks.map((t) => {
          const h = d.history[t.id]?.find((h) => !h.archived);
          return (
            t.id +
            " · " +
            (passed(t, d) ? "Đã đạt" : h ? "Cần làm lại" : "Chưa làm") +
            (showCode && h ? "\n" + h.code + "\n" + h.detail : "")
          );
        }),
        d.text["note:" + a.id] || "",
      ].join("\n"),
    ),
    "## Chủ đề cần ôn",
    ...topics(selected, d)
      .filter((x) => x.seen > x.right)
      .map((x) => x.name + " · " + x.right + "/" + x.seen),
    "## Việc tiếp theo",
    ...studyPlan(selected, d)
      .actions.slice(0, 4)
      .map((x) => x.title),
    d.text["journal" + day()] || "",
  ].join("\n\n");
  let map = all
    .map((a) =>
      [
        a.course,
        a.chapter,
        a.id,
        a.title,
        "v" + a.version,
        a.priority,
        a.minutes + " phút",
        a.requires.join(", "),
        a.goals.join(", "),
        a.sections.map((s) => s.example).filter(Boolean),
        a.tasks.map((t) => t.id),
        "Đạt quiz 80%, đọc và làm đủ bài bắt buộc.",
      ].join(" · "),
    )
    .join("\n\n");
  return (
    <main>
      <div className="eyebrow">Cá nhân</div>
      <h1>Sổ tay</h1>
      <div className="bar">
        <code>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </code>
        <button onClick={() => num("timer", Date.now() + 1500000)}>
          Tập trung 25 phút
        </button>
        <button onClick={() => num("timer", Date.now() + 300000)}>
          Nghỉ 5 phút
        </button>
        <button onClick={() => num("timer", 0)}>Dừng</button>
      </div>
      <h2>Nhật ký · {day()}</h2>
      <textarea
        value={d.text["journal" + day()] || ""}
        onChange={(e) => write("journal" + day(), e.target.value)}
        placeholder="Điều đã hiểu, lỗi đã gặp, việc cần làm tiếp…"
      />
      {l && (
        <>
          <h3>{l.title}</h3>
          <Notes id={l.id} />
        </>
      )}
      {all
        .filter((a) => d.marks["fav" + a.id])
        .map((a) => (
          <button
            key={a.id}
            className="listitem"
            onClick={() => openLesson(a.id)}
          >
            Đã lưu · {a.title}
          </button>
        ))}
      <details>
        <summary>Ghi chú & đoạn mã đã lưu</summary>
        <pre>{notes}</pre>
      </details>
      <h2>Trao đổi với gia sư</h2>
      <details>
        <summary>Tùy chỉnh báo cáo gia sư</summary>
        <label className="choice">
          <input type="checkbox" checked={only} onChange={() => limit(!only)} />
          Chỉ bài đang học
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={showCode}
            onChange={() => include(!showCode)}
          />
          Gồm mã và kết quả lần nộp gần nhất
        </label>
        <pre>{tutor}</pre>
        <button onClick={() => download("Gia-su-" + day() + ".md", tutor)}>
          Tải báo cáo gia sư
        </button>
      </details>
      <div className="bar">
        <button onClick={() => download("Ghi-chu.md", notes)}>
          Tải ghi chú
        </button>
        <button onClick={() => download("PYTHON-PROGRESS.md", report)}>
          Tiến độ .md
        </button>
        <button onClick={() => download("PYTHON-COURSE-MAP.md", map)}>
          Bản đồ .md
        </button>
        <button onClick={() => copy(tutor)}>Chép báo cáo</button>
      </div>
      <details>
        <summary>Nhập kế hoạch · mỗi dòng một ngày, tối đa 7 ngày</summary>
        <textarea value={plan} onChange={(e) => set(e.target.value)} />
        <button
          onClick={() => {
            update((p) =>
              plan
                .trim()
                .split("\n")
                .slice(0, 7)
                .forEach((x, i) => (p.text["plan" + day(i)] = x)),
            );
            go("tong-quan");
          }}
        >
          Áp dụng từ hôm nay
        </button>
      </details>
    </main>
  );
}
export function Projects({ all }: { all: Lesson[] }) {
  const d = useDB().data;
  return (
    <main>
      <div className="eyebrow">Thực hành / Dự án</div>
      <h1>Dự án</h1>
      {!all.some((l) => l.project) && (
        <p>Chưa có dự án. Nạp gói bài học có dự án để bắt đầu.</p>
      )}
      {all.map((l) => {
        let p = l.project;
        if (!p) return null;
        return (
          <section key={l.id}>
            <h2>{p.title}</h2>
            <MD>{p.brief}</MD>
            <p>
              {projectDone(l, d)
                ? "Đã hoàn thành dự án"
                : "Hoàn thành các mốc và qua bộ kiểm thử để nhận XP."}
            </p>
            <Lab id={"project:" + l.id} starter={p.starter} project={p.tests} />
            {p.steps.map((s, i) => (
              <label className="choice" key={i}>
                <input
                  type="checkbox"
                  checked={!!d.marks[l.id + "step" + i]}
                  onChange={() => mark(l.id + "step" + i)}
                />
                {s}
              </label>
            ))}
            <button
              onClick={() =>
                download(
                  l.id + "-project.zip",
                  zipSync({
                    "main.py": strToU8(p.starter),
                    "test_main.py": strToU8(p.tests),
                    "README.md": strToU8(p.brief + "\n" + p.steps.join("\n")),
                  }),
                )
              }
            >
              Tải khung dự án + test
            </button>
            <input
              placeholder="Liên kết repository cá nhân"
              value={d.text["repo" + l.id] || ""}
              onChange={(e) => write("repo" + l.id, e.target.value)}
            />
            <details>
              <summary>Bộ kiểm thử</summary>
              <pre>{p.tests}</pre>
            </details>
            {!d.marks.blind && (
              <details>
                <summary>Tham khảo</summary>
                <pre>{p.solution}</pre>
              </details>
            )}
          </section>
        );
      })}
    </main>
  );
}
const basics = [
  ["print(x)", "In giá trị ra màn hình."],
  ["input()", "Đọc một dòng và trả về str."],
  ["int(x) / float(x)", "Chuyển kiểu số."],
  ["len(s)", "Số phần tử."],
  ["str.strip()", "Bỏ khoảng trắng hai đầu."],
  ["str.lower()", "Đổi thành chữ thường."],
  ["str.split()", "Tách chuỗi thành danh sách."],
  ["list.append(x)", "Thêm x vào cuối danh sách."],
  ["dict.get(k)", "Tra khóa, mặc định None nếu thiếu."],
  ["TypeError", "Kiểm tra kiểu và đối số."],
  ["ValueError", "Kiểm tra nội dung khi chuyển kiểu."],
  ["NameError", "Kiểm tra cách viết tên và phạm vi."],
  ["Terminal · pwd / ls / cd", "Vị trí hiện tại / liệt kê / đổi thư mục."],
  ["Git · git status", "Xem tệp đã thay đổi."],
  ["VS Code · Ctrl + P", "Mở nhanh tệp."],
  ["pathlib.Path", "Biểu diễn đường dẫn tệp."],
];
export function Search({ all }: { all: Lesson[] }) {
  const [q, set] = useState("");
  let has = (s: string) => norm(s).includes(norm(q));
  return (
    <main>
      <h1>Tìm kiếm & tra cứu</h1>
      <input
        autoFocus
        placeholder="Tìm bài, mã, thuật ngữ… (Ctrl + K)"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {all.map((a) => (
        <div key={a.id}>
          {has(
            [
              a.id,
              a.title,
              a.course,
              a.chapter,
              ...a.sections.flatMap((s) => [s.title, s.body, s.code, s.after]),
            ].join(" "),
          ) && (
            <button className="listitem" onClick={() => openLesson(a.id)}>
              {a.id} · {a.title} →
            </button>
          )}
          {q &&
            a.tasks
              .filter((t) => has(t.title + t.prompt + t.id))
              .map((t) => (
                <a key={t.id} href={"#tap/" + t.id} className="listitem">
                  {t.id} · {t.title}
                </a>
              ))}
        </div>
      ))}
      <h2>Tham khảo nhanh</h2>
      <Reference all={all} q={q} basics={basics} />
      <p>
        <a
          href="https://docs.python.org/3/library/functions.html"
          target="_blank"
          rel="noreferrer"
        >
          Built-in functions ↗
        </a>
        　
        <a
          href="https://docs.python.org/3/library/"
          target="_blank"
          rel="noreferrer"
        >
          Thư viện chuẩn Python ↗
        </a>
      </p>
    </main>
  );
}

import { useState, useRef, useEffect } from "react";
import { EditorView, basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
import { indentWithTab } from "@codemirror/commands";
import { keymap } from "@codemirror/view";
import { diffLines } from "diff";
import {
  Play,
  Square,
  Copy,
  RotateCcw,
  Download,
  StepForward,
  Check,
  Bookmark,
} from "lucide-react";
import {
  useDB,
  update,
  write,
  copy,
  mark,
  download,
  toast,
  log,
  go,
} from "./store";
import { Task, date, prediction } from "./model";
export function Editor({
  value,
  onChange,
  run,
}: {
  value: string;
  onChange: (val: string) => void;
  run: () => void;
}) {
  let el = useRef<HTMLDivElement>(null),
    view = useRef<EditorView>(null),
    current = useRef({ onChange, run });
  current.current = { onChange, run };
  useEffect(() => {
    const v = new EditorView({
      parent: el.current!,
      doc: value,
      extensions: [
        basicSetup,
        python(),
        oneDark,
        keymap.of([
          indentWithTab,
          {
            key: "Mod-Enter",
            run: () => {
              current.current.run();
              return true;
            },
          },
        ]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) current.current.onChange(u.state.doc.toString());
        }),
        EditorView.contentAttributes.of({ "aria-label": "Mã Python" }),
      ],
    });
    view.current = v;
    return () => v.destroy();
  }, []);
  useEffect(() => {
    let v = view.current!;
    if (value !== v.state.doc.toString())
      v.dispatch({
        changes: { from: 0, to: v.state.doc.length, insert: value },
      });
  }, [value]);
  return <div className="editor" ref={el} />;
}
type Frame = {
  event: string;
  line: number;
  values: Record<string, string>;
  result: string;
  stack: string[];
};
type Row = {
  goal?: string;
  out: string;
  error?: string;
  ok: boolean;
  actual?: string;
};
type Result = { frames: Frame[]; rows: Row[]; issues: string[] };
function Trace({ frames, code }: { frames: Frame[]; code: string }) {
  const [i, seek] = useState(0),
    [play, set] = useState(false),
    [breaks, toggle] = useState<number[]>([]),
    [speed, rate] = useState(900);
  useEffect(() => {
    if (play && i < frames.length - 1) {
      const t = setTimeout(() => {
        seek(i + 1);
        if (
          frames[i + 1].event === "line" &&
          breaks.includes(frames[i + 1].line)
        )
          set(false);
      }, speed);
      return () => clearTimeout(t);
    }
    set(false);
  }, [play, i, speed, breaks]);
  let f = frames[i];
  return (
    <div className="trace">
      <div className="bar">
        <button onClick={() => seek(i - 1)} disabled={!i}>
          Lùi
        </button>
        <button onClick={() => set(!play)}>{play ? "Dừng" : "Phát"}</button>
        <button onClick={() => seek(i + 1)} disabled={i >= frames.length - 1}>
          Tiếp
        </button>
        <select value={speed} onChange={(e) => rate(+e.target.value)}>
          <option value={1800}>0.5×</option>
          <option value={900}>1×</option>
          <option value={450}>2×</option>
        </select>
        {i + 1} / {frames.length}
      </div>
      <input
        type="range"
        min={0}
        max={frames.length - 1}
        value={i}
        onChange={(e) => seek(+e.target.value)}
      />
      <small>
        Ngăn xếp • {f.stack.join(" → ")} •{" "}
        {f.event === "line"
          ? "Trước khi chạy"
          : f.event === "call"
            ? "Gọi hàm"
            : f.event === "return"
              ? "Trả về " + f.result
              : "Ngoại lệ"}
      </small>
      <small>Chọn dòng để đặt điểm dừng khi phát lại.</small>
      <pre>
        {code.split("\n").map((s, j) => (
          <span className={j + 1 === f.line ? "here" : ""} key={j}>
            <button
              className="breakpoint"
              aria-pressed={breaks.includes(j + 1)}
              aria-label={"Điểm dừng dòng " + (j + 1)}
              onClick={() =>
                toggle(
                  breaks.includes(j + 1)
                    ? breaks.filter((n) => n !== j + 1)
                    : [...breaks, j + 1],
                )
              }
            >
              {breaks.includes(j + 1) ? "● " : "  "}
              {j + 1}
            </button>
            {"   " + s + "\n"}
          </span>
        ))}
      </pre>
      {Object.entries(f.values).map(([k, v]) => (
        <div key={k}>
          <code>{k}</code> {v}{" "}
          {i > 0 && frames[i - 1].values[k] !== v && (
            <small className="ok">← {frames[i - 1].values[k] ?? "Mới"}</small>
          )}
        </div>
      ))}
      <small>
        # là phần cuối ID đối tượng trong lần chạy này. Tối đa 250 bước.
      </small>
    </div>
  );
}
const hints: Record<string, string> = {
  SyntaxError: "Xem lại dấu hai chấm, dấu ngoặc và vị trí return.",
  TypeError: "Kiểm tra kiểu dữ liệu, số đối số và khả năng hàm đã trả None.",
  NameError: "Kiểm tra tên và vị trí định nghĩa trước khi dùng.",
  IndentationError: "Thụt lề cùng khối bằng 4 khoảng trắng.",
  ValueError: "Dữ liệu đầu vào có đúng dạng số mà hàm yêu cầu?",
  EOFError: "Điền đủ các dòng dữ liệu đầu vào trước khi chạy.",
  ZeroDivisionError: "Kiểm tra mẫu số trước khi chia.",
};
export function Lab({
  id,
  starter = "",
  stdin = "",
  task,
  workspace = false,
  project,
}: {
  id: string;
  starter?: string;
  stdin?: string;
  task?: Task;
  workspace?: boolean;
  project?: string;
}) {
  const d = useDB().data,
    guess = task && prediction(task),
    guesses = guess
      ? task.tests.map((_, i) => d.text["predict:" + id + ":" + i] ?? "")
      : undefined,
    key = "code:" + id,
    code = workspace ? (d.files[id] ?? "") : (d.text[key] ?? starter),
    input = d.text["in:" + id] ?? stdin;
  const [result, show] = useState<Result>(),
    [busy, set] = useState(""),
    [problem, err] = useState(""),
    [submission, sub] = useState(false),
    [ran, snapshot] = useState(""),
    [comparing, compare] = useState<string>();
  const worker = useRef<Worker>(null),
    timer = useRef(0);
  function change(s: string) {
    if (workspace)
      update((p) => {
        p.files[id] = s;
      });
    else write(key, s);
  }
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    clearTimeout(timer.current);
    set("");
  }
  useEffect(() => () => stop(), []);
  function run(mode = "run") {
    if (worker.current) return;
    if (guess && mode === "grade" && guesses?.some((x) => !x.trim()))
      return err("Hãy điền dự đoán cho từng ca trước khi nộp.");
    if (guess && mode === "grade" && code !== starter)
      return err("Hãy khôi phục mã ban đầu để chấm dự đoán.");
    err("");
    show(undefined);
    sub(mode === "grade");
    snapshot(code);
    const w = new Worker("./runner.js");
    worker.current = w;
    set("Đang nạp Python…");
    const fail = (message: string) => {
      stop();
      err(message);
    };
    timer.current = window.setTimeout(
      () => fail("Chưa tải được Python. Hãy kiểm tra kết nối lần đầu."),
      60000,
    );
    w.onerror = () =>
      fail("Không thể mở Python. Kiểm tra bộ nhớ và tải lại trang.");
    w.onmessage = ({ data: r }) => {
      if (r.ready) {
        clearTimeout(timer.current);
        timer.current = window.setTimeout(
          () => fail("Đã dừng vì chạy quá 8 giây. Kiểm tra vòng lặp."),
          8000,
        );
        set("Đang chạy…");
        return;
      }
      if (r.failure || !Array.isArray(r.rows)) {
        fail(r.failure || "Không đọc được kết quả");
        return;
      }
      stop();
      show(r);
      const score = Math.round(
        (100 * r.rows.filter((a: Row) => a.ok).length) / r.rows.length,
      );
      if (mode === "grade" || workspace)
        update((p) =>
          log(
            p,
            workspace ? "file:" + id : id,
            score,
            code,
            (guesses ? "Dự đoán · " + JSON.stringify(guesses) + "\n" : "") +
              r.rows
                .map((a: Row, i: number) =>
                  [i + 1, a.ok ? "Đạt" : "Sai", a.actual, a.out, a.error].join(
                    " ",
                  ),
                )
                .join("\n")
                .slice(0, 3000),
          ),
        );
    };
    w.postMessage({
      code,
      stdin: input,
      files: workspace ? d.files : {},
      task: mode === "grade" ? task : undefined,
      predictions: mode === "grade" ? guesses : undefined,
      project: mode === "grade" ? project : undefined,
      trace: mode === "trace",
    });
  }
  const history = d.history[workspace ? "file:" + id : id] || [];
  return (
    <div className={"lab " + (workspace ? "big" : "")}>
      <div className="labhead bar">
        <b>{workspace ? id : project ? "main.py" : id + ".py"}</b>
        <span className="grow" />
        <button title="Sao chép" onClick={() => copy(code)}>
          <Copy />
        </button>
        <button
          title="Tải tệp Python"
          onClick={() =>
            download(workspace ? id : project ? "main.py" : id + ".py", code)
          }
        >
          <Download />
        </button>
        <button
          title="Khôi phục mã ban đầu"
          onClick={() => {
            if (confirm("Thay mã đang sửa bằng mã ban đầu?")) change(starter);
          }}
        >
          <RotateCcw />
        </button>
        {busy ? (
          <button
            onClick={() => {
              stop();
              err("Đã dừng.");
            }}
          >
            <Square />
            Dừng
          </button>
        ) : (
          <button className="primary" onClick={() => run()}>
            <Play />
            Chạy thử
          </button>
        )}
      </div>
      <Editor value={code} onChange={change} run={() => run()} />
      {guess && (
        <div className="predict">
          <b>Dự đoán đầu ra</b>
          <p>
            Nhập từng dòng được in ra khi thay đối số trong lời gọi mẫu. Phần
            này được chấm trực tiếp.
          </p>
          {task.tests.map((t, i) => (
            <label key={i}>
              {task.fn}({t.args.join(", ")})
              <textarea
                rows={3}
                value={guesses![i]}
                onChange={(e) =>
                  write("predict:" + id + ":" + i, e.target.value)
                }
              />
            </label>
          ))}
        </div>
      )}
      <details open={!!stdin || workspace || !!task}>
        <summary>Dữ liệu cho input() · mỗi giá trị một dòng</summary>
        <textarea
          rows={2}
          placeholder="Ví dụ 18000 rồi xuống dòng nhập 2"
          value={input}
          onChange={(e) => write("in:" + id, e.target.value)}
        />
      </details>
      <div className="bar controls">
        <button disabled={!!busy} onClick={() => run("trace")}>
          <StepForward />
          Từng bước
        </button>
        {workspace && (
          <button
            onClick={() =>
              change(
                code
                  .split("\n")
                  .map((line) =>
                    line
                      .replace(/^\t+/, (t) => "    ".repeat(t.length))
                      .trimEnd(),
                  )
                  .join("\n"),
              )
            }
          >
            Chuẩn hóa khoảng trắng
          </button>
        )}
        <button
          title="Lưu đoạn code"
          onClick={() => {
            write("snippet:" + id, code);
            toast("Đã lưu trong Sổ tay");
          }}
        >
          <Bookmark />
          Lưu mã
        </button>
        {(task || project) && (
          <button
            disabled={!!busy}
            className="primary right"
            onClick={() => run("grade")}
          >
            <Check />
            {project ? "Chấm dự án" : "Nộp bài"}
          </button>
        )}
      </div>
      <div
        aria-live="polite"
        className="output"
        data-result={result ? "ready" : undefined}
      >
        {busy || problem}
        {result && (
          <>
            {ran !== code && (
              <small>Đây là kết quả của lần chạy trước khi sửa.</small>
            )}
            <b>
              {submission
                ? "Đạt " +
                  result.rows.filter((r) => r.ok).length +
                  " / " +
                  result.rows.length +
                  " kiểm thử"
                : "Kết quả"}
            </b>
            {result.rows.map((r, i) => (
              <div key={i}>
                {submission && project && (
                  <p className={r.ok ? "ok" : "bad"}>
                    {r.ok
                      ? "Qua bộ kiểm thử · " + r.actual
                      : "Chưa qua bộ kiểm thử dự án"}
                  </p>
                )}
                {submission && task && (
                  <div className="row">
                    <strong className={r.ok ? "ok" : "bad"}>
                      {r.ok ? "Đạt" : "Sai"} · {i + 1}
                    </strong>
                    <code>
                      {task.fn
                        ? task.fn + "(" + formatInputs(task.tests[i]) + ")"
                        : "Đầu ra"}
                      {task.tests[i].substitute &&
                        " · Thay " + task.tests[i].substitute!.join(" → ")}
                      {task.tests[i].stdin &&
                        " · input " + JSON.stringify(task.tests[i].stdin)}
                    </code>
                    <span>
                      Cần {formatGoal(r.goal ?? task.tests[i].expected)} · Nhận{" "}
                      {guess ? JSON.stringify(r.actual) : (r.actual ?? "—")}
                    </span>
                  </div>
                )}
                {(!submission || !r.ok) && (
                  <pre>
                    {r.out ||
                      (!r.error
                        ? "Không có output. Dùng print() nếu muốn xem giá trị."
                        : "")}
                  </pre>
                )}
                {r.error && (
                  <>
                    <pre className="bad">{r.error}</pre>
                    {
                      Object.entries(hints).find(([k]) =>
                        r.error?.includes(k + ":"),
                      )?.[1]
                    }
                  </>
                )}
              </div>
            ))}
            {!!result.issues.length && (
              <h3>Gợi ý cải thiện mã · không trừ điểm</h3>
            )}
            {result.issues.map((x) => (
              <p key={x}>{x}</p>
            ))}
            {!!result.frames.length && (
              <Trace frames={result.frames} code={ran} />
            )}
          </>
        )}
      </div>
      {task &&
        !d.marks.blind &&
        !id.startsWith("exam-") &&
        history.length > 0 && (
          <details>
            <summary>So sánh với lời giải mẫu</summary>
            <small>− Mã của bạn　+ Lời giải tham khảo</small>
            <pre>
              {diffLines(code, task.solution).map((part, i) => (
                <span
                  key={i}
                  className={part.added ? "ok" : part.removed ? "bad" : ""}
                >
                  {part.value
                    .split(/(?<=\n)/)
                    .map(
                      (line) =>
                        (part.added ? "+ " : part.removed ? "− " : "  ") + line,
                    )
                    .join("")}
                </span>
              ))}
            </pre>
          </details>
        )}
      {history.length > 0 && (
        <details>
          <summary>Lịch sử · {history.length} lần</summary>
          {history.map((h) => (
            <details key={h.time}>
              <summary>
                {date(h.time)} · {h.score}% {h.archived ? " · Đề cũ" : ""}
              </summary>
              <pre>{h.code}</pre>
              <pre>{h.detail}</pre>
              <button onClick={() => compare(h.code)}>So sánh</button>{" "}
              <button onClick={() => change(h.code)}>Dùng lại</button>{" "}
              <button
                onClick={() =>
                  copy(
                    [
                      id,
                      task?.prompt,
                      h.code,
                      h.detail,
                      "Hãy nhận xét và gợi ý từng bước.",
                    ].join("\n"),
                  )
                }
              >
                Chép báo cáo
              </button>
            </details>
          ))}
          {comparing !== undefined && (
            <pre>
              {diffLines(comparing, code).map((x, i) => (
                <span
                  key={i}
                  className={x.added ? "ok" : x.removed ? "bad" : ""}
                >
                  {x.added ? "+ " : x.removed ? "- " : "  "}
                  {x.value}
                </span>
              ))}
            </pre>
          )}
        </details>
      )}
    </div>
  );
}
export function Playground() {
  let d = useDB().data,
    active = d.active;
  function add(name: string, body = "") {
    if (!/^[a-zA-Z_]\w*\.py$/.test(name))
      return toast("Đặt tên dạng bai_tap.py");
    if (name in d.files && !confirm("Thay nội dung " + name + "?")) return;
    update((p) => {
      p.files[name] = body;
      p.active = name;
    });
  }
  return (
    <main className="wide">
      <div className="eyebrow">Thực hành / Python</div>
      <h1>Playground</h1>
      <div className="bar">
        {Object.keys(d.files).map((k) => (
          <button
            className={k === active ? "active" : ""}
            key={k}
            onClick={() =>
              update((p) => {
                p.active = k;
              })
            }
          >
            {k}
          </button>
        ))}
        <button
          onClick={() => {
            let name = prompt("Tên tệp Python", "bai_tap.py");
            if (name) add(name);
          }}
        >
          + Tệp mới
        </button>
        <label className="btn">
          Mở .py
          <input
            hidden
            type="file"
            accept=".py"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) add(f.name, await f.text());
            }}
          />
        </label>
        <button
          disabled={Object.keys(d.files).length <= 1}
          onClick={() => {
            if (confirm("Xóa " + active + "?"))
              update((p) => {
                delete p.files[active];
                p.active = Object.keys(p.files)[0];
              });
          }}
        >
          Xóa tệp
        </button>
      </div>
      <Lab workspace key={active} id={active} />
      <p className="muted">
        Ctrl + Enter để chạy. Các tệp bên cạnh có thể được import. Chỉ chạy mã
        và gói bài học mà bạn tin cậy.
      </p>
    </main>
  );
}

function formatInputs(t: Task["tests"][number]) {
  const v = t.expected;
  return v && typeof v === "object"
    ? v.calls
        .map(
          (c) =>
            c.inputs + (c.rules.includes("alias") ? " · cùng đối tượng" : ""),
        )
        .join(") rồi (")
    : t.args.map((x) => JSON.stringify(x)).join(", ");
}
function formatGoal(v: unknown) {
  if (v && typeof v === "object" && "calls" in v && Array.isArray(v.calls))
    return v.calls.map((c) => c.output).join(" rồi ");
  return JSON.stringify(v);
}

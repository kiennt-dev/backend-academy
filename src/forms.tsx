import { useState } from "react";
import { Lesson, Q, Task } from "./model";

function JsonValue({
  value,
  change,
  array = false,
}: {
  value: unknown;
  change: (x: any) => void;
  array?: boolean;
}) {
  const [draft, set] = useState(JSON.stringify(value)),
    [ok, valid] = useState(true);
  return (
    <label>
      {array ? "Đối số · mảng JSON" : "Kết quả · giá trị JSON"}
      <input
        value={draft}
        required
        onChange={(e) => {
          const text = e.target.value;
          set(text);
          try {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed) !== array) throw Error();
            change(parsed);
            valid(true);
          } catch {
            valid(false);
          }
        }}
      />
      {!ok && (
        <small className="bad" role="alert">
          {" "}
          Kiểm tra JSON. Đặt chuỗi trong dấu nháy kép.
        </small>
      )}
    </label>
  );
}
type Extra = Pick<
  Lesson,
  "goals" | "requires" | "quiz" | "tasks" | "cards" | "terms" | "project"
>;
export function Forms({
  data: a,
  change,
}: {
  data: Extra;
  change: (p: Partial<Extra>) => void;
}) {
  const quiz = (i: number, p: Partial<Q>) =>
    change({ quiz: a.quiz.map((x, j) => (i === j ? { ...x, ...p } : x)) });
  const task = (i: number, p: Partial<Task>) =>
    change({ tasks: a.tasks.map((x, j) => (i === j ? { ...x, ...p } : x)) });
  const lines = (v: string) => (v ? v.split("\n") : []);
  return (
    <div className="forms">
      <label>
        Mục tiêu · mỗi dòng một mục
        <textarea
          value={a.goals.join("\n")}
          onChange={(e) => change({ goals: lines(e.target.value) })}
        />
      </label>
      <label>
        Mã tiên quyết · mỗi dòng một mã
        <textarea
          value={a.requires.join("\n")}
          onChange={(e) => change({ requires: lines(e.target.value) })}
        />
      </label>
      <h3>Câu hỏi · {a.quiz.length}</h3>
      {a.quiz.map((q, i) => (
        <details key={i}>
          <summary>
            {q.id} · {q.ask}
          </summary>
          <div className="pair">
            <label>
              Mã câu
              <input
                value={q.id}
                onChange={(e) => quiz(i, { id: e.target.value })}
              />
            </label>
            <label>
              Chủ đề
              <input
                value={q.topic}
                onChange={(e) => quiz(i, { topic: e.target.value })}
              />
            </label>
          </div>
          <label>
            Độ khó{" "}
            <select
              value={q.level ?? 0}
              onChange={(e) => quiz(i, { level: +e.target.value || undefined })}
            >
              <option value={0}>Chưa phân loại</option>
              {[1, 2, 3, 4, 5].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Câu hỏi
            <textarea
              value={q.ask}
              onChange={(e) => quiz(i, { ask: e.target.value })}
            />
          </label>
          <label>
            Lựa chọn · mỗi dòng một phương án, để trống khi điền từ
            <textarea
              value={q.options.join("\n")}
              onChange={(e) => quiz(i, { options: lines(e.target.value) })}
            />
          </label>
          <label>
            Đáp án đúng · mỗi dòng một đáp án
            <textarea
              value={q.answers.join("\n")}
              onChange={(e) => quiz(i, { answers: lines(e.target.value) })}
            />
          </label>
          <label>
            Giải thích
            <textarea
              value={q.explain}
              onChange={(e) => quiz(i, { explain: e.target.value })}
            />
          </label>
          {q.options.map((x, j) => (
            <label key={j}>
              Nhận xét khi chọn {x}
              <input
                value={q.feedback?.[x] ?? ""}
                onChange={(e) =>
                  quiz(i, { feedback: { ...q.feedback, [x]: e.target.value } })
                }
              />
            </label>
          ))}
          <button
            onClick={() => change({ quiz: a.quiz.filter((_, j) => j !== i) })}
          >
            Xóa câu
          </button>
        </details>
      ))}
      <button
        onClick={() =>
          change({
            quiz: [
              ...a.quiz,
              {
                id: "Q-" + crypto.randomUUID().slice(0, 8),
                ask: "Câu hỏi mới",
                options: [],
                answers: [],
                topic: "",
                explain: "",
              },
            ],
          })
        }
      >
        + Thêm câu hỏi
      </button>
      <h3>Bài tập · {a.tasks.length}</h3>
      {a.tasks.map((t, i) => (
        <details key={i}>
          <summary>
            {t.id} · {t.title}
          </summary>
          <div className="pair">
            {(["id", "title", "fn", "helper"] as const).map((k, j) =>
              t.sheet && j > 1 ? null : (
                <label key={k}>
                  {
                    [
                      "Mã bài tập",
                      "Tên bài tập",
                      "Hàm cần kiểm tra",
                      "Hàm phụ",
                    ][j]
                  }
                  <input
                    value={t[k] ?? ""}
                    onChange={(e) =>
                      task(i, {
                        [k]:
                          e.target.value ||
                          (["fn", "helper"].includes(k) ? undefined : ""),
                      })
                    }
                  />
                </label>
              ),
            )}
          </div>
          <div className="bar">
            <label>
              Cấp{" "}
              <select
                value={t.level}
                onChange={(e) => task(i, { level: +e.target.value })}
              >
                {[1, 2, 3, 4, 5].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {(["required", "pure", "predict"] as const).map((k, j) =>
              t.sheet && k !== "required" ? null : (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={!!t[k]}
                    onChange={(e) => task(i, { [k]: e.target.checked })}
                  />
                  {["Bắt buộc", "Không in", "Dự đoán output"][j]}
                </label>
              ),
            )}
          </div>
          {(["prompt", "starter", "solution", "why"] as const).map((k, j) =>
            t.sheet && k === "starter" ? null : (
              <label key={k}>
                {
                  [
                    "Đề bài",
                    "Mã ban đầu",
                    t.sheet ? "Lời giải" : "Lời giải Python",
                    "Phân tích",
                  ][j]
                }
                <textarea
                  rows={4}
                  value={t[k]}
                  onChange={(e) => task(i, { [k]: e.target.value })}
                />
              </label>
            ),
          )}
          <label>
            Gợi ý · mỗi dòng một gợi ý
            <textarea
              value={t.hints.join("\n")}
              onChange={(e) => task(i, { hints: lines(e.target.value) })}
            />
          </label>
          {t.sheet && (
            <div className="panel">
              <b>Phiếu thực hành · {t.sheet.length} mục</b>
              <p>
                Chọn JSON nâng cao để sửa các ô và tiêu chí trong trường sheet.
              </p>
              {t.sheet.map((f, j) => (
                <p key={j}>
                  {j + 1}. {f.label} ·{" "}
                  {f.rubric ? "Tự đối chiếu" : "Chấm tự động"}
                </p>
              ))}
            </div>
          )}
          {t.tests.map((test, n) => {
            const patch = (p: Partial<typeof test>) =>
              task(i, {
                tests: t.tests.map((x, m) => (m === n ? { ...x, ...p } : x)),
              });
            return (
              <fieldset key={n + "-" + t.tests.length}>
                <legend>Ca kiểm thử {n + 1}</legend>
                <div className="pair">
                  <JsonValue
                    array
                    value={test.args}
                    change={(args) => patch({ args })}
                  />
                  <JsonValue
                    value={test.expected}
                    change={(expected) => patch({ expected })}
                  />
                </div>
                <label>
                  Đầu vào
                  <textarea
                    value={test.stdin}
                    onChange={(e) => patch({ stdin: e.target.value })}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={test.stdout !== undefined}
                    onChange={(e) =>
                      patch({ stdout: e.target.checked ? "" : undefined })
                    }
                  />{" "}
                  Kiểm tra cả phần in ra
                </label>
                {test.stdout !== undefined && (
                  <textarea
                    value={test.stdout}
                    onChange={(e) => patch({ stdout: e.target.value })}
                  />
                )}
                <button
                  onClick={() =>
                    task(i, { tests: t.tests.filter((_, j) => j !== n) })
                  }
                >
                  Xóa ca
                </button>
              </fieldset>
            );
          })}
          <div className="bar">
            {!t.sheet && (
              <button
                onClick={() =>
                  task(i, {
                    tests: [
                      ...t.tests,
                      { args: [], expected: null, stdin: "" },
                    ],
                  })
                }
              >
                + Thêm ca
              </button>
            )}
            <button
              onClick={() =>
                change({ tasks: a.tasks.filter((_, j) => i !== j) })
              }
            >
              Xóa bài tập
            </button>
          </div>
        </details>
      ))}
      <button
        onClick={() =>
          change({
            tasks: [
              ...a.tasks,
              {
                id: "BT-" + crypto.randomUUID().slice(0, 8),
                title: "Bài tập mới",
                level: 1,
                required: true,
                pure: false,
                prompt: "",
                starter: "",
                hints: [],
                solution: "",
                why: "",
                tests: [],
              },
            ],
          })
        }
      >
        + Thêm bài tập
      </button>
    </div>
  );
}

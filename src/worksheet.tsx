import { useState } from "react";
import { Worksheet, Progress, Task, date } from "./model";
import { useDB, update, mark, log } from "./store";
import { ArrowLeft, ArrowRight } from "lucide-react";

const fieldKey = (id: string, i: number) => "sheet:" + id + ":" + i;
export function checkSheet(fields: Worksheet, id: string, d: Progress) {
  let right = 0;
  const rows = fields.map((field, i) => {
    const k = fieldKey(id, i);
    const text = (d.text[k] ?? "").trim();
    const clean = (v: string) =>
      field.exact
        ? v.trim()
        : v
            .trim()
            .toLowerCase()
            .replace(/\s*,\s*/g, ",")
            .replace(/[ \t]+/g, " ");
    const ok =
      !!text &&
      (field.accept
        ? field.accept.some((a) => clean(a) === clean(text))
        : !!d.marks[k]);
    if (ok) right++;
    return { ok, text, label: field.label, manual: !!field.rubric };
  });
  const details = rows.map((x, i) =>
    [
      i + 1 + ". " + x.label,
      x.text || "Bỏ trống",
      (x.ok ? "Đạt" : "Cần xem lại") + (x.manual ? " · Tự đánh giá" : ""),
      ...(fields[i].explain ? [fields[i].explain] : []),
      ...(!x.ok && fields[i].accept
        ? ["Đáp án · " + fields[i].accept![0]]
        : []),
    ].join("\n"),
  );
  return {
    right,
    details,
    score: Math.floor((100 * right) / fields.length),
    rows,
  };
}

export function Fields({
  fields,
  id,
  until = Infinity,
}: {
  fields: Worksheet;
  id: string;
  until?: number;
}) {
  const d = useDB().data;
  return (
    <div className="fields">
      {fields.map((a, i) => {
        const k = fieldKey(id, i),
          value = d.text[k] ?? "";
        return (
          <div className="field" key={k}>
            <label>
              <b>
                {i + 1}. {a.label}
              </b>
              <textarea
                rows={a.rubric ? 4 : a.exact ? 3 : 2}
                className={a.exact ? "mono" : ""}
                value={value}
                onChange={(e) => {
                  const text = e.target.value;
                  if (Date.now() < until)
                    update((p) => {
                      p.text[k] = text;
                      delete p.marks[k];
                    });
                }}
              />
            </label>
            {a.rubric && (
              <label className="checkline">
                <input
                  type="checkbox"
                  disabled={!value.trim()}
                  checked={!!d.marks[k]}
                  onChange={() => {
                    if (Date.now() < until) mark(k);
                  }}
                />
                Tự đối chiếu · {a.rubric}
              </label>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function WrittenTask({ task: t }: { task: Task }) {
  const d = useDB().data,
    fields = t.sheet!,
    history = d.history[t.id] ?? [];
  const [report, set] = useState<ReturnType<typeof checkSheet>>();
  const current = checkSheet(fields, t.id, d);
  const ready = current.rows.every(
    (x, i) => x.text && (!x.manual || d.marks[fieldKey(t.id, i)]),
  );
  return (
    <section className="worksheet">
      <h3>Phiếu thực hành</h3>
      <small>
        Web chấm các ô có đáp án cố định.
        {fields.some((f) => f.rubric)
          ? " Phần tự đối chiếu do bạn xác nhận sau khi thực hành."
          : ""}
      </small>
      <Fields fields={fields} id={t.id} />
      <div className="bar">
        <small>
          {current.rows.filter((r) => r.text).length}/{fields.length} ô đã điền
        </small>
        <button
          className="primary right"
          disabled={!ready}
          onClick={() => {
            update(
              (p) =>
                log(
                  p,
                  t.id,
                  current.score,
                  current.rows.map((x) => x.text).join("\n"),
                  current.details.join("\n\n"),
                ),
              true,
            );
            set(current);
          }}
        >
          Nộp bài
        </button>
      </div>
      {report && (
        <div className="answer-check" role="status">
          <b>
            Đạt {report.right} / {fields.length} mục
          </b>
          {report.rows.map((x, i) => (
            <p key={i} className={x.ok ? "ok" : "bad"}>
              {i + 1}. {x.ok ? "Đạt" : "Xem lại"}
              {x.manual ? " · Tự đánh giá" : ""}
            </p>
          ))}
          {report.details.join() !== current.details.join() && (
            <small>Đã sửa câu trả lời sau lần nộp này.</small>
          )}
        </div>
      )}
      {history.length > 0 && (
        <details>
          <summary>Lịch sử · {history.length} lần</summary>
          {history.map((h) => (
            <details key={h.time}>
              <summary>
                {date(h.time)} · {h.score}% {h.archived && "· Đề cũ"}
              </summary>
              <pre>{h.detail}</pre>
            </details>
          ))}
        </details>
      )}
    </section>
  );
}

export function SplitMoney() {
  const [total, money] = useState(10),
    [n, people] = useState(3),
    [step, set] = useState(0);
  const base = n ? Math.floor(total / n) : 0,
    remain = n ? total % n : 0;
  return (
    <div className="panel simulation">
      <h3>Chia từng đồng</h3>
      <div className="pair">
        {[
          ["Tổng tiền", total, 1000000, money],
          ["Số người", n, 8, people],
        ].map(([label, value, max, change]) => (
          <label key={String(label)}>
            {String(label)}{" "}
            <input
              type="number"
              min={0}
              max={Number(max)}
              value={Number(value)}
              onChange={(e) => {
                (change as typeof money)(
                  Math.max(
                    0,
                    Math.min(Number(max), Math.floor(Number(e.target.value))),
                  ),
                );
                set(0);
              }}
            />
          </label>
        ))}
      </div>
      <svg
        className="flow"
        viewBox="0 0 336 225"
        role="img"
        aria-label="Nếu số người lớn hơn 0, chia phần cơ bản và phát phần dư. Nếu không, báo lỗi và dừng."
      >
        <g stroke="currentColor" fill="var(--bg)" strokeWidth="1.25">
          <rect x="89" y="3" width="158" height="32" rx="7" />
          <path d="M168 35V50m-4-5 4 5 4-5" />
          <path d="M168 51 236 87 168 123 100 87Z" />
          <g className={!n ? "chosen" : ""}>
            <path d="M100 87H66V142m-4-5 4 5 4-5" fill="none" />
            <rect x="5" y="143" width="122" height="34" rx="7" />
          </g>
          <g className={n ? "chosen" : ""}>
            <path
              d="M236 87H250V142m-4-5 4 5 4-5M250 177V189m-4-5 4 5 4-5"
              fill="none"
            />
            <rect x="176" y="143" width="151" height="34" rx="7" />
            <rect x="176" y="190" width="151" height="32" rx="7" />
          </g>
        </g>
        <g textAnchor="middle" fontSize="12" fill="currentColor">
          <text x="168" y="23">
            Tiền và số người
          </text>
          <text x="168" y="91">
            Số người &gt; 0?
          </text>
          <text x="38" y="118">
            Không
          </text>
          <text x="270" y="118">
            Có
          </text>
          <text x="66" y="164">
            Báo lỗi và dừng
          </text>
          <text x="252" y="164">
            Chia phần cơ bản
          </text>
          <text x="252" y="210">
            Phát dư và kết thúc
          </text>
        </g>
      </svg>
      {n === 0 ? (
        <p className="bad" role="status">
          Không → Báo lỗi rồi dừng trước phép chia.
        </p>
      ) : (
        <>
          <small>
            Có → Mỗi người nhận {base} đồng trước. Còn {remain} đồng để phát lần
            lượt.
          </small>
          <div className="shares">
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className={i < step ? "active" : ""}>
                <small>Bạn {i + 1}</small>
                <strong key={String(i < step)}>
                  {base + Number(i < step)}
                </strong>
              </div>
            ))}
          </div>
          <p aria-live="polite">
            Đã chia {base * n + step} + còn {remain - step} = {total} đồng.{" "}
            {step === remain
              ? "Đã phát hết."
              : "Tiếp theo là bạn " + (step + 1) + "."}
          </p>
          <div className="bar">
            <button disabled={!step} onClick={() => set(step - 1)}>
              <ArrowLeft />
              Lùi
            </button>
            <button
              className="primary"
              disabled={step >= remain}
              onClick={() => set(step + 1)}
            >
              Phát 1 đồng <ArrowRight />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

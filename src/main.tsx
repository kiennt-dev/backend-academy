import { useMotion, usePresence, useTabs } from "./motion";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Menu,
  Search as Glass,
  Settings,
  Upload,
  ChevronDown,
  Terminal,
  FolderOpen,
  ChevronRight,
} from "lucide-react";
import {
  useDB,
  load,
  go,
  useNotice,
  useConflict,
  ensureSaved,
  mark,
  num,
  write,
  update,
} from "./store";
import { Reader, Exercises } from "./learning";
import { Playground } from "./editor";
import { Exams, Review } from "./exam";
import { Dashboard, Roadmap, Notebook, Search, Projects } from "./tools";
import { Studio } from "./studio";
import { backup } from "./backup";
import { Manage } from "./manage";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "./style.css";
const links = [
  ["hoc", "Học tập"],
  ["tap", "Bài tập"],
  ["thi", "Kiểm tra"],
  ["du-an", "Dự án"],
  ["code", "Playground"],
  ["on", "Ôn tập"],
  ["tong-quan", "Tổng quan"],
  ["mo-phong", "Mô phỏng"],
  ["lo-trinh", "Lộ trình"],
  ["so", "Sổ tay"],
  ["tu-dien", "Tra cứu"],
  ["quan-ly", "Quản lý & backup"],
  ["cai-dat", "Cài đặt"],
];
function Preferences() {
  const d = useDB().data;
  return (
    <main>
      <div className="eyebrow">Backend Academy / v1.1.1</div>
      <h1>Cài đặt</h1>
      <h3>Trình bày</h3>
      <div className="bar">
        <select
          value={d.text.theme || "dark"}
          onChange={(e) => write("theme", e.target.value)}
        >
          <option value="dark">Tối</option>
          <option value="light">Sáng</option>
          <option value="auto">Theo hệ thống</option>
        </select>
        <select
          value={d.text.face || "Inter Variable"}
          onChange={(e) => write("face", e.target.value)}
        >
          {["Inter Variable", "Arial", "Georgia", "system-ui"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <label>
          Màu nhấn{" "}
          <input
            type="color"
            value={d.text.accent || "#f0bc64"}
            onChange={(e) => write("accent", e.target.value)}
          />
        </label>
        <button onClick={() => write("accent", "")}>Màu chuẩn</button>
      </div>
      {[
        ["font", "Cỡ chữ", 14, 24, 17],
        ["leading", "Giãn dòng (%)", 130, 220, 175],
        ["goal1", "Phút / ngày", 5, 720, 180],
        ["goal7", "Phút / tuần", 30, 5040, 1260],
        ["goal30", "Phút / 30 ngày", 120, 21600, 5400],
      ].map(([k, label, min, max, val]) => (
        <label className="row" key={k}>
          {label} · {d.numbers[k] || val}
          <input
            type="range"
            min={min}
            max={max}
            value={d.numbers[k] || val}
            onChange={(e) => num(String(k), +e.target.value)}
          />
        </label>
      ))}
      {[
        ["blind", "Tự giải · ẩn gợi ý và lời giải"],
        ["reduced", "Giảm chuyển động"],
        ["focus", "Tập trung khi đọc bài"],
      ].map(([k, label]) => (
        <label key={k} className="choice">
          <input
            type="checkbox"
            checked={!!d.marks[k]}
            onChange={() => mark(k)}
          />
          {label}
        </label>
      ))}
      <h3>Truy cập ngoại tuyến</h3>
      <p>
        {navigator.serviceWorker?.controller
          ? "Web đã được lưu để dùng offline."
          : "Đợi trình duyệt lưu xong các tệp lần đầu rồi tải lại để kiểm tra."}{" "}
        Có thể cài đặt từ menu trình duyệt nếu thiết bị hỗ trợ.
      </p>
      <a href="#quan-ly">Sao lưu và chuyển thiết bị →</a>
    </main>
  );
}
function Welcome() {
  return (
    <main className="welcome">
      <div className="eyebrow">Thư viện / 0 bài học</div>
      <h1>Bắt đầu học Python</h1>
      <p>
        Nạp gói bài học để mở lý thuyết, ví dụ có thể chạy và bài tập tự chấm.
        Nếu đã học trên thiết bị khác, hãy dùng bản sao lưu của bạn.
      </p>
      <div className="bar">
        <a className="btn primary" href="#quan-ly">
          <Upload />
          Nạp bài hoặc khôi phục
        </a>
        <a href="#code" className="btn">
          <Terminal />
          Viết Python
        </a>
      </div>
      <div className="emptyNav">
        {[
          [
            "lo-trinh",
            "Lộ trình Backend",
            "Xem các mốc từ Python đến triển khai API",
          ],
          ["so", "Sổ tay", "Viết nhật ký và lên kế hoạch tuần"],
          ["tu-dien", "Tra cứu", "Tìm cú pháp và lệnh thường dùng"],
        ].map(([to, title, desc]) => (
          <a className="listitem" key={to} href={"#" + to}>
            <b>{title}</b>
            <small>{desc}</small>
            <ChevronRight className="right" />
          </a>
        ))}
      </div>
      <small>
        Không cần tài khoản. Dữ liệu lưu riêng trên trình duyệt này.
      </small>
    </main>
  );
}
function App() {
  const s = useDB(),
    d = s.data,
    notice = useNotice(),
    all = s.lessons.filter((l) => !l.draft),
    l = all.find((a) => a.id === d.current) ?? all[0];
  let [{ hash, direction }, set] = useState({
      hash: location.hash,
      direction: "initial",
    }),
    [menu, toggle] = useState(false),
    [waiting, upgrade] = useState<ServiceWorker>(),
    [auto, theme] = useState(
      matchMedia("(prefers-color-scheme: light)").matches,
    );
  const conflict = useConflict(),
    motion = useMotion(!!d.marks.reduced);
  const [r, id] = (hash.slice(1) || "hoc").split("/");
  const header = useTabs(r, motion);
  const showMenu = usePresence(menu, motion);
  const message = usePresence(notice, motion);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const drawer = useRef<HTMLDivElement>(null);
  function show(triggerButton: HTMLButtonElement) {
    trigger.current = triggerButton;
    toggle(!menu);
  }
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = motion ? "on" : "off";
    document.title =
      (links.find(([k]) => k === r)?.[1] ?? "Học tập") + " · Backend Academy";
  }, [motion, r]);
  useLayoutEffect(() => {
    if (menu && trigger.current?.matches(":focus-visible")) {
      const first = drawer.current?.querySelector<HTMLElement>(".current, a");
      first?.focus({ preventScroll: true });
    }
  }, [menu]);
  useEffect(() => {
    let nav = () => {
        const next = location.hash;
        set(({ hash }) => {
          const order = (value: string) => {
            const [page, sub] = (value.slice(1) || "hoc").split("/");
            return 2 * links.findIndex(([k]) => k === page) + (sub ? 1 : 0);
          };
          return {
            hash: next,
            direction: order(next) < order(hash) ? "back" : "forward",
          };
        });
        toggle(false);
        window.scrollTo(0, 0);
      },
      key = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "k") {
          e.preventDefault();
          go("tu-dien");
        }
        if (e.key === "Escape") {
          if (trigger.current?.getAttribute("aria-expanded") === "true") {
            toggle(false);
            trigger.current.focus({ preventScroll: true });
          } else if (document.querySelector(".reading.focus"))
            mark("focus", false);
        }
      };
    let media = matchMedia("(prefers-color-scheme: light)");
    media.onchange = (e) => theme(e.matches);
    window.addEventListener("hashchange", nav);
    window.addEventListener("keydown", key);
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => {
          if (reg.waiting) upgrade(reg.waiting);
          reg.onupdatefound = () => {
            const sw = reg.installing;
            if (sw)
              sw.onstatechange = () => {
                if (
                  sw.state === "installed" &&
                  navigator.serviceWorker.controller
                )
                  upgrade(sw);
              };
          };
        })
        .catch(() => console.warn("Offline unavailable"));
    return () => {
      window.removeEventListener("hashchange", nav);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = (
      d.text.theme === "auto" ? auto : d.text.theme === "light"
    )
      ? "light"
      : "dark";
    document.documentElement.style.setProperty(
      "--accent",
      /^#[a-fA-F0-9]{6}$/.test(d.text.accent) ? d.text.accent : "",
    );
    document.documentElement.style.setProperty(
      "--face",
      ["Arial", "Georgia", "system-ui"].includes(d.text.face)
        ? d.text.face
        : "Inter Variable",
    );
  }, [auto, d.text.theme, d.text.accent, d.text.face]);
  const pages: Record<string, React.ReactNode> = {
    "mo-phong": <Studio />,
    "quan-ly": <Manage />,
    "lo-trinh": <Roadmap all={all} />,
    "tu-dien": <Search all={all} />,
    so: <Notebook all={all} l={l} />,
    code: <Playground />,
    on: <Review all={all} />,
    "du-an": <Projects all={all} />,
    "cai-dat": <Preferences />,
  };
  if (l)
    Object.assign(pages, {
      hoc: <Reader l={l} key={l.id + l.version} all={all} />,
      tap: <Exercises l={l} all={all} id={id} />,
      thi: <Exams l={l} all={all} />,
      "tong-quan": <Dashboard l={l} all={all} />,
    });
  const nav = ([to, title]: string[]) => (
    <a
      aria-current={r === to ? "page" : undefined}
      className={r === to ? "current" : ""}
      key={to}
      href={"#" + to}
      onClick={() => toggle(false)}
    >
      {title}
    </a>
  );
  return (
    <>
      <header ref={header}>
        <button
          className="mobile ghost"
          aria-label="Menu"
          aria-expanded={menu}
          aria-controls="links"
          onClick={(e) => show(e.currentTarget)}
        >
          <Menu />
        </button>
        <a className="logo" href="#tong-quan">
          Backend Academy
        </a>
        <nav aria-label="Điều hướng chính">{links.slice(0, 6).map(nav)}</nav>
        <button
          aria-expanded={menu}
          className={
            "ghost more " +
            (links.slice(6).some(([k]) => k === r) ? "active" : "")
          }
          aria-controls="links"
          onClick={(e) => show(e.currentTarget)}
        >
          <span>Thêm</span> <ChevronDown />
        </button>
        <button
          className="search right"
          title="Tìm kiếm"
          onClick={() => go("tu-dien")}
        >
          <Glass />
          <span>Tìm kiếm</span>
        </button>
        <a className="ghost btn" title="Quản lý nội dung" href="#quan-ly">
          <FolderOpen />
        </a>
        <a className="ghost btn" title="Cài đặt" href="#cai-dat">
          <Settings />
        </a>
        <span className="indicator" aria-hidden="true" />
      </header>
      {showMenu && (
        <div className={menu ? "popover" : "popover closing"} inert={!menu}>
          <div
            aria-hidden="true"
            className="shade"
            onClick={() => toggle(false)}
          />
          <div
            className="menu"
            id="links"
            ref={drawer}
            role="navigation"
            aria-label="Tất cả mục"
            onBlur={(e) => {
              if (
                e.relatedTarget &&
                !e.currentTarget.contains(e.relatedTarget as Node) &&
                !header.current?.contains(e.relatedTarget as Node)
              )
                toggle(false);
            }}
          >
            {links.map(nav)}
            {all.length > 0 && (
              <>
                <hr />
                <small>Bài đã nạp</small>
                {all.map((x) => (
                  <a
                    href="#hoc"
                    key={x.id}
                    onClick={() => {
                      update((p) => {
                        p.current = x.id;
                      });
                      toggle(false);
                    }}
                  >
                    {x.id} · {x.title}
                  </a>
                ))}
              </>
            )}
          </div>
        </div>
      )}
      <div className="warning">Lỗi lưu cục bộ. Xuất Full Backup ngay.</div>
      {conflict && (
        <div role="alert" className="conflict">
          <strong>Tab khác đã lưu thay đổi.</strong> Tab này đã dừng ghi để
          tránh mất dữ liệu. Nếu có thay đổi riêng, tải bản sao trước khi tải
          lại.
          <button
            onClick={() =>
              backup({ lessons: s.lessons, data: d }, "", "Tab").catch((e) =>
                alert(String(e)),
              )
            }
          >
            Lưu bản sao ZIP không mật khẩu
          </button>
          <button className="primary" onClick={() => location.reload()}>
            Tải lại dữ liệu
          </button>
        </div>
      )}
      {waiting && !conflict && (
        <button
          onClick={async () => {
            try {
              await ensureSaved();
            } catch {
              return;
            }
            navigator.serviceWorker.oncontrollerchange = () =>
              location.reload();
            waiting.postMessage("upgrade");
          }}
        >
          Có bản mới · Cập nhật
        </button>
      )}
      {d.exam && r !== "thi" && l && !conflict && (
        <Exams l={l} all={all} background />
      )}
      {d.exam && r !== "thi" && (
        <a className="btn" href="#thi">
          Đang làm bài · Quay lại phòng thi
        </a>
      )}
      <div
        className="page"
        data-direction={direction}
        key={hash}
        inert={conflict}
      >
        {pages[r] ?? <Welcome />}
      </div>
      {message && (
        <div
          key={String(message)}
          className={notice ? "toast" : "toast closing"}
          role="status"
        >
          {message}
        </div>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
load()
  .then(() => root.render(<App />))
  .catch(() =>
    root.render(
      <main>
        <h1>Chưa mở được dữ liệu</h1>Hãy kiểm tra quyền lưu trữ của trình duyệt.
        Không xóa dữ liệu trước khi sao lưu.
      </main>,
    ),
  );

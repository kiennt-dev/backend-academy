import { useState, useEffect } from "react";
import { norm, Lesson } from "./model";
import { copy, openLesson, go, update } from "./store";
const guide: Record<string, string[][]> = {
  "Cú pháp": [
    [
      "Biến · variable",
      "Gán tên cho giá trị bằng dấu =. So sánh bằng dùng ==.",
      "gia = 18000\nprint(gia == 18000)",
    ],
    [
      "Điều kiện · if / elif / else",
      "Chạy nhánh đầu tiên có điều kiện đúng.",
      "tong = 60000\nif tong >= 50000:\n    print('Miễn phí giao hàng')\nelse:\n    print('Phí 5000')",
    ],
    [
      "for · range",
      "Lặp qua từng phần tử. Mốc cuối range không được lấy.",
      "for i in range(1, 4):\n    print(i)",
    ],
    [
      "while · break · continue",
      "Lặp khi điều kiện còn đúng. break thoát vòng lặp, continue bỏ qua phần còn lại của lượt hiện tại.",
      "n = 3\nwhile n > 0:\n    print(n)\n    n -= 1",
    ],
    [
      "Hàm · def / return",
      "Gọi hàm bằng cặp ngoặc. return kết thúc lần gọi và gửi kết quả cho nơi gọi.",
      "def thanh_tien(gia, sl):\n    return gia * sl\n\nprint(thanh_tien(18000, 2))",
    ],
    [
      "Chuỗi · f-string",
      "Đặt biểu thức trong dấu ngoặc nhọn để ghép giá trị vào chuỗi.",
      'so_ly = 2\nprint(f"Số ly: {so_ly}")',
    ],
    [
      "Cắt dãy · slicing",
      "Dùng [đầu:cuối:bước]. Mốc cuối không được lấy.",
      'print("Python"[1:4])\nprint("Python"[::-1])',
    ],
    [
      "List comprehension",
      "Tạo danh sách mới từ biểu thức cho từng phần tử.",
      "print([n * 2 for n in range(5) if n % 2 == 0])",
    ],
    [
      "try / except / finally",
      "Bắt loại lỗi cụ thể. finally chạy khi rời khối.",
      "try:\n    print(int('hai'))\nexcept ValueError:\n    print('Cần nhập số nguyên')",
    ],
    [
      "class · lớp",
      "Khai báo kiểu đối tượng, gán thuộc tính cho từng đối tượng qua self.",
      "class Mon:\n    def __init__(self, ten):\n        self.ten = ten\n\nprint(Mon('Trà').ten)",
    ],
    [
      "with · quản lý tài nguyên",
      "Tự đóng tệp sau khi rời khối.",
      'with open("test.txt", "w", encoding="utf-8") as f:\n    f.write("Xin chào")',
    ],
  ],
  "Anh – Việt": [
    ["argument · đối số", "Giá trị truyền vào khi gọi hàm."],
    ["parameter · tham số", "Tên đại diện cho dữ liệu trong định nghĩa hàm."],
    ["assignment · phép gán", "Gắn tên với một đối tượng."],
    ["expression · biểu thức", "Đoạn mã được tính ra một giá trị."],
    [
      "mutable · có thể thay đổi",
      "Đối tượng có thể được sửa tại chỗ, ví dụ list.",
    ],
    ["scope · phạm vi", "Nơi tên biến được tìm thấy."],
    ["exception · ngoại lệ", "Tín hiệu xảy ra sự cố trong lúc chạy."],
    ["traceback · vết lỗi", "Các lời gọi dẫn đến lỗi. Đọc dòng cuối trước."],
    [
      "iterator · bộ lặp",
      "Đối tượng cung cấp lần lượt từng giá trị qua next().",
    ],
    ["dictionary · từ điển", "Tập các cặp khóa và giá trị."],
    [
      "unit test · kiểm thử đơn vị",
      "Kiểm tra một đơn vị mã với kết quả mong đợi.",
    ],
    [
      "request / response",
      "Yêu cầu gửi đến máy chủ và phản hồi máy chủ trả về.",
    ],
  ],
  "Lỗi Python": [
    [
      "SyntaxError",
      "Kiểm tra dấu hai chấm, dấu nháy và ngoặc ở dòng báo lỗi cùng dòng trước đó.",
    ],
    ["IndentationError", "Thụt lề nhất quán trong cùng khối. Dùng 4 dấu cách."],
    [
      "IndexError",
      "Chỉ số vượt phạm vi. Kiểm tra len và trường hợp danh sách rỗng.",
    ],
    ["KeyError", "Khóa chưa có trong dict. Kiểm tra bằng in hoặc dùng .get()."],
    [
      "AttributeError",
      "Đối tượng không hỗ trợ thuộc tính hoặc phương thức. Kiểm tra type(x).",
    ],
    ["ZeroDivisionError", "Kiểm tra mẫu khác 0 trước khi chia."],
    [
      "UnboundLocalError",
      "Đảm bảo biến cục bộ có giá trị ở mọi nhánh trước khi đọc.",
    ],
    ["ModuleNotFoundError", "Kiểm tra tên import và môi trường ảo đang dùng."],
    [
      "FileNotFoundError",
      "Kiểm tra thư mục làm việc bằng Path.cwd() và đường dẫn tệp.",
    ],
    [
      "RecursionError",
      "Kiểm tra điều kiện dừng và dữ liệu chuyển sang bước đệ quy tiếp theo.",
    ],
    ["EOFError", "Bổ sung đủ dòng cho các lần gọi input()."],
  ],
  "Thư viện chuẩn": [
    [
      "json.loads / json.dumps",
      "Đổi giữa chuỗi JSON và dữ liệu Python.",
      'import json\nprint(json.dumps({"sl": 2}))',
    ],
    [
      "csv.reader",
      "Đọc từng hàng của dữ liệu CSV.",
      'import csv\nprint(list(csv.reader(["ten,gia", "tra,18000"])))',
    ],
    [
      "datetime.date",
      "Lấy ngày và định dạng ngày.",
      "from datetime import date\nprint(date.today().isoformat())",
    ],
    [
      "collections.Counter",
      "Đếm số lần xuất hiện.",
      'from collections import Counter\nprint(Counter(["trà", "sữa", "trà"]))',
    ],
    [
      "re.findall",
      "Tìm các phần khớp biểu thức chính quy.",
      'import re\nprint(re.findall(r"[0-9]+", "Đơn 125"))',
    ],
    [
      "math.isclose",
      "So sánh gần đúng số thực.",
      "import math\nprint(math.isclose(0.1 + 0.2, 0.3))",
    ],
    [
      "statistics.mean",
      "Tính trung bình cộng.",
      "from statistics import mean\nprint(mean([3, 4, 5]))",
    ],
    [
      "itertools.chain",
      "Duyệt liên tiếp nhiều nguồn.",
      "from itertools import chain\nprint(list(chain([1, 2], [3])))",
    ],
    [
      "decimal.Decimal",
      "Biểu diễn số thập phân từ chuỗi.",
      'from decimal import Decimal\nprint(Decimal("0.1") + Decimal("0.2"))',
    ],
  ],
  "WSL · Git · VS Code": [
    ["cd ~/projects/python-basics/", "Vào thư mục học Python trên Ubuntu."],
    ["python3 main.py", "Chạy tệp Python trong terminal."],
    ["python3 -m venv .venv", "Tạo môi trường ảo trong dự án."],
    ["source .venv/bin/activate", "Kích hoạt môi trường ảo trong Bash."],
    ["python -m pytest -q", "Chạy bộ test nếu đã cài pytest."],
    ["code .", "Mở thư mục hiện tại trong VS Code từ WSL."],
    ["git diff", "Xem thay đổi chưa đưa vào staging."],
    ["git add main.py", "Đưa thay đổi của tệp vào staging."],
    ['git commit -m "Add exercise"', "Ghi một phiên bản vào kho cục bộ."],
    ["git log --oneline", "Xem lịch sử commit gọn."],
    ["Ctrl + Shift + P", "Mở bảng lệnh VS Code."],
    ["F5 / F9 / F10 / F11", "Chạy gỡ lỗi / điểm dừng / qua dòng / vào hàm."],
  ],
};
function Catalogue({ q }: { q: string }) {
  const [items, set] = useState<string[][]>(),
    [error, fail] = useState(false);
  useEffect(() => {
    const w = new Worker("./runner.js");
    w.onerror = () => fail(true);
    w.onmessage = ({ data }) => {
      if (data.ready) return;
      if (data.catalogue) set(data.catalogue);
      else fail(true);
      w.terminate();
    };
    w.postMessage({ catalogue: true });
    return () => w.terminate();
  }, []);
  if (error) return <p>Chưa tải được Python. Kiểm tra kết nối lần đầu.</p>;
  if (!items) return <p>Đang đọc tài liệu từ Python…</p>;
  const list = items.filter(([name]) => norm(name).includes(norm(q)));
  return (
    <>
      <small>{list.length} mục · Tài liệu tiếng Anh từ Python trên máy</small>
      {list.map(([name, doc]) => (
        <details key={name}>
          <summary>
            <code>{name}</code>
          </summary>
          <pre>{doc}</pre>
        </details>
      ))}
    </>
  );
}
export function Reference({
  all,
  q,
  basics,
}: {
  all: Lesson[];
  q: string;
  basics: string[][];
}) {
  const [category, select] = useState("Tất cả"),
    [chapter, choose] = useState("");
  const groups: Record<string, string[][]> = {
    "Thường dùng": basics,
    ...guide,
    "Thuật ngữ trong bài": all.flatMap((l) =>
      l.terms.map((t) => [t.front, t.back]),
    ),
  };
  const key = (a: Lesson) => a.course + " / " + a.chapter;
  return (
    <>
      <div className="bar">
        <select
          aria-label="Nhóm tra cứu"
          value={category}
          onChange={(e) => select(e.target.value)}
        >
          {["Tất cả", ...Object.keys(groups), "Hàm & phương thức Python"].map(
            (k) => (
              <option key={k}>{k}</option>
            ),
          )}
        </select>
        {all.length > 0 && (
          <select
            aria-label="Tóm tắt chương"
            value={chapter}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Tóm tắt chương</option>
            {[...new Set(all.map(key))].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
      </div>
      {chapter && (
        <section className="panel">
          <h3>{chapter}</h3>
          {all
            .filter((a) => key(a) === chapter)
            .map((a) => (
              <div key={a.id}>
                <button className="listitem" onClick={() => openLesson(a.id)}>
                  {a.title} →
                </button>
                <ul>
                  {a.goals.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
                {a.terms.map((c) => (
                  <p key={c.front}>
                    <b>{c.front}</b> · {c.back}
                  </p>
                ))}
              </div>
            ))}
        </section>
      )}
      {category === "Hàm & phương thức Python" ? (
        <Catalogue q={q} />
      ) : (
        Object.entries(groups)
          .filter(([name]) => category === "Tất cả" || name === category)
          .map(([name, entries]) => {
            const list = entries.filter((row) =>
              norm(row.join(" ")).includes(norm(q)),
            );
            if (!list.length) return null;
            return (
              <div key={name}>
                <h3>{name}</h3>
                {list.map(([name, desc, code], i) => (
                  <div key={i} className="row">
                    <code>{name}</code>
                    <span>{desc}</span>
                    {code && (
                      <details style={{ width: "100%" }}>
                        <summary>Ví dụ Python</summary>
                        <pre>{code}</pre>
                        <button onClick={() => copy(code)}>Chép mã</button>{" "}
                        <button
                          onClick={() => {
                            update((d) => {
                              let n = 1;
                              while ("vidu_" + n + ".py" in d.files) n++;
                              d.active = "vidu_" + n + ".py";
                              d.files[d.active] = code;
                            });
                            go("code");
                          }}
                        >
                          Thử trong Playground →
                        </button>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            );
          })
      )}
      <button onClick={() => select("Hàm & phương thức Python")}>
        Mở danh mục hàm và phương thức
      </button>
    </>
  );
}

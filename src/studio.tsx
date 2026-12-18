import { useState, useEffect } from "react";
import { go, update, useDB, toast } from "./store";
import { Lab } from "./editor";
const templates: Record<string, string> = {
  "Nhánh và vòng lặp": `tong = 0
for n in [1, 2, 3, 4]:
    if n % 2 == 0:
        tong += n
print(tong)`,
  "List, tuple, dict, set": `data = [2, 5, 2]
pair = (data[0], data[1])
unique = set(data)
counts = {}
for x in data:
    counts[x] = counts.get(x, 0) + 1
print(counts)`,
  "Tham chiếu": `goc = [7, 9]
chung = goc
rieng = goc.copy()
chung.append(11)
print(goc, chung, rieng)`,
  "Đệ quy": `def tich(n):
    if n <= 1:
        return 1
    return n * tich(n - 1)

print(tich(4))`,
  "Sắp xếp nổi bọt": `a = [7, 4, 6, 1]
for end in range(len(a)-1, 0, -1):
    for i in range(end):
        if a[i] > a[i+1]:
            a[i], a[i+1] = a[i+1], a[i]
print(a)`,
  "Tìm kiếm nhị phân": `a = [2, 4, 6, 8, 10, 12]
target = 10
left, right = 0, len(a) - 1
while left <= right:
    mid = (left + right) // 2
    if a[mid] == target:
        print(mid)
        break
    if a[mid] < target:
        left = mid + 1
    else:
        right = mid - 1`,
  "Lớp và đối tượng": `class Vi:
    def __init__(self, tien):
        self.tien = tien
    def chi(self, so_tien):
        self.tien -= so_tien

vi = Vi(50000)
vi.chi(20000)
print(vi.tien)`,
  "Event loop": `import asyncio

async def viec(ten):
    print("Bắt đầu", ten)
    await asyncio.sleep(0)
    print("Xong", ten)

async def main():
    await asyncio.gather(viec("A"), viec("B"))`,
};
const loop = [
  ["main", "A, B", "—", "Tạo hai tác vụ."],
  ["A", "B", "—", "A chạy đến await."],
  ["B", "A", "Bắt đầu A", "A nhường lượt. B bắt đầu chạy."],
  ["A", "B", "Bắt đầu A\nBắt đầu B", "B nhường lượt. A tiếp tục."],
  ["B", "—", "Bắt đầu A\nBắt đầu B\nXong A", "A kết thúc. B tiếp tục."],
  [
    "main",
    "—",
    "Bắt đầu A\nBắt đầu B\nXong A\nXong B",
    "Cả hai xong, gather trả kết quả.",
  ],
];
export function Studio() {
  const [key, select] = useState(Object.keys(templates)[0]),
    [i, seek] = useState(0),
    [speed, rate] = useState(0);
  useEffect(() => {
    if (!speed || i === 5) return;
    let t = setTimeout(() => seek(i + 1), speed);
    return () => clearTimeout(t);
  }, [i, speed]);
  return (
    <main>
      <div className="eyebrow">Python / Phòng mô phỏng</div>
      <h1>Theo dõi thực thi</h1>
      <select
        value={key}
        onChange={(e) => {
          select(e.target.value);
          seek(0);
          rate(0);
        }}
      >
        {Object.keys(templates).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      {key !== "Event loop" ? (
        <>
          <p>
            Chọn <b>Từng bước</b> để xem biến, kiểu, ngăn xếp và dòng sắp chạy.
            So sánh ID để tìm các biến cùng trỏ tới một đối tượng trong một lần
            chạy.
          </p>
          <Lab
            key={key}
            id={"trace-" + Object.keys(templates).indexOf(key)}
            starter={templates[key]}
          />
        </>
      ) : (
        <>
          <p>
            Minh họa một lịch chạy khi gọi <code>main()</code> trong vòng lặp sự
            kiện. Mỗi lần chờ cho phép tác vụ khác chạy.
          </p>
          <div className="pair">
            <pre>{templates[key]}</pre>
            <div>
              <h3>Bước {i + 1} / 6</h3>
              <p>
                Đang chạy · <code>{loop[i][0]}</code>
              </p>
              <p>Chờ lượt · {loop[i][1]}</p>
              <blockquote>{loop[i][3]}</blockquote>
              <pre>{loop[i][2]}</pre>
              <div className="bar">
                <button disabled={!i} onClick={() => seek(i - 1)}>
                  Lùi
                </button>
                <button
                  onClick={() => {
                    if (i === 5) seek(0);
                    else seek(i + 1);
                  }}
                >
                  {i === 5 ? "Làm lại" : "Tiếp"}
                </button>
                <select value={speed} onChange={(e) => rate(+e.target.value)}>
                  <option value={0}>Thủ công</option>
                  <option value={1500}>1×</option>
                  <option value={750}>2×</option>
                </select>
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}

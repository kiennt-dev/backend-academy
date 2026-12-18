import { useState } from "react";
import { useDB } from "./store";
const dictionary: Record<string, string> = {
  def: "Từ khóa bắt đầu định nghĩa hàm.",
  print: "Hàm hiển thị dữ liệu ra đầu ra tiêu chuẩn.",
  return: "Kết thúc lời gọi và chuyển giá trị về nơi gọi.",
  input: "Hàm đọc một dòng dữ liệu và trả về chuỗi.",
  int: "Kiểu số nguyên.",
  None: "Giá trị đặc biệt biểu thị không có giá trị cụ thể.",
  TypeError: "Lỗi khi thao tác trên kiểu không phù hợp hoặc truyền sai đối số.",
  SyntaxError: "Cấu trúc mã không đúng cú pháp Python.",
};
export function Term({ value }: { value: string }) {
  const [shown, set] = useState(false);
  const d = useDB(),
    lesson = d.lessons.find((x) => x.id === d.data.current);
  const term = value.split(/[ (]/)[0],
    desc =
      lesson?.terms.find((x) => x.front === term)?.back ?? dictionary[term];
  if (!desc || typeof desc !== "string") return <code>{value}</code>;
  return (
    <span
      className="tip"
      tabIndex={0}
      onMouseEnter={() => set(true)}
      onFocus={() => set(true)}
      onMouseLeave={() => set(false)}
      onBlur={() => set(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") set(false);
      }}
    >
      <code>{value}</code>
      {shown && <small role="tooltip">{desc}</small>}
    </span>
  );
}

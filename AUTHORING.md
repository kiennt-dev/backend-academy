# Biên soạn gói BA1

## Nạp và sửa nội dung

Cách dễ nhất để tạo bản tiếp theo là nạp gói PY-03.02 rồi dùng Quản lý nội dung → Sửa. Chỉnh mã bài, mã ví dụ, mã quiz và bài tập khi tạo một bài khác. Thay nội dung, phiên bản, thời lượng và tiêu chí học. Có thể bắt đầu từ Soạn bài để giữ một bản nháp. Lưu bản nháp thủ công trước khi rời trang. Một bản chính thức cần có bài tập và quiz. Học liệu thêm ngoài vai trò trình diễn trong app đều nằm trong IndexedDB.

Dùng Xuất nội dung rồi chọn bài, chương hoặc khóa học. Nếu chỉ muốn thêm bài tập cho một bài đang có, xuất bài đó, thêm phần tử vào tasks, tăng version, nạp lại cả bài và giữ nguyên các mã cũ. Cách này áp dụng cho flashcard, đề thi, dự án và thuật ngữ. Không xóa trường cũ nếu còn muốn giữ học liệu tương ứng.

## Chuẩn trao đổi

Tệp ZIP có **academy.json** tại thư mục gốc, mã UTF-8. Đối tượng ngoài có mảng lessons chứa một hoặc nhiều bài. Gói thủ công có thể chỉ gồm tệp đó. Gói do ứng dụng xuất còn có manifest.json chứa format BA1, encrypted và sha256 của payload. Nếu sửa JSON thủ công hãy bỏ manifest cũ hoặc tạo lại mã băm trước khi nén. Không ghi thông tin cá nhân vào lessons. Trường data dành cho bản sao tiến độ.

```sh
python3 -m zipfile -c chuong.zip academy.json
python3 scripts/audit.py chuong.zip
```

Lệnh kiểm tra chạy Python trên máy. Chỉ chạy với học liệu do bạn viết hoặc đã đọc và tin cậy. Script kiểm tra học liệu dạng rõ, không phải gói mã hóa. Để kiểm thử trên trình duyệt, chạy npm run build rồi lệnh kiểm thử riêng trong README.md. Ca kiểm tra riêng này đọc ví dụ, bài tập và lời giải của bài đầu tiên. Chạy với từng gói một bài trước khi ghép chương.

## Cấu trúc từng phần tử lessons

Định nghĩa chi tiết bằng Zod tại src/model.ts. Tham khảo academy.json trong gói bài đầu tiên để giữ đúng cấu trúc.

| Trường | Ý nghĩa |
| --- | --- |
| id, title, course, chapter | Mã PY-xx.yy, tên bài, khóa, tên chương |
| version, draft, minutes, priority | Chuỗi phiên bản, cờ nháp, số phút nguyên dương, mức ưu tiên |
| requires, goals | Mảng mã tiên quyết, mảng mục tiêu |
| sections | Mỗi mục gồm title, body Markdown. Có thể kèm example, code Python, stdin, expected, after Markdown, image dạng data URL PNG/JPEG/WebP hoặc video dạng liên kết HTTPS |
| tasks | Mỗi bài có id, title, level 1–5, required, prompt, starter, hints, solution, why, tests. Có thể kèm fn, pure, helper |
| quiz | Mỗi câu có id, ask, options, answers, explain, topic. Để options trống khi điền từ. Nhiều đáp án đúng thì danh sách answers chứa đúng các chuỗi lựa chọn |
| terms, cards | Mảng đối tượng front và back |
| project | Tùy chọn. Có title, brief Markdown, steps, starter, tests và solution dạng chuỗi, trừ steps là mảng các mốc |

Mỗi test chứa args là mảng số, chuỗi, boolean hoặc null, expected là giá trị mong đợi. Có thể chỉ định stdin, stdout. Nếu có fn, chương trình chạy trước rồi hàm được gọi thêm với args. Nếu bỏ fn, expected là chuỗi output bỏ ký tự xuống dòng cuối. pure yêu cầu không in. helper kiểm tra hàm phụ có tên trong mã của hàm chính. Các quy tắc này không chứng minh được thuật toán đúng với mọi đầu vào. Tránh số thực cần sai số, đối tượng phức tạp và test phụ thuộc mạng. Dữ liệu gói chưa giải nén tối đa 64 MB. Không nhúng video nặng vào file.

ID toàn thư viện phải duy nhất, 1–65 ký tự Latin hoặc số, có thể dùng dấu chấm, gạch nối, gạch dưới sau ký tự đầu. Không tái sử dụng mã cũ cho bài khác. Tiến độ bám theo mã. Sau khi thay đổi đáp án làm thay đổi tiêu chí chấm, ứng dụng giữ lịch sử và yêu cầu làm lại phần có tiêu chí mới.

## Checklist 24 tiêu chí trước khi xuất bản

1. Mã và tên bài
2. Mức ưu tiên
3. Kiến thức tiên quyết
4. Mục tiêu đo được
5. Thời lượng đọc, thực hành và làm bài
6. Tình huống Việt Nam
7. Khái niệm
8. Lý do cần dùng
9. Cú pháp
10. Thành phần cú pháp
11. Ví dụ có ID và code
12. Giải thích dòng quan trọng
13. Thứ tự thực thi
14. Mô phỏng, sơ đồ hoặc bảng vết
15. Kết quả dự kiến
16. Liên hệ bài trước
17. Lỗi, nguyên nhân, sửa và phòng tránh
18. Hiểu nhầm phổ biến
19. Ứng dụng thực tế
20. Tóm tắt
21. Thuật ngữ Anh – Việt
22. Tự kiểm tra
23. Bài tập phân cấp, gợi ý, lời giải và test
24. Điều kiện đạt

Kiểm tra cấu trúc tự động chỉ phát hiện lỗi định dạng và thiếu trường bắt buộc. Người soạn cần đọc lại 24 tiêu chí, kiểm tra đường dẫn nguồn, tính chính xác và sự phù hợp trình độ. Không chạy mã bên thứ ba trong trang. Dùng Markdown thay cho JavaScript hoặc MDX có thể thực thi.

## Nạp thêm riêng một ngân hàng câu hỏi

Khi muốn nối thêm các phần tử mà không thay toàn bài, tạo academy.json như dưới, nén vào ZIP rồi chọn Nạp ZIP. Bài gốc phải có sẵn và khớp baseVersion. Dùng số phiên bản mới và ID mới.

```json
{"supplements":[{"id":"TEST-01","baseVersion":"1","version":"2","quiz":[{"id":"QUESTION-02","ask":"Chọn số chẵn","options":["1","2"],"answers":["2"],"explain":"2 chia hết cho 2","topic":"Số nguyên"}]}]}
```

Trong một mục bổ sung, có thể thêm mảng sections, tasks, terms, cards hoặc quiz. Trường project thay dự án của bài đó. Để sửa câu cũ, xuất và sửa cả bài. Script audit.py dùng để kiểm tra gói lessons đầy đủ, vì vậy cần xuất lại bài sau khi nhập bổ sung trước khi chạy script.


## Tùy chọn cho bản 1.0

- Quiz nhận level nguyên từ 1 đến 5 và feedback là đối tượng ánh xạ nội dung lựa chọn sang nhận xét tương ứng. Câu điền từ có một đáp án. Các lựa chọn và đáp án phải duy nhất.
- Bài dự đoán bật predict, khai báo fn và đúng một lời gọi trực tiếp hàm này trong starter. Mỗi ca thay các đối số vị trí bằng args và đối chiếu các dòng in ra với dự đoán. Dùng ví dụ có output khác rỗng. Bản cũ có tiêu đề hoặc đề chứa “dự đoán”, có fn và starter trùng solution sẽ tự bật tính năng này.
- Dự án dùng tests dạng mã Python, import lời giải từ main.py và dùng assert tại cấp mô-đun hoặc hàm test_ không tham số. Tránh gọi lại hàm test_ thủ công. Bộ chấm yêu cầu chạy ít nhất một dòng assert, dừng ở ngoại lệ đầu tiên. Không dùng fixture của pytest.
- Nạp thử gói trên bản sao dữ liệu trước khi thay đổi nhiều bài. Không dùng chu trình trong requires. Khi nạp bản cập nhật, người học giữ ghi chú, mã và lịch sử theo ID. Đổi quiz có thể yêu cầu thi lại cả chương.

## Phiếu thực hành và đề tổng kết từ 1.1.0

Giữ các trường bắt buộc của bài tập. Để tạo phiếu, đặt `starter` là chuỗi rỗng, `tests` là mảng rỗng và thêm `sheet` trong JSON nâng cao. Mỗi phiếu có 1–40 mục. Mỗi mục có `label` và đúng một trường chấm. Dùng `accept` cho các câu trả lời được chấp nhận hoặc `rubric` cho tiêu chí tự đối chiếu. Thêm `explain` nếu cần giải thích sau khi nộp.

```json
{
  "sheet": [
    {"label": "Kết quả của 4 + 5", "accept": ["9"], "exact": true},
    {"label": "Ghi cách kiểm tra", "rubric": "Đã thử lại với hai số khác và ghi rõ kết quả."}
  ]
}
```

Mặc định bộ chấm bỏ khoảng trắng thừa và không phân biệt hoa thường. Dùng `exact` để giữ hoa thường và khoảng trắng bên trong. Cả hai cách đều bỏ khoảng trắng ở đầu và cuối câu trả lời.

- Mỗi chương có tối đa một trường `final`, nên đặt ở bài cuối. Khai báo `minutes` từ 1–180, `sheet` và `code` là một bài tập Python có ID riêng. Mỗi mục và bài code trị giá một điểm. Cần qua toàn bộ ca để lấy điểm code.
- Ca Python có thể dùng `substitute` là cặp số gốc và số thay thế để thử một dữ kiện khác trong mã nguồn. Dùng `comment` khi yêu cầu một dòng chú thích riêng. Thử cả lời giải đúng và cách in cứng kết quả.
- Đặt `demo` bằng `"split"` trong một mục đọc để nhúng mô phỏng chia đều và phát phần dư.
- Kiểm tra bằng phiên bản 1.1.0 trở lên, cả khi nạp mới và ghép với nội dung cũ. Mở đề và kiểm tra thao tác hết giờ, nộp mã, chấm điểm và xuất lại Full Backup.

## Bản 1.1.1

Với bài có fn, expected có thể là đối tượng chứa calls. Mỗi mục có inputs là chuỗi đối số Python phân cách bằng dấu phẩy và output là giá trị Python dạng chữ. Các giá trị được đọc bằng ast.literal_eval. Các lời gọi cùng ca dùng chung hàm để phát hiện trạng thái bị giữ ngoài ý muốn. Trường rules nhận các từ cách nhau bằng dấu cách. Dùng keep để giữ nguyên dữ liệu đầu vào, same hoặc new để kiểm tra danh tính, rows để kiểm tra các hàng độc lập, deep hoặc shallow để kiểm tra quan hệ giữa các hàng của bản sao và dữ liệu gốc. Đặt pure nếu hàm không được in.

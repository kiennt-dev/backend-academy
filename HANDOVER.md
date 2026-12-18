# Backend Academy · bàn giao kỹ thuật

Giao diện tiếng Việt có thuật ngữ tiếng Anh. Chỉ nạp một bài PY-03.02 để nghiệm thu web. Chưa biên soạn thêm chương. Không đưa gói riêng vào repo. Không dùng AI, đăng nhập, Supabase, quảng cáo hoặc tên miền trả phí.

## Bản đồ mã nguồn

| Tệp | Vai trò |
| --- | --- |
| src/main.tsx, style.css | Điều hướng hash, giao diện, tìm kiếm, cài đặt, trạng thái cập nhật |
| src/model.ts | Schema Zod, điều kiện đạt, lịch thẻ và quy tắc tính XP |
| src/store.ts | Kho trạng thái React, IndexedDB, ghi theo đợt, mốc khôi phục |
| src/backup.ts, manage.tsx | Kiểm tra, kết hợp, đóng gói, mã hóa và soạn bài |
| src/learning.tsx, terms.tsx | Mục lục, ví dụ, bài tập, chú thích |
| src/editor.tsx, public/runner.js | CodeMirror, worker Pyodide 0.27.7, input, truy vết, test |
| src/exam.tsx | Quiz, thi lập trình, ôn tập, phỏng vấn tự đánh giá |
| src/tools.tsx, report.tsx | Tổng quan, biểu đồ, lộ trình, ghi chú, mục tiêu, dự án và báo cáo |
| src/studio.tsx | Mẫu code theo dõi, mô phỏng lịch chạy event loop |
| scripts/runtime.mjs, cache.mjs | Đóng gói tài nguyên Python và service worker ngoại tuyến |
| tests/app.spec.ts | Playwright cho bản build thật, không mô phỏng kết quả Python |

## Phạm vi và giới hạn bản 0.9

- Chưa phải bản nghiệm thu đủ mọi mục A–Q. Các luồng sử dụng cốt lõi có thể chạy trong trình duyệt. Nội dung có đúng một bài với 8 ví dụ, 5 bài tập, 18 ca chấm lời giải, 10 câu quiz, 3 thẻ, 5 thuật ngữ và một thực hành mở rộng. Học liệu riêng được phân phối độc lập.
- Tra cứu hiện có bộ mục thường dùng và liên kết tài liệu gốc, chưa bao phủ mọi built-in, phương thức, thư viện, lệnh và phím tắt. Dashboard dùng các chỉ số đã đo và tự đánh giá. XP, huy hiệu và checklist giúp tự theo dõi, không phải chứng chỉ năng lực. Chưa có bảng mục tiêu tuần tự sinh theo mọi lịch rảnh, di chuyển dữ liệu từ các phiên bản tương lai hoặc cơ chế đồng bộ tab.
- Các màn hình thi lấy câu hỏi từ bài đã nạp. Phỏng vấn và phần giải thích tư duy có rubric để tự chấm. Bộ chấm trong máy cho phép đọc đáp án, không dùng cho thi kín. Phải bấm Nộp bài trong khung code trước khi hoàn tất kỳ thi thực hành. Câu bỏ trống không được điểm. Khi chưa mở trang thi, việc chốt bài quá hạn xảy ra lúc quay lại.
- Worker chạy mới mỗi lượt để tách các bài. Giới hạn 8 giây sau khi nạp máy ảo, 250 bước, 50.000 ký tự output. Truy vết ở mức Python, ID hiển thị rút gọn, lịch chạy bất đồng bộ là minh họa. Chưa có trình gỡ lỗi hệ thống, pip đầy đủ, trình định dạng toàn diện như Black, hoặc khả năng tự chấm các dịch vụ FastAPI và cơ sở dữ liệu. Dùng VS Code với các dự án thật.
- Tệp dữ liệu có thể lên tới 64 MB trước nén. Mỗi lần lưu ghi lại trạng thái. Chưa kiểm thử tải ở quy mô 115 bài chứa nhiều ảnh. Nếu dung lượng lớn, tách bảng IndexedDB và lưu từng thay đổi. Hiện hỗ trợ gói học liệu theo đơn vị bài, chương hoặc khóa. Có thể nối thêm học liệu qua gói supplements. Dùng JSON cho các phần nâng cao của trình soạn.
- Chưa kiểm tra đầy đủ trên Windows, Safari, Firefox hoặc điện thoại vật lý. Đã dùng Chromium headless trên Linux. Đã kiểm tra dạng subpath trong môi trường local. Chưa kiểm chứng workflow trên máy chủ GitHub. Không có bất kỳ thông tin đăng nhập nào trong gói.

## Nên kiểm tra trước khi mở rộng

Kiểm thử chuyển phiên bản dữ liệu, thử một bộ dữ liệu giả có 115 bài và nhiều lịch sử làm bài, kiểm tra hai tab, kiểm tra thiết bị thực, bổ sung trình sửa riêng từng câu hỏi dạng biểu mẫu và mở rộng tra cứu. Giữ nguyên quy ước ID. Đừng tự động đăng nội dung cá nhân khi thêm chương. Hướng dẫn có trong AUTHORING.md.

## Kiểm thử tại thời điểm bàn giao

Bản build qua TypeScript, Vite và 12 kịch bản Playwright trên Chromium headless. Đã kiểm tra riêng 8 ví dụ (bao gồm ba lỗi có chủ đích), 18 trường hợp qua 5 lời giải, dự án mẫu bằng CPython, 13 đường dẫn ở 360 và 1280 px, bộ bài giả lập 115 bài dạng chữ và nạp thêm câu hỏi, khôi phục bài thứ hai trên trình duyệt mới, mật khẩu đúng/sai, chạy offline sau khi service worker kiểm soát trang, nhiều tệp, dừng chương trình, truy vết, thi, XP và hoàn tác. Chạy lại các kiểm thử giao diện và thư viện lớn sau khi bỏ phụ thuộc ID bài mẫu khỏi test. Mã chỉ dùng dữ liệu giả nếu không chỉ định PRIVATE_LESSON, khi đó test riêng của học liệu sẽ được bỏ qua.

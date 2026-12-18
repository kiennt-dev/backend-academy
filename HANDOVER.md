# Backend Academy · bàn giao kỹ thuật

Giao diện tiếng Việt có thuật ngữ tiếng Anh. Bài mẫu và các chương là gói BA1 được nạp riêng trong trình duyệt. Không đưa gói riêng vào repo. Không dùng AI, đăng nhập, Supabase, quảng cáo hoặc tên miền trả phí.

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

## Bản 1.1.0

- src/motion.ts giữ vận tốc hai đầu vạch khi chuyển tab liên tiếp, đo lại khi đổi bố cục, tắt chuyển động khi có yêu cầu từ người học hoặc hệ điều hành. Cùng src/main.tsx quản lý hiệu ứng thoát của menu và thông báo.
- src/worksheet.tsx hiển thị phiếu thực hành, phân biệt đáp án tự động và tự đối chiếu. Đổi nội dung sẽ bỏ dấu tự xác nhận. Mục demo trong phần đọc hỗ trợ mô phỏng chia phần dư.
- src/exam.tsx dùng đề tổng kết đi kèm nếu có. Khi hết giờ, điểm Python dựa vào lần chấm xong gần nhất trong thời hạn. Trường hợp không có đề riêng vẫn dùng ngân hàng quiz.
- src/backup.ts ghép bài đánh số vào đúng thứ tự. Các mục mới dùng trường tùy chọn trong BA1. Cập nhật ứng dụng trước khi mở gói có phiếu hoặc đề tổng kết. Chi tiết trong AUTHORING.md.

## Nền tảng từ bản 1.0.0

- src/plan.tsx tạo lịch theo quy tắc. Ưu tiên bài thi dở, thẻ đến hạn, kiến thức yếu, bài tiên quyết và thời lượng còn lại. Chỉ xếp nội dung đã có. Cần nạp đủ chương trước khi xem kết quả là đại diện cho cả chương.
- src/reference.tsx kết hợp tra cứu Việt ngữ với docstring tiếng Anh của Python. src/forms.tsx hỗ trợ câu hỏi, bài tập và ca kiểm thử. Phần nâng cao giữ trình soạn JSON.
- IndexedDB đọc bản 0.9 tại current khi chưa có revision. Sau lần ghi đầu, sử dụng library và progress. Mỗi giao dịch so sánh revision để phát hiện tab cũ. BroadcastChannel thông báo sớm nếu được hỗ trợ. Có 5 mốc khôi phục cục bộ. Bản ZIP BA1 tối đa 64 MB trước nén, nên xuất riêng từng chương nếu cần. ZIP có manifest được kiểm tra SHA-256, gói tự tạo thiếu manifest chỉ được kiểm tra cấu trúc. Trình duyệt không thể xác nhận người dùng đã cất file tải xuống.
- Dấu nhận diện tiêu chí dùng để bỏ kết quả cũ khỏi trạng thái đạt khi thay bài, vẫn giữ lịch sử. Tiến độ 0.9 chưa có dấu này, nên dùng Full Backup tương ứng. Không dùng bộ chấm trên máy cho kỳ thi bảo mật.
- Phòng thi gồm quiz bài học, kiểm tra chương tối đa 20 câu, tổng hợp 25, đầu vào 10, cuối khóa 50 và ôn nhanh 5. Chọn luân phiên chủ đề. Độ khó phụ thuộc dữ liệu do người biên soạn gắn. Các chế độ có thể trùng câu, nhất là khi chỉ có một bài.
- Python chạy bằng Pyodide ở worker. Giới hạn 8 giây sau khởi động, 250 bước ghi lại, 50.000 ký tự output. Điểm dừng dùng khi phát lại. Kiểm tra phong cách bằng AST và quy tắc đơn giản. Không đánh giá được toàn bộ tư duy, không chạy dịch vụ FastAPI hay máy chủ dữ liệu thực. Chỉ chạy mã nguồn và bộ kiểm thử tin cậy.
- tests/app.spec.ts kiểm tra bản build bằng Chromium, dữ liệu cũ, chế độ giảm chuyển động, offline, chấm bài, dự án, 2 tab, khôi phục và thư viện giả 115 bài có ảnh. Test riêng chỉ chạy với biến môi trường và gói nằm ngoài repository. Xem README.md. Cần kiểm tra thêm trên thiết bị thật và các trình duyệt khác.

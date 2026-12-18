# backend-academy

[Mở Backend Academy 1.1.1](https://kiennt-dev.github.io/backend-academy/)

## Cập nhật lên 1.1.0

Xuất Full Backup và kiểm tra tệp trong thư mục tải xuống. Đóng tab cũ, mở lại cùng địa chỉ và chọn **Có bản mới · Cập nhật** nếu hiện. Vào Cài đặt để xem số phiên bản và tùy chọn giảm chuyển động. Web đọc dữ liệu cũ tự động trong cùng hồ sơ trình duyệt. Nếu đã có giáo trình thì không cần nhập lại. Nếu đang ở 0.9, cần làm lại bài dự đoán vì từ bản 1.0 hệ thống chấm cả câu trả lời. Các lần nộp cũ vẫn có trong lịch sử.

- **Chuyển động** giữ nguyên thanh điều hướng tối và vạch vàng. Vạch trượt theo tab, đổi hướng ngay khi bấm nhanh. Để tắt hiệu ứng, bật **Cài đặt → Giảm chuyển động** hoặc tùy chọn tương ứng của hệ điều hành.
- **Nạp chương** sau khi đã thấy v1.1.0 trong Cài đặt. Chọn **Quản lý & backup → Nạp ZIP**, kiểm tra danh sách rồi **Xác nhận nạp**. Giữ chế độ ghép mặc định. Chương mới có thể học cùng bài mẫu đã nạp.
- **Phiếu thực hành** chấm câu có đáp án cố định. Với thao tác trên máy và lập luận mở, hãy thực hiện, nhập kết quả và tự đối chiếu theo từng tiêu chí. Web không kiểm tra được máy thật.
- **Đề tổng kết** có thời gian riêng nếu gói cung cấp. Mỗi ô và bài Python tính một điểm. Bấm **Nộp bài** trong trình soạn mã để chấm Python trước khi **Hoàn tất** bài thi.

## Học và luyện tập

- **Tổng quan** gợi ý việc tiếp theo và lên lịch 7 ngày theo mục tiêu. Điền vào ngày trống giữ lại nhiệm vụ đã nhập.
- **Bài tập** nhận xét từng ca kiểm thử. Nộp ít nhất một lần để so sánh với lời giải khi tắt Tự giải. Với bài dự đoán, giữ nguyên mã và điền từng dòng in ra cho từng ca. **Từng bước** phát lại lần chạy và cho chọn dòng dừng.
- **Kiểm tra** thống kê theo chủ đề và gợi ý bài cần ôn. Đạt chương khi hoàn thành các bài đã nạp trong chương và được ít nhất 80% kiểm tra chương. Thi lập trình tính lần chấm xong gần nhất trước hạn.
- **Dự án** chạy test Python trong trình duyệt. Để nhận XP cần qua bộ test và xác nhận từng mốc.
- **Tra cứu** có tóm tắt chương tự sinh từ mục tiêu, thuật ngữ, ví dụ chạy được và danh mục hàm từ Python cục bộ. **Sổ tay** xuất báo cáo tùy chọn gồm mã nộp gần nhất.


Ứng dụng React + TypeScript + Vite cho một người học. Không cần tài khoản, API, AI hay Supabase. Tiến độ nằm trong IndexedDB. Mã nguồn public và bản build không chứa giáo trình riêng.

## Mở bản đã dựng

1. Giải nén Backend-Academy-Run-1.1.0.zip vào thư mục riêng. Giữ nguyên các tệp ZIP học liệu ở ngoài.
2. Trên Windows, mở Start.cmd. Trình khởi chạy thử Python trên Windows trước, rồi thử python3 trong WSL. Nếu trình duyệt không tự mở, vào http://127.0.0.1:8360/ . Giữ cửa sổ lệnh đến khi học xong. Có thể chạy trực tiếp trong Ubuntu bằng lệnh dưới đây tại thư mục có Start.cmd.

```sh
python3 scripts/start.py
```

3. Vào **Nạp bài hoặc khôi phục → Nạp ZIP**. Chọn gói chương hoặc bài mẫu, để trống mật khẩu, kiểm tra tiêu đề rồi chọn **Xác nhận nạp**. Chỉ cần làm một lần trong cùng trình duyệt, hồ sơ, địa chỉ và đường dẫn.
4. Bấm **Chạy thử** hoặc Ctrl+Enter. Dùng **Từng bước** để xem biến và lời gọi. Với input(), nhập trước từng dòng trong ô Dữ liệu. Xem đáp án sau khi dự đoán. Trong bài mẫu PY-03.02, ví dụ 06–08 cố tình có lỗi.
5. Làm bài tập và bấm **Nộp bài** để chấm. Chọn **Kiểm tra → Quiz bài học**. Để hoàn thành bài, đánh dấu đã đọc ở cuối bài, hoàn thành bài bắt buộc và đạt ít nhất 80% quiz. Kiểm tra chương tính điểm riêng. Các chế độ thi chung dùng dữ liệu hiện có nên chưa thể đánh giá cả khóa chỉ với một bài.
6. Vào biểu tượng thư mục ở góc phải, chọn **Full Backup**. Kiểm tra tệp đã tải, cất ở ổ khác. Có thể nhập mật khẩu trước khi xuất. Muốn khôi phục bản mã hóa, nhập mật khẩu trước khi chọn tệp. Mất mật khẩu thì không thể giải mã.

Trên điện thoại, dùng menu góc trái. Ctrl+K để tìm có hoặc không dấu. Phím Escape thoát chế độ tập trung.

## Lưu và khôi phục

- Cùng một máy nhưng mở địa chỉ khác, chuyển sang GitHub Pages hoặc dùng hồ sơ trình duyệt khác thì cần chuyển bằng Full Backup. Không tự đồng bộ. Đừng dùng cửa sổ riêng tư để lưu lâu dài. Khi tab khác đã lưu, ứng dụng dừng ghi tại tab cũ. Nếu có chỉnh sửa riêng, xuất ZIP của tab cũ trước khi tải lại rồi chọn nội dung cần ghép.
- Mặc định nhập gói sẽ ghép theo ID, cho chọn bản giữ lại khi ghi chú hoặc tệp trùng, giữ điểm cao, gộp lịch sử theo thời gian. Để khôi phục chính xác một bản sao có cả cài đặt và kỳ thi dở, chọn ghi đè khi dùng Full Backup. Kiểm tra bản sao trước khi ghi đè.
- Giữ 5 mốc gần nhất trên máy, gồm mốc thủ công và mốc trước các thao tác nhập, sửa, xóa. Luôn có thêm ZIP ngoài trình duyệt. Nhắc sao lưu hiển thị ở Tổng quan.
- Mật khẩu mã hóa file xuất, không khóa dữ liệu trình duyệt. Bất kỳ ai dùng chung hồ sơ máy cũng có thể mở web. Không đăng file backup, khóa, dữ liệu học hay giáo trình lên GitHub.
- Chỉ chạy Python, mở nội dung và dùng bộ kiểm thử từ nguồn tin cậy. Worker giúp dừng vòng lặp, không phải ranh giới bảo mật. Pyodide có thể gọi API trình duyệt. Không dùng để chấm bài của người lạ hoặc lưu bí mật. Tất cả ứng dụng cùng nguồn web cần đáng tin cậy.
- Bản chạy qua HTTP loopback không cần Internet. Khi dùng GitHub Pages đợi tải xong tài nguyên lần đầu rồi kiểm tra Cài đặt, thử tải lại khi offline. Cập nhật trình duyệt hoặc dọn dữ liệu có thể làm mất bản đã lưu.

## Chạy từ mã nguồn trên WSL2

Cần Node.js 24, npm và Python 3 cho công cụ phụ. Tại thư mục chứa package.json chạy

```sh
npm ci
npm run dev
```

Để kiểm thử bản phát hành

```sh
npm run build
npx playwright install --with-deps chromium
npm test
python3 scripts/start.py
```

Kiểm thử kèm giáo trình riêng (để file bên ngoài repository)

```sh
python3 scripts/audit.py ../PY-03.02.zip
# Nếu có bài dự đoán, cung cấp một đối tượng JSON theo mã bài tập.
# Mỗi giá trị là mảng các chuỗi output tương ứng từng ca.
PRIVATE_PREDICTIONS="$(cat ../predictions.json)" PRIVATE_LESSON=../PY-03.02.zip npm test
```

## GitHub Pages

Chỉ dùng thư mục mã nguồn. Đặt riêng file bài học và mọi bản sao lưu. Không đưa dữ liệu riêng vào public, dist, tests hay src. Nếu đã có repo, chọn một thư mục sạch và kiểm tra git status trước khi đẩy. Ví dụ cho một repo trống đã bật Pages bằng GitHub Actions

```sh
git init -b main
git add .github .gitignore public scripts src tests *.md *.json *.ts index.html Start.cmd
git status --short
git commit -m "Build Backend Academy"
git remote add origin https://github.com/TEN_TAI_KHOAN/backend-academy.git
git push -u origin main
```

Thay TEN_TAI_KHOAN bằng tên GitHub. Chọn **Settings → Pages → Source → GitHub Actions** trong repository. Nếu bật sau khi push thì chạy lại workflow trong Actions. Workflow kiểm thử bằng dữ liệu giả tối thiểu, xuất riêng dist. Thử mở đường dẫn do Actions trả về rồi nạp ZIP riêng trong trình duyệt. Không cần mua tên miền.

Không mở trực tiếp index.html bằng file explorer. Bản nguồn cần build để có Pyodide, phông chữ và service worker.

## Tài liệu kèm theo

- AUTHORING.md hướng dẫn chuẩn gói BA1 và cách tiếp tục biên soạn.
- HANDOVER.md tóm tắt kỹ thuật và phạm vi đã kiểm thử.
- THIRD-PARTY.md ghi nguồn thư viện và giấy phép.

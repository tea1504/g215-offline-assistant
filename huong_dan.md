# Hướng dẫn làm việc với Git

## 1. Luôn pull mã nguồn mới trước khi thao tác

Sau khi xác nhận nhánh, kiểm tra `git status --short --branch`, chuyển sang đúng nhánh và chạy `git pull --ff-only` nếu nhánh đã cấu hình upstream. Với nhánh mới đã được duyệt, pull nhánh gốc trước rồi mới tạo nhánh.

Nếu pull thất bại, nhánh thiếu upstream hoặc có thay đổi cục bộ cản trở việc đồng bộ, báo tình trạng và thống nhất cách xử lý trước khi sửa tệp.

## 2. Hỏi sẽ thao tác trên nhánh nào

Khi yêu cầu chưa nêu nhánh làm việc, hỏi người giao việc và đợi xác nhận trước khi pull, chuyển nhánh hoặc sửa tệp. Nếu nhánh đã được chỉ định rõ, dùng nhánh đó. Khi cần mở pull request (PR), xác nhận cả nhánh chứa thay đổi và nhánh đích nếu yêu cầu còn thiếu thông tin.

## 3. Chỉ tạo nhánh khi được cho phép

Chỉ tạo nhánh nếu người giao việc yêu cầu hoặc đồng ý rõ ràng. Xác nhận tên nhánh mới và nhánh gốc nếu hai thông tin đó chưa rõ.

## 4. Áp dụng Hou–Ren–Sou (報連相)

| Nguyên tắc | Cách áp dụng |
| --- | --- |
| **Hou — 報告 (báo cáo)** | Báo tiến độ, trở ngại và kết quả. Khi hoàn tất, ghi rõ nhánh đã dùng, thay đổi chính, kết quả kiểm tra và liên kết PR nếu có. |
| **Ren — 連絡 (liên lạc)** | Thông báo kịp thời cho người liên quan khi có thay đổi ảnh hưởng đến nhánh làm việc, nội dung bàn giao hoặc lịch review. |
| **Sou — 相談 (trao đổi, xin ý kiến)** | Hỏi trước khi quyết định về nhánh chưa rõ, nhu cầu tạo nhánh mới hoặc cách xử lý khi pull thất bại. Trình bày tình trạng và phương án để người giao việc quyết định. |

## 5. Dùng tiếng Việt trong toàn bộ dự án

Dùng tiếng Việt cho tên tệp, tên thư mục, tên hàm, tên biến, thông điệp ghi thay đổi (commit message), tài liệu, chú thích mã và nội dung hiển thị. Có thể dùng tiếng Việt không dấu cho tên tệp và tên trong mã khi cần tương thích với công cụ.

Khi bắt buộc dùng tiếng Anh hoặc thuật ngữ chuyên ngành, giải thích bằng tiếng Việt ngay cạnh chỗ dùng hoặc ở lần xuất hiện đầu tiên. Giữ nguyên các tên bắt buộc do ngôn ngữ lập trình, thư viện hoặc hệ thống tích hợp quy định và giải thích ý nghĩa của chúng trong chú thích hoặc tài liệu liên quan.

## 6. Viết chú thích cho mã nguồn

Viết chú thích bằng tiếng Việt cho từng hàm và từng khối xử lý để nêu mục đích, điều kiện áp dụng và quy tắc nghiệp vụ liên quan. Đặt chú thích sát phần mã được mô tả và cập nhật chú thích khi cách xử lý thay đổi.

## 7. Viết mã rõ ràng, đầy đủ

Đặt tên hàm và biến theo đúng ý nghĩa. Viết tường minh từng bước xử lý. Tách điều kiện, phép tính hoặc chuỗi thao tác phức tạp thành các bước dễ đọc. Không viết tắt tên hoặc dồn nhiều thao tác vào một dòng chỉ để rút ngắn mã.

## 8. Ghi nguyên văn nội dung tài liệu trong chú thích mã

Chép nguyên văn câu hoặc cụm từ mô tả nghiệp vụ từ tài liệu vào chú thích ngay trước đoạn mã triển khai. Giữ nguyên dấu tiếng Việt và cách viết để có thể sao chép cụm từ từ tài liệu rồi tìm chính xác trong mã. Khi tài liệu đổi câu chữ, cập nhật chú thích tương ứng.

Ví dụ, nếu tài liệu ghi “Bỏ qua dòng trống trước khi đọc dữ liệu”, chú thích trong mã cũng ghi `// Bỏ qua dòng trống trước khi đọc dữ liệu`.

## Tham khảo

- [Git — tài liệu `git pull`](https://git-scm.com/docs/git-pull)
- [Tài liệu tiếng Nhật về Hou–Ren–Sou (PDF)](https://www.moj.go.jp/content/001458002.pdf)

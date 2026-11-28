# Hướng dẫn làm việc trong dự án Trợ lý G215 ngoại tuyến

Tài liệu này quy định quy trình làm việc với Git (hệ thống quản lý phiên bản mã nguồn), nguyên tắc phối hợp Hou–Ren–Sou và quy chuẩn ngôn ngữ, viết mã, chú thích cho kho mã nguồn.

## 1. Hỏi và xác nhận nhánh làm việc trước khi thao tác

Khi yêu cầu chưa nêu rõ nhánh làm việc, hỏi người giao việc và đợi xác nhận trước khi đồng bộ mã, chuyển nhánh hoặc sửa tệp. Nếu nhánh đã được chỉ định rõ, làm việc đúng trên nhánh đó.

Khi cần mở yêu cầu gộp nhánh (`pull request`, viết tắt là `PR`), xác nhận cả nhánh chứa thay đổi và nhánh đích nếu yêu cầu còn thiếu thông tin.

## 2. Chỉ tạo nhánh khi được cho phép

Chỉ tạo nhánh mới khi người giao việc yêu cầu hoặc đồng ý rõ ràng. Xác nhận tên nhánh mới và nhánh gốc nếu hai thông tin này chưa rõ.

## 3. Luôn kéo mã nguồn mới (`pull`) trước khi thao tác

Sau khi đã xác nhận nhánh làm việc:

1. Chạy `git status --short --branch` (kiểm tra nhanh nhánh hiện tại và trạng thái thay đổi cục bộ).
2. Chuyển sang đúng nhánh đã thống nhất.
3. Chạy `git pull --ff-only` (kéo mã nguồn mới từ kho từ xa và chỉ gộp tịnh tiến, không tự tạo bản ghi gộp) nếu nhánh đã gắn nhánh theo dõi từ xa (`upstream`).

Với nhánh mới đã được duyệt, kéo mã mới cho nhánh gốc trước rồi mới tạo nhánh từ nhánh gốc đó.

Nếu quá trình kéo mã thất bại, nhánh thiếu nhánh theo dõi từ xa (`upstream`), hoặc có thay đổi cục bộ cản trở việc chuyển nhánh hay đồng bộ, báo lại tình trạng và thống nhất cách xử lý trước khi sửa tệp.

## 4. Áp dụng Hou–Ren–Sou (報連相)

| Nguyên tắc | Cách áp dụng |
| --- | --- |
| **Hou — 報告 (báo cáo)** | Báo tiến độ, trở ngại và kết quả thực hiện. Khi hoàn tất, ghi rõ nhánh đã dùng, các thay đổi chính, kết quả kiểm tra và liên kết PR nếu có. |
| **Ren — 連絡 (liên lạc)** | Thông báo kịp thời cho người liên quan khi có thay đổi ảnh hưởng đến nhánh làm việc, nội dung bàn giao hoặc lịch rà soát (`review`). |
| **Sou — 相談 (trao đổi, xin ý kiến)** | Hỏi trước khi quyết định về nhánh chưa rõ, nhu cầu tạo nhánh mới hoặc cách xử lý khi kéo mã thất bại. Trình bày rõ tình trạng và các phương án để người giao việc chọn. |

## 5. Dùng tiếng Việt trong toàn bộ dự án

Dùng tiếng Việt cho tên tệp, tên thư mục, tên hàm, tên biến, thông điệp ghi thay đổi (`commit message`), tài liệu, chú thích mã và nội dung hiển thị. Có thể dùng tiếng Việt không dấu cho tên tệp, tên thư mục và định danh trong mã để bảo đảm tương thích với công cụ; dùng dấu gạch ngang giữa các từ trong tên tệp và thư mục, ví dụ `bao-cao-buoc-00.md` và `du-lieu-ngoai-tuyen`. Với tên hàm và biến, viết liền và viết hoa chữ cái đầu từ thứ hai trở đi, ví dụ `docDongGoc`.

Khi bắt buộc dùng tiếng Anh hoặc thuật ngữ chuyên ngành, giải thích bằng tiếng Việt ngay cạnh chỗ dùng hoặc ở lần xuất hiện đầu tiên. Giữ nguyên các tên bắt buộc do ngôn ngữ lập trình, thư viện hoặc hệ thống tích hợp quy định và giải thích ý nghĩa của chúng trong chú thích hoặc tài liệu liên quan.

**Phạm vi áp dụng với mã nguồn hiện có.** Quy tắc đặt tên tiếng Việt áp dụng cho tệp, hàm, biến và tài liệu viết mới. Không tự ý đổi tên các tệp, hàm, biến hoặc hợp đồng dữ liệu đã tồn tại trên nhánh chính (`main`) nếu yêu cầu công việc không chỉ định rõ việc đổi tên, để tránh phá vỡ tương thích và gây xung đột.

## 6. Viết chú thích cho mã nguồn

Viết chú thích bằng tiếng Việt cho từng hàm và từng khối xử lý để nêu mục đích, điều kiện áp dụng và quy tắc nghiệp vụ liên quan. Đặt chú thích sát phần mã được mô tả và cập nhật chú thích ngay khi cách xử lý thay đổi.

## 7. Viết mã rõ ràng, đầy đủ

Đặt tên hàm và biến phản ánh đúng ý nghĩa. Viết tường minh từng bước xử lý. Tách các điều kiện, phép tính hoặc chuỗi thao tác phức tạp thành từng bước dễ đọc. Không viết tắt tên tùy tiện hoặc dồn nhiều thao tác vào một dòng chỉ để rút ngắn mã.

## 8. Ghi nguyên văn nội dung tài liệu trong chú thích mã

Chép nguyên văn câu hoặc cụm từ mô tả nghiệp vụ từ tài liệu vào chú thích ngay trước đoạn mã triển khai, kèm tiền tố đánh dấu (ví dụ `[Tài liệu]`) để người sửa sau không vô tình thay đổi câu chữ. Giữ nguyên dấu tiếng Việt và cách viết để có thể sao chép cụm từ từ tài liệu rồi tìm chính xác trong mã. Khi tài liệu đổi câu chữ, cập nhật chú thích tương ứng.

Ví dụ, nếu tài liệu ghi “Bỏ qua dòng trống trước khi đọc dữ liệu”, chú thích trong mã ghi tương ứng theo từng ngôn ngữ.

- JavaScript dùng `// [Tài liệu] Bỏ qua dòng trống trước khi đọc dữ liệu`
- CSS dùng `/* [Tài liệu] Bỏ qua dòng trống trước khi đọc dữ liệu */`
- HTML dùng `<!-- [Tài liệu] Bỏ qua dòng trống trước khi đọc dữ liệu -->`

## Tham khảo

- [Git — tài liệu chính thức về lệnh `git pull`](https://git-scm.com/docs/git-pull)
- [Tài liệu tiếng Nhật về Hou–Ren–Sou — Bộ Tư pháp Nhật Bản (法務省), định dạng tài liệu PDF](https://www.moj.go.jp/content/001458002.pdf)

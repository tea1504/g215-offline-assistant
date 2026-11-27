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

## Tham khảo

- [Git — tài liệu `git pull`](https://git-scm.com/docs/git-pull)
- [Tài liệu tiếng Nhật về Hou–Ren–Sou (PDF)](https://www.moj.go.jp/content/001458002.pdf)

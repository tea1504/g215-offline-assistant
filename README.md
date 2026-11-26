# Trợ lý G215 ngoại tuyến

## Giai đoạn 00 · Kiến trúc và kiểm soát dữ liệu

Xem [báo cáo triển khai bước 00](docs/bao-cao-buoc-00.md) để đối chiếu kết quả kiểm thử và các mục còn chờ xác nhận ở Mốc 0.

Mở `index.html` trực tiếp trong Microsoft Edge bằng Ctrl+O. Trong **Nhập tệp**, chọn `tests/fixtures/demo.txt`. Sau khi nhập xong, chọn **#1 demo.txt**, nhập dòng **4** và bấm **Đọc dòng**. Kết quả là `SET DEMO_COL_A = 2 WHERE DEMO_ID = 9` với hai khoảng trắng ở đầu dòng và vị trí byte `[153, 192)` trong bản LF của tệp mẫu.

| Thao tác | Hành vi |
|---|---|
| Nhập thêm một lượt | Tiến độ chạy theo số byte đã đọc. Có thể tiếp tục tra bộ đang dùng. Bộ mới được kích hoạt và tăng phiên bản sau khi toàn bộ tệp hợp lệ và có chỉ mục dòng. |
| Hủy nhập hoặc nhập lỗi | Bộ đang dùng và số phiên bản hiện tại được giữ lại. |
| Đọc dòng gốc | Chọn tệp theo nhãn định danh trong bộ và nhập số dòng. Kết quả hiển thị nội dung dưới dạng văn bản và ghi vị trí byte để đối chiếu. |
| Hủy tra cứu hoặc đổi bộ dữ liệu | Tác vụ tra đang chạy mất quyền công bố kết quả. Việc đổi bộ cũng xóa kết quả và lựa chọn cũ. |
| Xóa phiên, đóng hoặc tải lại | Các tham chiếu tệp, chỉ mục và kết quả trong trang được giải phóng. Ứng dụng chỉ giữ dữ liệu trong bộ nhớ của phiên. |

## Luồng xử lý và hợp đồng dữ liệu

`index.html` nạp CSS và JavaScript cùng thư mục qua `file://`. Chính sách CSP chặn kết nối từ trang. Gói chạy chỉ đọc tệp được chọn qua File API. Gói dùng JavaScript thuần và tệp tĩnh, với Node.js chỉ dùng để chạy kiểm thử.

`offline-data.js` kiểm tra giới hạn trước khi đọc, kiểm tra UTF-8 và lập chỉ mục vị trí bắt đầu của từng dòng. Mỗi lượt đọc tối đa 64 KiB, nhường luồng giao diện trước lượt tiếp theo và kiểm tra `AbortSignal` trước và sau khi đọc. `app.js` quản lý bộ đang dùng, bộ đang nhập và lượt đọc bằng chứng. Lượt đọc chỉ cập nhật giao diện nếu vẫn là lượt hiện hành của bộ dữ liệu đang dùng.

| Đối tượng | Hợp đồng của giai đoạn 00 |
|---|---|
| Bộ dữ liệu | `datasetVersion` tăng khi nhập thành công trong phiên. `formatVersion` là `synthetic-utf8-lines-v1`. `files`, `lineCount` và `totalBytes` mô tả phạm vi đã lập chỉ mục. |
| Tệp | `fileId` là số thứ tự dạng chuỗi trong bộ, `label` là nhãn như `#1 demo.txt`. Mỗi tệp lưu encoding, số dòng, chỉ mục và tham chiếu `File` để đọc lát cắt theo yêu cầu. Tệp trùng tên vẫn có ID khác nhau. |
| Bằng chứng theo dòng | `fileId`, `startLine` và `endLine` đếm từ 1. Khoảng `[startByte, endByte)` đếm từ 0 trên tệp gốc và gồm ký tự kết thúc dòng nếu có. BOM đầu tệp nằm trong tọa độ byte và được lược khi hiển thị. |
| Ranh giới phạm vi | UTF-8 với LF hoặc CRLF, có thể có BOM và có thể thiếu xuống dòng cuối. Tệp rỗng có 0 dòng. Dữ liệu sai UTF-8 hoặc vượt giới hạn khiến cả lần nhập thất bại. Nhận diện sự kiện, SQL, trace, màn hình và múi giờ thuộc các giai đoạn kế tiếp sau khi xác minh định dạng. |

## Giới hạn và phép đo

| Giới hạn hiện tại | Mức |
|---|---:|
| Tệp mỗi lần nhập | 16 |
| Dung lượng mỗi tệp | 16 MiB |
| Tổng dung lượng mỗi lần nhập | 32 MiB |
| Tổng số dòng mỗi bộ | 300.000 |
| Kích thước một dòng, gồm dấu xuống dòng | 16 KiB |

Mỗi vị trí dòng dùng một số 32 bit trong các khối 4.096 mục. Kể cả phần còn trống cuối khối của 16 tệp, chỉ mục chiếm dưới 1,4 MiB mỗi bộ và dưới 2,8 MiB khi giữ đồng thời bộ đang dùng và bộ đang nhập. Các mức này áp dụng cho chỉ mục vị trí dòng. Bộ nhớ của tiến trình trình duyệt còn gồm bộ đệm đọc, chuỗi giải mã và bộ nhớ do trình duyệt quản lý.

Phép đo trên Windows, AMD Ryzen 5 3500U, khoảng 13,9 GiB RAM và Edge 158.0.4370.33 chạy headless. Hai tệp giả lập 16 MiB với tổng cộng 300.000 dòng nhập trong 611 ms, lượt tra đồng thời trên bộ cũ phản hồi trong 12 ms và giao diện xác nhận hủy trong 0,7 ms ở ca đọc đang chờ. Có 39 lần gọi `requestAnimationFrame` trong khi nhập, khoảng cách lớn nhất là 67 ms. Đỉnh tăng JS heap lấy mẫu trong lần nhập này là khoảng 36,4 MiB, gồm cấp phát tạm thời. Giới hạn hiện tại dựa trên lần thử ở máy này và cần xác nhận lại trên máy nghiệp vụ ở Mốc 0.

## Kiểm thử

Chạy `node tests/run-edge.cjs` với Node.js và Edge trên Windows. Có thể truyền đường dẫn Edge làm đối số nếu Edge được cài ở vị trí khác. Trình kiểm thử dùng bản sao tạm của gói, một cấu hình Edge riêng và proxy loopback không phục vụ yêu cầu ra ngoài.

Bộ kiểm thử đối chiếu sáu dòng mẫu, vị trí byte, tệp trùng tên, dòng đa byte tại biên khối, LF/CRLF, UTF-8 lỗi, giới hạn, hủy khi đang đọc, tra cứu đồng thời, thay dữ liệu, nội dung dạng HTML, tài nguyên cục bộ, CSP và phiên trống sau khi tải lại. Tệp mẫu và dữ liệu sinh trong kiểm thử đều là giả lập.

| Dòng trong bản LF | Khoảng byte | Kết quả đối chiếu |
|---:|---|---|
| 1 | `[0, 52)` | Bản ghi màn hình giả lập của TRACE-A |
| 4 | `[153, 192)` | Dòng nối của câu SQL mẫu |
| 5 | `[192, 261)` | Dòng có tiếng Việt và tiếng Nhật |
| 6 | `[261, 326)` | Chuỗi giống HTML được hiển thị nguyên văn |

Nguồn yêu cầu gồm mục 2, Giai đoạn 00 và Mốc 0 của [Kế hoạch triển khai trợ lý G215 ngoại tuyến](https://chatgpt.com/library?file_id=libfile_59123f057bb8819188bac8630182481b&account_id=personal).

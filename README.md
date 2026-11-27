# Trợ lý G215 ngoại tuyến

## Giai đoạn 00 · Kiến trúc và kiểm soát dữ liệu

Xem [báo cáo triển khai bước 00](docs/bao-cao-buoc-00.md) để đối chiếu kết quả kiểm thử và các mục còn chờ xác nhận ở Mốc 0.

Mở `index.html` trực tiếp trong Microsoft Edge bằng Ctrl+O. Trong **Nhập tệp**, chọn `tests/fixtures/demo.txt`. Sau khi nhập xong, chọn **#1 demo.txt**, nhập dòng **4** và bấm **Đọc dòng**. Kết quả là `SET DEMO_COL_A = 2 WHERE DEMO_ID = 9` với hai khoảng trắng ở đầu dòng và vị trí byte `[153, 192)` trong tệp mẫu 326 byte. Quy tắc `.gitattributes` giữ LF cho fixture này khi checkout trên Windows.

Dùng **Chọn thư mục chứa tệp giả lập** để nhập mọi tệp trình duyệt cung cấp trong thư mục và các thư mục con, bất kể phần mở rộng. Tất cả tệp phải hợp lệ theo UTF-8 và đáp ứng các giới hạn bên dưới. Khi chọn thư mục, ứng dụng gán `#1`, `#2`, … theo thứ tự tăng dần của `webkitRelativePath`, có phân biệt hoa thường và độc lập với ngôn ngữ của máy. Nhãn hiển thị đường dẫn tương đối, chẳng hạn `#1 Core/demo.txt`. Khi chọn tệp lẻ, ứng dụng giữ thứ tự trình duyệt trả về và dùng nhãn dạng `#1 demo.txt`.

Danh sách tệp cao tối đa `12rem`. Viền và nền giúp nhận ra vùng cuộn khi thanh cuộn tự ẩn. Nhấn Tab đến danh sách để cuộn bằng bàn phím. Sau khi nhập thành công bộ mới, danh sách cuộn về mục #1. Tổng số dòng và số dòng từng tệp hiển thị theo `vi-VN`, ví dụ `1.000.000 dòng`. Tọa độ byte trong bằng chứng dùng số nguyên không có dấu phân cách hàng nghìn.

| Thao tác | Hành vi |
|---|---|
| Nhập thêm một lượt | Tiến độ chạy theo số byte đã đọc. Có thể tiếp tục tra bộ đang dùng. Bộ mới được kích hoạt và tăng phiên bản sau khi toàn bộ tệp hợp lệ và có chỉ mục dòng. |
| Hủy nhập hoặc nhập lỗi | Bộ đang dùng và số phiên bản hiện tại được giữ lại. Khi hủy bằng bàn phím, tiêu điểm trở về ô chọn đã bắt đầu lần nhập. |
| Chọn 0 tệp | Hiện thông báo trong vùng trạng thái. Bộ đang dùng và lượt nhập đang chạy được giữ lại. |
| Đọc dòng gốc | Chọn tệp theo nhãn định danh trong bộ và nhập số dòng. Kết quả hiển thị nội dung dưới dạng văn bản và ghi vị trí byte để đối chiếu. |
| Hủy tra cứu hoặc đổi bộ dữ liệu | Tác vụ tra đang chạy mất quyền công bố kết quả. Khi hủy bằng bàn phím, tiêu điểm trở về ô **Số dòng**. Việc đổi bộ cũng xóa kết quả và lựa chọn cũ. |
| Xóa phiên, đóng hoặc tải lại | Hai ô chọn tệp và thư mục được xóa cùng với tham chiếu tệp, chỉ mục và kết quả. Ứng dụng chỉ giữ dữ liệu trong bộ nhớ của phiên. |

## Luồng xử lý và hợp đồng dữ liệu

`index.html` nạp CSS và JavaScript cùng thư mục qua `file://`. Chính sách CSP chặn kết nối từ trang. Gói chạy chỉ đọc tệp được chọn qua File API. Gói dùng JavaScript thuần và tệp tĩnh, với Node.js chỉ dùng để chạy kiểm thử.

`offline-data.js` kiểm tra số tệp và dung lượng trước khi đọc, rồi kiểm tra UTF-8, số dòng và độ dài dòng khi lập chỉ mục. Mỗi lượt đọc tối đa 64 KiB, nhường luồng giao diện trước lượt tiếp theo và kiểm tra `AbortSignal` trước và sau khi đọc. `app.js` quản lý bộ đang dùng, bộ đang nhập và lượt đọc bằng chứng. Lượt đọc chỉ cập nhật giao diện nếu vẫn là lượt hiện hành của bộ dữ liệu đang dùng.

| Đối tượng | Hợp đồng của giai đoạn 00 |
|---|---|
| Bộ dữ liệu | `datasetVersion` tăng khi nhập thành công trong phiên. `formatVersion` là `synthetic-utf8-lines-v1`. `files`, `lineCount` và `totalBytes` mô tả phạm vi đã lập chỉ mục. |
| Tệp | `fileId` là số thứ tự dạng chuỗi trong bộ. Nhãn dùng `File.webkitRelativePath` khi có và dùng `File.name` cho tệp lẻ. Mỗi tệp lưu encoding, số dòng, chỉ mục và tham chiếu `File` để đọc lát cắt theo yêu cầu. |
| Bằng chứng theo dòng | `fileId`, `startLine` và `endLine` đếm từ 1. Khoảng `[startByte, endByte)` đếm từ 0 trên tệp gốc và gồm ký tự kết thúc dòng nếu có. BOM đầu tệp nằm trong tọa độ byte và được lược khi hiển thị. |
| Ranh giới phạm vi | UTF-8 với LF hoặc CRLF, có thể có BOM và có thể thiếu xuống dòng cuối. Tệp rỗng có 0 dòng. Dữ liệu sai UTF-8 hoặc vượt giới hạn khiến cả lần nhập thất bại. Nhận diện sự kiện, SQL, trace, màn hình và múi giờ thuộc các giai đoạn kế tiếp sau khi xác minh định dạng. |

## Giới hạn và phép đo

| Giới hạn hiện tại | Mức |
|---|---:|
| Tệp mỗi lần nhập | 128 |
| Dung lượng mỗi tệp | 32 MiB |
| Tổng dung lượng mỗi lần nhập | 96 MiB |
| Tổng số dòng mỗi bộ | 1.000.000 |
| Kích thước một dòng, gồm dấu xuống dòng | 64 KiB |

Chỉ mục dùng `Uint32Array(4096)`, mỗi vị trí dòng chiếm 4 byte và mỗi khối chiếm 16 KiB. Với tối đa 128 tệp và 1.000.000 dòng, chỉ mục cần tối đa 372 khối (5,8125 MiB) mỗi bộ hoặc 744 khối (11,625 MiB) cho bộ đang dùng và bộ đang nhập. Vị trí byte trong tệp tối đa 32 MiB nằm trong phạm vi `Uint32`. Bộ nhớ của tiến trình trình duyệt còn gồm bộ đệm đọc, chuỗi giải mã và bộ nhớ do trình duyệt quản lý.

Xem [bảng số đo trong báo cáo bước 00](docs/bao-cao-buoc-00.md#phép-đo-kiểm-tra-lại) để đối chiếu cấu hình thử, kết quả và phạm vi của từng chỉ số.

## Kiểm thử

Chạy `node tests/run-edge.cjs` với Node.js và Edge trên Windows. Có thể truyền đường dẫn Edge làm đối số nếu Edge được cài ở vị trí khác. Trình kiểm thử dùng bản sao tạm của gói, một cấu hình Edge riêng, tắt tiện ích mở rộng (kể cả tiện ích thành phần có trang chạy nền) và dùng proxy loopback không phục vụ yêu cầu ra ngoài. Khi có lỗi hoặc hết thời gian chờ, trình kiểm thử in thông báo cùng các dòng console Edge đã ghi nhận.

Bộ kiểm thử gồm 15 ca. Các ca đối chiếu vị trí byte, UTF-8 ở biên khối, LF/CRLF, năm giới hạn nhập, thứ tự đường dẫn thư mục, phản hồi khi chọn 0 tệp, bộ toàn tệp rỗng, tiêu điểm sau hủy, nhập chồng, tra cứu đồng thời, CSP và dọn phiên khi xóa hoặc phát `pagehide`. Ca tải lớn kiểm tra cả vùng cuộn danh sách trên 128 tệp giả lập với tổng dung lượng 96 MiB và 1.000.000 dòng. Tệp lớn nhất có 32 MiB, 540.000 dòng và chứa một dòng 64 KiB.

| Dòng trong bản LF | Khoảng byte | Kết quả đối chiếu |
|---:|---|---|
| 1 | `[0, 52)` | Bản ghi màn hình giả lập của TRACE-A |
| 4 | `[153, 192)` | Dòng nối của câu SQL mẫu |
| 5 | `[192, 261)` | Dòng có tiếng Việt và tiếng Nhật |
| 6 | `[261, 326)` | Chuỗi giống HTML được hiển thị nguyên văn |

Nguồn yêu cầu gồm mục 2, Giai đoạn 00 và Mốc 0 của [Kế hoạch triển khai trợ lý G215 ngoại tuyến](K%E1%BA%BF%20ho%E1%BA%A1ch%20tri%E1%BB%83n%20khai%20tr%E1%BB%A3%20l%C3%BD%20G215%20ngo%E1%BA%A1i%20tuy%E1%BA%BFn.md), [Issue #2](https://github.com/tea1504/g215-offline-assistant/issues/2) và [Issue #4](https://github.com/tea1504/g215-offline-assistant/issues/4).

# Báo cáo triển khai bước 00 · Kiến trúc và kiểm soát dữ liệu

- **Dự án** Trợ lý G215 ngoại tuyến
- **Ngày kiểm tra lại** 27/11/2026 (JST)
- **Commit kiểm thử và đo hiệu năng** [`4a8e017bd0a4492fc8538bbb8d960a1ef9e832d3`](https://github.com/tea1504/g215-offline-assistant/commit/4a8e017bd0a4492fc8538bbb8d960a1ef9e832d3)
- **Kết luận** Đạt kiểm thử kỹ thuật với dữ liệu giả lập. Nghiệm thu trên máy nghiệp vụ và xác minh định dạng log G215 còn chờ Mốc 0.

## 1. Phạm vi bàn giao

Gói HTML, CSS và JavaScript thuần mở trực tiếp qua `file://`. Người dùng chọn một hoặc nhiều tệp UTF-8 hoặc chọn thư mục, theo dõi tiến độ, hủy nhập và đọc dòng gốc theo số dòng. Kết quả kèm nhãn tệp và khoảng byte để đối chiếu. Phiên kết thúc khi người dùng xóa phiên, đóng hoặc tải lại trang.

Phạm vi bản này là lập chỉ mục dòng vật lý và đọc bằng chứng. Tách sự kiện, phân tích SQL, ghép SQL với màn hình và hỏi đáp tiếng Việt thuộc các bước tiếp theo của kế hoạch. Các câu SQL và mã màn hình trong bộ thử chỉ dùng để xác nhận việc đọc đúng dòng.

## 2. Kiến trúc và kiểm soát dữ liệu

| Thành phần | Trách nhiệm | Cơ chế kiểm soát |
|---|---|---|
| [Giao diện](../index.html) và [CSS](../styles.css) | Chọn tệp hoặc thư mục, hiển thị tiến độ, trạng thái bộ dữ liệu và bằng chứng | Tài nguyên cùng thư mục. Chính sách CSP chặn kết nối từ trang. |
| [Điều phối phiên](../app.js) | Điều khiển nhập, tra cứu, hủy và xóa phiên | Mỗi tác vụ có bộ điều khiển hủy. Kết quả chỉ được hiển thị khi tác vụ và phiên bản dữ liệu vẫn hiện hành. |
| [Đọc tệp và lập chỉ mục](../offline-data.js) | Kiểm tra giới hạn, xác nhận UTF-8, ghi vị trí dòng và đọc lát cắt byte | Mỗi lượt đọc tối đa 64 KiB và nhường luồng giao diện trước lượt kế tiếp. Bộ đang dùng chỉ đổi sau khi toàn bộ bộ mới lập chỉ mục thành công. |
| [Bộ kiểm thử Edge](../tests/run-edge.cjs) | Chạy các tình huống tích hợp và đo một lượt nhập đại diện | Chạy trên cấu hình Edge riêng, với dữ liệu giả lập và proxy loopback không khả dụng. |

Khi nhập lại, bộ cũ vẫn có thể tra cứu. Nếu lần nhập mới vượt giới hạn, chứa UTF-8 lỗi hoặc bị hủy, bộ cũ vẫn là bộ đang dùng. Khi bộ mới được kích hoạt, kết quả và lượt tra cứu của bộ trước bị xóa. Phép đọc đã phát đi có thể hoàn tất sau khi hủy. Kiểm tra tín hiệu hủy và tác vụ hiện hành ngăn kết quả đó xuất hiện trên giao diện.

Tệp được giữ bằng tham chiếu `File` trong phiên. Chỉ mục lưu vị trí đầu dòng, còn nội dung bằng chứng được đọc theo yêu cầu bằng `File.slice`. Nhãn tệp và nội dung bằng chứng được đưa vào DOM qua `textContent`. Ứng dụng dùng bộ nhớ của trang cho dữ liệu phiên. **Xóa phiên** và `pagehide` bỏ tham chiếu, xóa kết quả hiển thị và đặt lại cả hai ô chọn.

Khi dùng ô chọn thư mục (`webkitdirectory`), ứng dụng nhận mọi tệp trình duyệt cung cấp trong thư mục và các thư mục con, bất kể phần mở rộng. Mọi tệp đều áp dụng cùng quy tắc UTF-8 và giới hạn nhập. Nếu một tệp hoặc cả lô vượt giới hạn, ứng dụng báo lỗi cho cả lượt nhập và giữ bộ đang dùng.

| Dữ liệu | Hợp đồng |
|---|---|
| Bộ dữ liệu | `datasetVersion` bắt đầu từ 1 mỗi phiên và chỉ tăng khi nhập thành công. `formatVersion` là `synthetic-utf8-lines-v1`. `files` chứa danh sách tệp đã lập chỉ mục cùng `fileId` và encoding của từng tệp. `lineCount` đếm dòng vật lý, `totalBytes` là tổng dung lượng tệp theo byte. |
| Tệp | `fileId` là số thứ tự dạng chuỗi trong bộ. Nhãn lấy `File.webkitRelativePath` khi có, ví dụ `#1 Core/demo.txt`. Khi trường này rỗng, nhãn lấy `File.name`, ví dụ `#1 demo.txt`. |
| Bằng chứng | Dòng đếm từ 1. Khoảng byte `[startByte, endByte)` đếm từ 0 trên tệp gốc, gồm dấu xuống dòng nếu có. BOM đầu tệp được tính trong khoảng byte và lược khi hiển thị. |
| UTF-8 | Hỗ trợ LF, CRLF, BOM đầu tệp, dòng cuối thiếu dấu xuống dòng và tệp rỗng. Tệp có byte UTF-8 lỗi khiến cả lượt nhập thất bại. |

Theo hợp đồng Bộ dữ liệu ở mục 2 của kế hoạch, bước 01 sẽ bổ sung phiên bản parser (`parserVersion`) và thống kê dòng bỏ qua (`skippedLines`). Bước 02 sẽ dùng cấu hình dialect SQL (`dialect`) sau khi xác minh định dạng. Giao diện bước 00 hiển thị cố định `0 dòng bỏ qua` vì bước này lập chỉ mục dòng vật lý.

## 3. Giới hạn hiện tại

| Chỉ tiêu | Giới hạn |
|---|---:|
| Số tệp mỗi lần nhập | 128 |
| Mỗi tệp | 32 MiB |
| Tổng dung lượng của một bộ | 96 MiB |
| Tổng số dòng của một bộ | 1.000.000 |
| Một dòng, gồm dấu xuống dòng | 64 KiB |
| Một lượt đọc để lập chỉ mục | 64 KiB |

Mỗi khối `Uint32Array(4096)` chiếm `4.096 × 4 = 16.384` byte. Với `F` tệp có ít nhất một dòng và `L` dòng trong cả bộ, mỗi tệp cần một khối đầu tiên. Sau khi dành một dòng cho mỗi tệp, cứ 4.096 dòng thêm mới có thể cần thêm một khối. Số khối tối đa là `F + floor((L - F) / 4096)`. Tại `F = 128` và `L = 1.000.000`, chỉ mục có tối đa 372 khối (5,8125 MiB). Bộ đang dùng và bộ đang nhập có thể chiếm tổng cộng 744 khối (11,625 MiB). Vị trí byte trong tệp 32 MiB nằm dưới 4 GiB và lưu được bằng `Uint32`. Các mức trên tính riêng phần lưu vị trí dòng. Bộ đệm tạm, chuỗi giải mã, cấu trúc quản lý và bộ nhớ trình duyệt có mức sử dụng riêng.

## 4. Kết quả kiểm thử

Chạy `node tests/run-edge.cjs` trên Windows với Node.js v26.13.1 và Edge 158.0.4370.33 headless. Máy thử dùng AMD Ryzen 5 3500U và khoảng 13,9 GiB RAM. Dữ liệu thử gồm [tệp demo](../tests/fixtures/demo.txt) và các tệp sinh trong [mã kiểm thử](../tests/browser-cases.js).

| Mã | Tình huống | Kết quả quan sát |
|---|---|---|
| 00-01 | Nhập tệp mẫu, tệp trùng tên, tệp rỗng và dòng dạng HTML | **Đạt.** Nhãn tệp phân biệt được, tệp rỗng không có dòng để tra, nội dung HTML hiển thị nguyên văn. Dòng 4 của mẫu LF khớp khoảng byte `[153, 192)`. |
| 00-02 | UTF-8 lỗi và vượt từng giới hạn về số tệp, dung lượng tệp, dung lượng bộ, số dòng và độ dài dòng | **Đạt.** Từng ca báo lỗi tương ứng và giữ bộ đang dùng, phiên bản, tệp đang chọn để tra và bằng chứng đã đọc. |
| 00-03 | BOM, LF, CRLF, ký tự nhiều byte qua biên khối và dòng cuối thiếu dấu xuống dòng | **Đạt.** Nội dung và tọa độ byte của các dòng kiểm tra đều khớp. |
| 00-04 | Nhập 128 tệp, 96 MiB và 1.000.000 dòng trong khi tra bộ cũ | **Đạt.** Tiến độ tăng, bộ cũ vẫn tra được và bộ mới chỉ xuất hiện sau khi lập chỉ mục xong. Đọc đúng khoảng byte ở dòng 64 KiB, đầu khối chỉ mục thứ hai và dòng cuối tệp lớn. |
| 00-05 | Hủy nhập khi phép đọc đang chờ | **Đạt.** Bộ hiện hành được giữ. Kết quả từ phép đọc đã hủy không kích hoạt bộ mới. |
| 00-06 | Hủy tra cứu hoặc đổi bộ khi lượt tra cũ chưa xong | **Đạt.** Lượt bị hủy không công bố bằng chứng và lượt cũ không ghi đè kết quả mới. |
| 00-07 | Xóa phiên | **Đạt.** Bộ đang dùng, cả hai ô chọn và bằng chứng được xóa khỏi giao diện. Có thể nhập lại từ phiên trống. |
| 00-08 | Thử kết nối ngoài từ trang | **Đạt.** CSP chặn yêu cầu thử. Các URL tài nguyên quan sát được khi chạy ứng dụng đều dùng `file:`. |
| 00-09 | Tải lại trang khi đang có dữ liệu | **Đạt.** Trang trở về phiên trống, không khôi phục bộ dữ liệu, tệp đã chọn hay bằng chứng. |
| 00-10 | Nhập thư mục bằng danh sách tệp giả lập có `webkitRelativePath` | **Đạt.** Nhập cả tệp trong thư mục con và tệp khác phần mở rộng. Các tệp trùng tên có đường dẫn riêng trong danh sách, ô tra cứu và bằng chứng. Nhãn dạng HTML được hiển thị nguyên văn. |

Phép thử offline dùng cấu hình trình duyệt có proxy loopback không khả dụng và kiểm tra CSP cùng URL tài nguyên của trang. Ca 00-09 dùng `location.reload()` để kiểm tra phiên trống sau khi tải lại. Mốc 0 còn cần kiểm tra việc dọn phiên qua `pagehide` khi đóng tab và khi điều hướng rồi quay lại bằng bộ nhớ đệm quay lại/tiến tới (bfcache), cùng phép thử ngắt mạng trực tiếp trên máy nghiệp vụ.

### Phép đo kiểm tra lại

Ba lượt chạy headless đều đạt 10/10 ca. Mỗi lượt nhập bộ tối đa 128 tệp, 96 MiB và 1.000.000 dòng khi một bộ nhỏ đang dùng. Một tệp 32 MiB có 540.000 dòng, gồm một dòng 64 KiB tính cả CRLF. Chỉ số hủy đến từ ca riêng 00-05 trên tệp này.

| Chỉ số | Lượt 1 | Lượt 2 | Lượt 3 |
|---|---:|---:|---:|
| Thời gian nhập bộ 96 MiB | 1.561 ms | 1.598 ms | 1.616 ms |
| Tra một dòng bộ cũ trong lúc nhập | 11 ms | 12 ms | 11 ms |
| Xử lý đồng bộ khi bấm Hủy nhập trong ca 00-05 (`cancelUiMs`) | 0,3 ms | 0,4 ms | 0,4 ms |
| Số lần gọi `requestAnimationFrame` khi nhập | 94 | 97 | 96 |
| Khoảng cách lớn nhất giữa hai callback được lấy mẫu | 48 ms | 37 ms | 49 ms |
| Mức tăng đỉnh JS heap lấy mẫu | 56.480.143 B | 56.830.547 B | 56.081.379 B |

Khoảng cách giữa các callback `requestAnimationFrame` được đo bằng `performance.now()` khi callback thực thi. `cancelUiMs` đo thời gian thực thi đồng bộ của thao tác bấm Hủy khi `holdSlice` đang giữ một lát đọc giả lập. Ca 00-05 cũng xác nhận rằng khi lát đọc được giải phóng, lượt nhập đã hủy không kích hoạt bộ mới. Độ trễ từ lúc bấm Hủy đến khi tác vụ tải đại diện thực sự dừng cần được đo bổ sung ở Mốc 0. Mức tăng JS heap lấy mẫu khoảng 53,5–54,2 MiB, gồm cấp phát tạm và chỉ phản ánh phần bộ nhớ JavaScript được trình duyệt báo tại các thời điểm lấy mẫu.

## 5. Việc còn lại ở Mốc 0

| Hạng mục | Bằng chứng còn cần |
|---|---|
| Môi trường đích và cách mở gói | Xác nhận trình duyệt, phiên bản, vị trí lưu, cách mở được phép và chạy lại khi ngắt mạng trên máy nghiệp vụ. |
| Quyền dùng và hiển thị log | Đối chiếu bản có hiệu lực của bảng kiểm nội bộ và quy định về phạm vi tệp, trường cần che và người được phép xem. |
| Định dạng nghiệp vụ | Dùng mẫu được phép để xác định encoding, thời gian, dấu bắt đầu và dòng nối của sự kiện, trace, mã màn hình và dấu hiệu SQL. |
| Giới hạn vận hành | Dùng tệp đại diện trên máy đích để đo thời gian nhập, độ phản hồi, độ trễ từ lúc bấm Hủy đến khi tác vụ nhập dừng và bộ nhớ, sau đó xác nhận hoặc điều chỉnh giới hạn. |

## 6. Tái hiện và nguồn

1. Mở `index.html` bằng Edge, chọn `tests/fixtures/demo.txt` và đọc dòng 4.
2. Đối chiếu phần `SET DEMO_COL_A = 2 WHERE DEMO_ID = 9` với khoảng byte `[153, 192)` của tệp mẫu 326 byte. Quy tắc `.gitattributes` giữ LF cho fixture này khi checkout trên Windows.
3. Chạy `node tests/run-edge.cjs` để lặp bộ kiểm thử và ghi lại số đo của máy dùng thử.

Nguồn yêu cầu và điều kiện nghiệm thu nằm ở mục 2, mục 4 bước 00, Mốc 0 và mục 6 của [Kế hoạch triển khai trợ lý G215 ngoại tuyến](../K%E1%BA%BF%20ho%E1%BA%A1ch%20tri%E1%BB%83n%20khai%20tr%E1%BB%A3%20l%C3%BD%20G215%20ngo%E1%BA%A1i%20tuy%E1%BA%BFn.md) và trong [Issue #2](https://github.com/tea1504/g215-offline-assistant/issues/2). Cách chạy và các giới hạn tóm tắt có trong [README](../README.md).

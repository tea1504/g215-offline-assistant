# Kế hoạch triển khai trợ lý G215 ngoại tuyến

Công cụ tra cứu log bằng câu hỏi tiếng Việt, chạy trong trình duyệt với HTML, CSS và JavaScript thuần. Người dùng chọn tệp log, đặt câu hỏi và nhận kết quả kèm vị trí trong log gốc để đối chiếu.

## 1. Phạm vi và cơ sở lập kế hoạch

| Loại thông tin | Nội dung |
|---|---|
| Yêu cầu đã nêu | Chạy offline, dùng HTML/CSS/JavaScript thuần, phân tích log và SQL, nhận diện ý định, xử lý hội thoại nhiều lượt, tra cứu có bằng chứng và học từ phản hồi. Gói chạy không phụ thuộc vào CDN, API ngoài, DLL bổ sung, thư viện ngoài hay LLM có sẵn. Công cụ phát triển, kiểm thử và bảo trì nằm ngoài gói chạy, sử dụng theo quy định của môi trường tương ứng. |
| Phạm vi bản đầu | Nhập định dạng log đã xác minh, tra cứu thao tác đọc/ghi với bằng chứng, hỏi đáp tiếng Việt và làm rõ tham số còn thiếu. Ưu tiên chạy từ gói tĩnh trong trình duyệt được duyệt, chỉ đọc tệp người dùng chọn và giữ dữ liệu trong phiên. Đồ thị gọi, so sánh log và các ý định mở rộng phụ thuộc vào tín hiệu quan sát được. Học từ phản hồi thuộc quy trình bảo trì sau bản đầu. |
| Giả định cần kiểm tra ở Mốc 0 | Trình duyệt và cách mở gói, encoding, SQL dialect, múi giờ, dung lượng đại diện, cách xác định màn hình/chương trình và quy tắc ghép sự kiện trong log G215. |
| Dữ liệu minh họa | Mọi mã, đường dẫn, câu SQL, số dòng và chỉ tiêu định lượng dưới đây đều là dữ liệu giả lập hoặc mục tiêu đề xuất. |
| Nguồn nghiệp vụ | Nhu cầu sử dụng đã được tóm tắt trong bảng này. Quy tắc phân tích từng loại log sẽ lấy từ mẫu được phép sử dụng, tài liệu nguồn và kết quả đối chiếu trong Mốc 0. |
| Trạng thái tuân thủ | Nội dung bảng kiểm `社内PC利用_点検チェックシート.xlsx` **chưa được xác minh trong lần lập kế hoạch này**. Các câu hỏi ở mục 6 là điều kiện cần đối chiếu với bản gốc và người có thẩm quyền. |

## 2. Kiến trúc và hợp đồng dữ liệu

- **Luồng nhập log.** Tệp được chọn → đọc theo khối và xác định vị trí dòng trên byte gốc → giải mã theo cấu hình → phân tách sự kiện → phân tích SQL → lập chỉ mục và đồ thị nếu có căn cứ → kích hoạt bộ dữ liệu có phiên bản sau khi nhập thành công.
- **Luồng hỏi đáp.** Xử lý lệnh hủy/đặt lại, chuẩn hóa câu và nhận diện ứng viên thực thể trên văn bản gốc. Nếu có yêu cầu đang chờ, ưu tiên xử lý lượt điền slot hoặc sửa yêu cầu. Chỉ khi nhận diện đây là câu hỏi mới, chạy Naive Bayes trên bản văn bản đã che các mã đối tượng nhận diện được. Sau đó điền, kiểm tra slot, hỏi lại khi cần rồi lập kế hoạch, tra cứu và dựng câu trả lời kèm bằng chứng.
- **Luồng phản hồi sau bản đầu.** Gói chạy ghi nhận đề xuất trong phiên và cho xuất JSON nếu được phép. Quy trình bảo trì duyệt, huấn luyện, đánh giá và đóng gói tham số mô hình đã được duyệt. Gói chạy nạp mô hình đi kèm bản phát hành. Quay lui bằng gói phát hành trước hoặc gói mô hình tương thích do quy trình bảo trì chuẩn bị.
- **Giao diện.** Có vùng chọn tệp và xem tiến độ, số bản ghi đọc được/bỏ qua, ô hội thoại, vùng kết quả, bảng bằng chứng và thao tác xóa phiên. Mở chi tiết bằng chứng trong phiên, hiển thị dữ liệu dưới dạng văn bản.
- **Chạy offline.** Đóng gói toàn bộ tài nguyên cùng ứng dụng. Ưu tiên tài nguyên nhúng hoặc script cổ điển cục bộ. Mốc 0 thử mở gói theo cách được duyệt, chọn tệp qua File API và tắt mạng trên trình duyệt đích. [1]
- **Tiến độ và hủy.** Chia cả đọc, phân tích, lập chỉ mục và truy vấn dài thành các lượt xử lý hữu hạn, nhường luồng giao diện giữa các lượt bằng một tác vụ mới. Mỗi tác vụ có `AbortSignal`, được kiểm tra giữa các lượt và trước khi công bố kết quả. Có thể tiếp tục xem hoặc tra cứu trên bộ dữ liệu đang dùng khi lần nhập mới chạy. Phương án Web Worker chỉ đưa vào thiết kế sau khi thử thành công với cách mở gói trên trình duyệt đích. [8], [9]

| Đối tượng | Trường tối thiểu và quy tắc |
|---|---|
| Bộ dữ liệu | `datasetVersion`, phiên bản parser, cấu hình format/dialect, danh sách `fileId`, encoding từng tệp, báo cáo số dòng đọc được và bỏ qua. Chỉ đổi phiên bản dữ liệu sau khi lập chỉ mục thành công. Mỗi tệp hiển thị tên gốc kèm nhãn cố định trong bộ dữ liệu, ví dụ `#1 demo.log` và `#2 demo.log`. |
| Bằng chứng | `fileId`, `eventId`, `startLine`, `endLine` (từ 1, tính cả hai đầu), `startByte`, `endByte` (từ 0, tính đầu và loại cuối). Tính vị trí byte trên tệp gốc, giữ tham chiếu `File` trong phiên và đọc phần cần xem bằng `File.slice(startByte, endByte)`. Tính ranh giới theo encoding được hỗ trợ và giới hạn số byte hiển thị mỗi lần. [6], [7] |
| Sự kiện | `eventId`, thời gian gốc và thời gian chuẩn hóa nếu xác định được múi giờ, mã chương trình nếu có, khóa phiên/trace nếu có, loại sự kiện, tham chiếu bằng chứng. |
| Phát hiện SQL | Loại lệnh, bảng đọc, bảng đích, cột, vai trò cột (gán/lọc/đọc), giá trị có kiểu khi xác định được và trạng thái phân tích. Mỗi phát hiện có danh sách bằng chứng theo vai trò, tối thiểu gồm đoạn SQL và, khi quy cho một màn hình, đoạn nhận diện màn hình cùng căn cứ ghép với SQL. |
| Quan hệ | Nút chương trình và cạnh có hướng, loại cạnh, cơ sở xác lập, phạm vi phiên/trace và danh sách bằng chứng. |
| Hội thoại | Phiên bản bộ dữ liệu, ý định hiện tại, slot đã xác nhận, slot thiếu hoặc mơ hồ, lựa chọn đang chờ và truy vấn hoàn tất gần nhất để xử lý câu sửa hoặc tham chiếu rõ ràng. Mỗi slot lưu giá trị, kiểu và lượt cung cấp. |
| Kế hoạch và kết quả | Thao tác tra cứu định danh trước, tham số đã kiểm tra, phạm vi, giới hạn và phiên bản dữ liệu. Kết quả có trạng thái, số liệu phạm vi, dòng bằng chứng và cảnh báo phân tích thiếu. |
| Mô hình và phản hồi | Gói mô hình có phiên bản mô hình, tokenizer, tập huấn luyện và tham số. Đề xuất phản hồi chỉ chứa trường tối thiểu theo loại lỗi, nhãn đề xuất và phiên bản sinh kết quả. Xuất theo danh sách trường cho phép, bỏ log thô, đoạn bằng chứng và giá trị nghiệp vụ. Trạng thái duyệt được quản lý trong quy trình bảo trì. |

## 3. Danh mục ý định và thao tác

| Ý định | Slot bắt buộc | Slot tùy chọn và cách tra cứu |
|---|---|---|
| `FIND_PATH` | `source`, `target` | Phạm vi phiên/thời gian. Tìm đường ít cạnh nhất trên đồ thị có hướng. |
| `FIND_ALL_PATHS` | `target` | `source`, độ sâu, số đường. Khi thiếu `source`, lấy chương trình tại sự kiện vào đầu tiên có thể xác nhận trong từng phiên/trace. Nếu log thiếu đầu phiên hoặc chưa xác nhận được sự kiện bắt đầu, báo thiếu căn cứ hoặc yêu cầu chọn nguồn. Mỗi đường chỉ đi qua một nút một lần và kết quả có giới hạn. |
| `FIND_CALLERS` | `screen` | Phạm vi phiên/thời gian. Tra cạnh gọi đi vào nút. |
| `FIND_READ_TABLES` | `screen` | Phạm vi phiên/thời gian. Gom bảng có vai trò đọc. |
| `FIND_WRITE_TABLES` | `screen` | `operation` nếu người dùng muốn lọc theo loại lệnh. Gom bảng đích của thao tác ghi quan sát được. |
| `FIND_BACKUP_TABLES` | `screen` | Thời gian. Chỉ dùng dấu hiệu sao lưu đã được cấu hình và có bằng chứng. Đưa ý định này vào đợt mở rộng sau khi xác định dấu hiệu. |
| `FIND_WRITE_VALUE` | `table`, `column`, `value` | `operation`, thời gian. Dùng khi câu hỏi yêu cầu lọc theo giá trị gán cụ thể, kể cả lúc giá trị đó còn thiếu. Chỉ so khớp phép gán có kiểu hoặc vị trí INSERT đã ánh xạ được. |
| `FIND_COLUMN_USAGE` | `table`, `column` | Vai trò cột hoặc màn hình. “Màn hình nào cập nhật cột A?” dùng vai trò ghi/gán với mọi giá trị. Gắn cờ riêng khi vai trò hoặc bảng chứa cột chưa xác định. |
| `COMPARE_LOGS` | `file1`, `file2` | Chọn theo `fileId` qua nhãn như `#1` và `#2`. Mặc định so số lần xuất hiện theo khóa chuẩn hóa. Chế độ theo thứ tự dùng chuỗi khóa trong từng phạm vi được ghép và báo khác biệt thứ tự kể cả khi số lần xuất hiện bằng nhau. |

## 4. Mười hai giai đoạn triển khai

Mốc 0 ở mục 5 xác minh điều kiện để bắt đầu Giai đoạn 00. Các số dưới đây là mã tham chiếu. Ở Mốc B, triển khai nhận diện ứng viên thực thể (05) trước khi tích hợp bộ phân loại (04) và thử điều phối hội thoại (07) theo thứ tự chạy ở mục 2.

### 00. Kiến trúc và kiểm soát dữ liệu

Chốt luồng giao diện, hợp đồng dữ liệu, cách mở gói và phạm vi căn cứ đã xác minh ở Mốc 0. Tạo bộ log giả lập với kết quả kỳ vọng. Tích hợp xử lý theo lượt có nút Hủy, tiến độ và giới hạn bộ nhớ/dung lượng suy ra từ phép đo trên máy đích. Bộ dữ liệu đang dùng giữ nguyên cho đến khi lần nhập mới hoàn tất. Kết quả truy vấn cũ không được thay kết quả mới sau khi đổi dữ liệu hoặc hủy. **Nghiệm thu** khi gói chạy được lúc tắt mạng, ứng dụng không phát sinh yêu cầu ra mạng, giao diện vẫn nhận thao tác trong khi xử lý và dữ liệu phiên được xóa khi đóng hoặc tải lại.

### 01. Log Parser

Đặc tả dấu đầu bản ghi, dòng nối, timestamp, mã chương trình, trace và khối SQL cho từng định dạng. Đọc theo khối, giữ ranh giới dòng và ký tự chưa hoàn chỉnh giữa các khối. Đếm dòng vật lý trước khi chuẩn hóa và ghi vị trí byte ngay lúc đọc. Ưu tiên UTF-8 cho log giả lập. Encoding nghiệp vụ phải có ca thử đối chiếu theo phát hiện của Mốc 0. Tách lỗi theo tệp và dòng, cập nhật tiến độ và kiểm tra yêu cầu hủy giữa các lượt. Giới hạn kích thước tệp, bản ghi và chỉ mục để tránh tích lũy không giới hạn. **Nghiệm thu** với LF/CRLF, BOM, ký tự nhiều byte và dấu xuống dòng qua ranh giới khối, dòng cuối thiếu xuống dòng, SQL nhiều dòng, tệp rỗng và hai trace xen kẽ. Đoạn cắt từ tệp gốc phải khớp số dòng và văn bản tham chiếu. [6], [7]

### 02. SQL Analyzer

Tách token theo chuỗi, định danh trích dẫn, comment và độ sâu ngoặc. Bản đầu hỗ trợ tập con trực tiếp của SELECT, INSERT có danh sách cột, UPDATE và DELETE, theo dialect đã xác minh. Giữ riêng bảng nguồn, bảng đích, cột trong SET/WHERE và các kiểu số, chuỗi, NULL, placeholder. Chỉ ghép giá trị bind khi log có giá trị và khóa ghép đáng tin cậy. Đối chiếu quy tắc tách token với tài liệu dialect áp dụng. [2]

| Trường hợp | Cách xử lý trong bản đầu |
|---|---|
| `INSERT INTO T VALUES (...)` thiếu danh sách cột | Ghi nhận bảng đích. Đánh dấu ánh xạ cột/giá trị là `partial` nếu thiếu schema theo đúng phiên bản. |
| Cột không có tiền tố trong JOIN nhiều bảng hoặc có ký tự đại diện | Giữ các bảng đã nhận diện và đánh dấu phần quy thuộc cột chưa xác định khi còn nhiều khả năng hoặc thiếu schema. |
| `INSERT ... SELECT`, truy vấn con, CTE, MERGE | Đánh dấu `partial` cho phần hiểu chắc chắn hoặc `unsupported` nếu cú pháp nằm ngoài bộ phân tích. Chỉ mở rộng sau khi có mẫu và kỳ vọng đối chiếu. |
| Stored procedure, view, trigger | Có thể ghi nhận lời gọi hoặc tên đối tượng xuất hiện. Các bảng bị tác động gián tiếp cần định nghĩa đã xác minh hoặc sự kiện log riêng. |

**Nghiệm thu** khi dấu chấm phẩy trong chuỗi được giữ nguyên, giá trị trong WHERE được nhận diện là điều kiện lọc, placeholder thiếu bind giữ trạng thái chưa xác định, và truy vấn theo cột trả trạng thái thiếu căn cứ khi ánh xạ chưa rõ.

### 03. Kho tri thức và chỉ mục

Tạo danh mục chương trình/bảng/cột, chỉ mục theo chương trình và bộ khóa bảng–cột–thao tác, danh sách cạnh vào/ra và tham chiếu đến sự kiện gốc. Dùng tín hiệu gọi hoặc quy tắc ghép đã xác nhận trong cùng phạm vi để lập cạnh hoặc quy câu SQL cho màn hình. Khi thiếu khóa ghép, vẫn cho tra thao tác SQL theo bảng trong phạm vi đọc được và ghi rõ chưa xác định được màn hình. Giữ riêng số lần xuất hiện và số kết quả khác nhau. Lưu trong bộ nhớ phiên. Nếu sau này cần thiết kế lưu bền, đánh giá riêng điều kiện nội bộ và khả năng dùng IndexedDB trên môi trường đích. [3]

**Nghiệm thu** khi hai trace xen kẽ vẫn quy SQL đúng màn hình, phát hiện có thể mở từng đoạn bằng chứng liên quan, và bộ dữ liệu đang dùng tiếp tục truy vấn được sau lần nhập lỗi hoặc hủy.

### 04. Phân loại ý định bằng Multinomial Naive Bayes

Gán nhãn các cách hỏi tiếng Việt có dấu, không dấu và cách diễn đạt gần nhau. Giữ văn bản gốc để trích slot. Bản phân loại dùng cùng quy trình lúc huấn luyện và suy luận gồm chuẩn hóa Unicode NFC, chuyển chữ thường, che mã đối tượng đã nhận diện, bỏ dấu tiếng Việt và quy `đ` thành `d`. Bắt đầu với âm tiết tách theo khoảng trắng/dấu câu và thử cặp âm tiết cho cụm như “màn hình”, “cập nhật” trên tập validation. Dùng biến thể có dấu để đối chiếu nếu bản bỏ dấu làm tăng nhầm lẫn. Huấn luyện bằng số đếm và làm trơn Laplace. [4]

`score(c) = log P(c) + Σ count(t) × log((N(c,t) + α) / (N(c) + α × |V|))`

Trong đó `N(c,t)` là số lần token xuất hiện trong lớp, `N(c)` là tổng token của lớp và `V` là từ vựng huấn luyện. Bỏ token ngoài từ vựng khi tính điểm, nhưng giữ chúng trong mẫu số khi đo tỷ lệ âm tiết khớp từ vựng. Quyết định hỏi lại dựa trên số token có ích, tỷ lệ khớp, khoảng cách điểm hai lớp đầu và tín hiệu nghiệp vụ rõ ràng. Hiệu chỉnh trên cả câu ngoài phạm vi lẫn câu hợp lệ ngắn có mã bảng/chương trình. Khi chưa đủ tín hiệu, hỏi làm rõ hoặc báo ngoài phạm vi tùy trường hợp. **Nghiệm thu** bằng macro-F1, ma trận nhầm lẫn, tỷ lệ chấp nhận đúng câu hợp lệ và tỷ lệ từ chối đúng câu ngoài phạm vi.

### 05. Trích xuất thực thể

Dùng regex có ranh giới cho mã, số, ngày và nhãn tệp, kết hợp từ điển theo bộ dữ liệu và ngữ cảnh như “bảng”, “cột”, “từ”, “đến”. Ứng viên giữ kiểu, đoạn gốc, vị trí, giá trị chuẩn hóa và căn cứ nhận diện. Xác định ứng viên ở đầu lượt để bộ phân loại có thể che mã đối tượng, rồi dùng hợp đồng ý định để chọn ứng viên phù hợp. Tên chưa có trong danh mục có thể cần xác nhận. **Nghiệm thu** với cột trùng giữa hai bảng, tệp trùng tên, câu đảo thứ tự “đến đích từ nguồn”, mã nằm trong chuỗi dài hơn và giá trị chuỗi có dấu.

### 06. Điền và kiểm tra slot

Ánh xạ ứng viên vào vai trò theo hợp đồng ý định. Cụm chỉ nguồn/đích quyết định vai trò cho hai mã chương trình. Kiểm tra cột thuộc bảng, kiểu và giá trị, hai tệp phân biệt, khoảng ngày hợp lệ. Ưu tiên thông tin rõ ràng của lượt hiện tại; giữ danh sách lựa chọn khi còn mơ hồ. **Nghiệm thu** khi thiếu cột chỉ hỏi tên cột, số `2` khác chuỗi `"2"` theo chế độ so khớp đề xuất, và chưa tạo kế hoạch nếu slot bắt buộc thiếu.

### 07. Theo dõi trạng thái hội thoại

Quản lý một yêu cầu đang chờ trong phiên. Trước khi gọi bộ phân loại, xử lý lệnh hủy/đặt lại và kiểm tra lượt hiện tại có điền hoặc sửa slot đang chờ hay không. “Cột DEMO_COL_A” hoặc “thành 2” được kiểm tra theo slot hệ thống vừa hỏi. “Đổi sang bảng DEMO_T2” thay bảng rồi kiểm tra lại slot cột. Nếu đã trả kết quả, câu sửa rõ ràng có thể cập nhật truy vấn vừa hoàn tất trong cùng bộ dữ liệu. Câu hỏi mới được phân loại như yêu cầu mới và chỉ dùng lại slot tương thích khi có tham chiếu rõ. Nếu chưa rõ người dùng muốn bổ sung hay đổi chủ đề, giữ yêu cầu đang chờ và hỏi ngắn để xác nhận. Xóa ngữ cảnh khi đổi bộ dữ liệu hoặc bắt đầu hội thoại mới. **Nghiệm thu** với điền slot, sửa slot trước và sau khi trả kết quả, đổi chủ đề, câu mơ hồ, hủy và thay bộ log.

### 08. Lập kế hoạch truy vấn

Ánh xạ ý định đã xác nhận sang thao tác tra cứu cố định. Kế hoạch ghi phiên bản dữ liệu, chỉ mục, bộ lọc, quy tắc sắp xếp và giới hạn thời gian/kết quả. Ví dụ ý định ghi giá trị tạo kế hoạch lọc chỉ mục theo bảng và cột rồi kiểm tra phép gán, kiểu và giá trị. **Nghiệm thu** khi cùng đầu vào và phiên bản cho cùng kế hoạch, kế hoạch có phiên bản cũ bị từ chối, thao tác chưa đăng ký dẫn đến trạng thái chưa hỗ trợ.

### 09. Thực thi truy vấn

Thực thi thao tác đã đăng ký trên kho cục bộ bằng lọc chỉ mục, gom nhóm, so sánh hoặc duyệt đồ thị. SQL trong tệp là đầu vào phân tích. Dùng BFS cho đường ít cạnh và DFS có tập nút đã thăm riêng cho từng đường khi liệt kê đường đơn. Duyệt trong phạm vi phiên/trace theo mặc định. Khi tổng hợp nhiều phiên, hiển thị rõ phạm vi đồ thị và nguồn của từng cạnh. Khi chạm giới hạn độ sâu, số đường hoặc thời gian mà vẫn còn ứng viên, trả trạng thái chưa đầy đủ. Kiểm tra tín hiệu hủy giữa các lượt xử lý. [5], [8], [9]

Khi so sánh log, cấu hình theo từng định dạng xác định các trường giữ trong khóa (loại sự kiện, chương trình, thao tác, đối tượng và nội dung có ý nghĩa) và trường biến thiên bỏ khỏi khóa nội dung (ví dụ timestamp, ID phiên/trace và ID bind kỹ thuật đã xác nhận). Vẫn dùng ID phiên/trace để chia phạm vi, timestamp hoặc thứ tự dòng để xác định thứ tự quan sát. Giá trị nghiệp vụ được giữ nếu có ý nghĩa so sánh. Khi dùng chế độ thứ tự và có nhiều phiên, yêu cầu chọn hoặc xác định được cặp phiên tương ứng. **Nghiệm thu** với cạnh ngược chiều, vòng lặp, nguồn không xác định, đường bằng độ dài, hết giới hạn, hủy giữa chừng, bản ghi trùng và chuỗi có cùng số đếm nhưng đảo thứ tự.

### 10. Tạo câu trả lời

Dùng mẫu theo ý định. Hiển thị kết quả, phạm vi đã quét, các đoạn bằng chứng theo vai trò và cảnh báo nếu có dòng bỏ qua. Phân biệt tìm thấy, không thấy trong phạm vi, cần làm rõ, thiếu căn cứ và bị cắt kết quả. Chỉ báo “không thấy trong phạm vi” nếu phần dữ liệu liên quan đọc và phân tích đủ cho truy vấn. SQL xuất hiện trong log xác nhận câu lệnh được ghi nhận. Kết luận chạy thành công hoặc commit cần sự kiện xác nhận tương ứng. Hiển thị đoạn log dạng văn bản. **Nghiệm thu** khi bấm từng bằng chứng mở đúng tệp và khoảng dòng, kể cả khi đoạn nhận diện màn hình ở xa câu SQL.

### 11. Học từ phản hồi

Sau bản đầu, nếu được phép xuất phản hồi, gói chạy cho xem trước và xuất JSON có thông tin tối thiểu về sai ý định, sai tham số, sai phân tích log hoặc thiếu dữ liệu. Giữ đề xuất trong phiên cho tới khi xuất, theo mục 6.

Người bảo trì duyệt phản hồi bên ngoài gói chạy. Nhãn ý định đã duyệt, loại trùng và làm sạch mới đi vào tập huấn luyện. Lỗi parser hoặc slot đi vào ca hồi quy tương ứng. Huấn luyện lặp lại từ tập đã đánh phiên bản, so với mô hình hiện hành trên tập đánh giá cố định, rồi bàn giao mô hình tương thích cùng gói phát hành. **Nghiệm thu** khi JSON xuất chỉ chứa trường đã duyệt, phản hồi chưa duyệt không tác động đến mô hình, phép huấn luyện lặp lại được và gói phát hành trước có thể khôi phục.

## 5. Kiểm thử, tích hợp và bàn giao

**Ví dụ xuyên suốt (giả lập).** Dòng 12 của `#1 demo.log` xác định màn hình `DEMO_SCREEN_01`. Dòng 53–54 có cùng trace đã đối chiếu và ghi `UPDATE DEMO_T1 SET DEMO_COL_A = 2 WHERE DEMO_ID = 9`.

| Lượt hỏi | Xử lý kỳ vọng |
|---|---|
| “Màn hình nào cập nhật cột DEMO_COL_A của bảng DEMO_T1?” | Dùng `FIND_COLUMN_USAGE` với vai trò ghi. Trả `DEMO_SCREEN_01` kèm hai vị trí bằng chứng. |
| “Tìm màn hình gán cột đó thành một giá trị cụ thể.” | Dùng `FIND_WRITE_VALUE`, lấy bảng và cột từ tham chiếu “cột đó” đã xác định, hỏi “Bạn muốn tìm giá trị nào?”. |
| “Thành 2.” | Điền slot `value` kiểu số cho yêu cầu đang chờ và trả kết quả kèm bằng chứng. |
| “Đổi thành 9.” | Sửa slot `value` thành số 9. Không có phép gán khớp trong mẫu này vì 9 là giá trị dùng để lọc trong WHERE. |

### Mốc 0. Xác minh khả thi

1. Xác định cách mở gói được duyệt và trình duyệt/máy đích. Chạy gói HTML/JS tối giản với log giả lập, thử mở khi ngắt mạng, chọn tệp, đọc một lát cắt và hủy một tác vụ chia theo lượt trong khi giao diện vẫn phản hồi.
2. Đối chiếu nội quy theo mục 6 để xác nhận phạm vi xử lý. Khi được phép, khảo sát một vài mẫu log G215 đại diện tại môi trường được duyệt. Ghi lại encoding, dấu xuống dòng, cấu trúc bản ghi, dấu hiệu dialect SQL, múi giờ nếu có, kích thước và cách nhận diện phiên/trace, chương trình, màn hình, SQL và bind value.
3. Đối chiếu thủ công ít nhất một ví dụ quy SQL về đúng màn hình và một ví dụ thiếu hoặc mơ hồ nếu có. Nếu log có tín hiệu gọi, kiểm tra riêng ít nhất một cạnh gọi có căn cứ. Ghi kết quả theo từng khả năng, cùng phần còn thiếu và phạm vi được phép triển khai.

Điều kiện vào Mốc A gồm cách mở gói khả thi trong môi trường được phép và ít nhất một định dạng log có quy tắc đủ rõ để dựng bộ kiểm thử cho phạm vi đã chốt. Nếu thiếu tín hiệu ghép màn hình hoặc cạnh gọi, thu hẹp phần triển khai theo khả năng đã xác minh. Khi chưa được phép khảo sát mẫu nghiệp vụ, chỉ thực hiện thử nghiệm khả thi bằng log giả lập và ghi trạng thái chờ xác nhận.

| Mốc | Phụ thuộc và đầu ra | Điều kiện chuyển mốc |
|---|---|---|
| A. Nhập và tra cứu có bằng chứng | Mốc 0 → 00–03 → 08–10, dùng biểu mẫu kiểm thử trước khi có hội thoại. | Tra đọc/ghi, cột và giá trị trong phần SQL hỗ trợ. Kiểm tra bằng chứng quy kết màn hình nếu Mốc 0 xác nhận được tín hiệu. |
| B. Hỏi đáp tiếng Việt | A → hoàn thiện 05, 04, 06, 07 và tích hợp theo luồng mục 2. | Chạy hai nhóm câu tra cột/tra giá trị, câu ngoài phạm vi, lượt bổ sung, sửa và đổi yêu cầu. |
| C. Mở rộng sau bản đầu | B → bổ sung ý định đồ thị, sao lưu, so sánh log theo dữ liệu hỗ trợ và triển khai Giai đoạn 11 khi phù hợp. | Nghiệm thu theo tính năng được chọn, gồm chu trình, thứ tự sự kiện, khác biệt số lần và quay lui mô hình khi áp dụng. |
| D. Nghiệm thu trên môi trường đích | A và B cho phạm vi bản đầu. Tính năng của C đi qua D khi được đưa vào gói phát hành tương ứng. | Chạy tích hợp trên cấu hình đã duyệt, xác nhận hướng dẫn, giới hạn, nội quy áp dụng và các phép đo chất lượng/vận hành. |

- **Bộ kiểm thử.** Kiểm thử từng module với đầu ra kỳ vọng, chuỗi nhập–hỏi–đối chiếu và hồi quy khi đổi parser/dialect/tokenizer/mô hình. Thử nội dung giống HTML trong log, phiên trống, tệp trùng tên, vệt log thiếu đầu phiên, giới hạn bộ nhớ, nhập hỏng, hủy và khởi động lại khi ngắt mạng. Kiểm tra thao tác hủy giữa lúc đọc, lập chỉ mục và truy vấn dài.
- **Đo chất lượng.** Tách tập huấn luyện, hiệu chỉnh và kiểm thử theo họ câu và bộ log để tránh dùng lại biến thể gần trùng. Báo macro-F1 và recall từng ý định, tỷ lệ đúng toàn bộ slot, tỷ lệ từ chối đúng câu ngoài phạm vi, tỷ lệ chấp nhận đúng câu hợp lệ, precision/recall của phát hiện SQL trong tập con hỗ trợ và kết quả đối chiếu bằng chứng. Đo riêng lỗi gán nhầm màn hình.
- **Mục tiêu thử nghiệm đề xuất.** Macro-F1 ≥ 0,85, đúng toàn bộ slot ≥ 90% trên câu đủ thông tin, từ chối đúng ≥ 90% trên bộ câu ngoài phạm vi và chấp nhận đúng ≥ 90% trên bộ câu hợp lệ. Với các phát hiện SQL trong phạm vi hỗ trợ, precision ≥ 95% và recall ≥ 90%. 100% phát hiện trả về trong bộ nghiệm thu phải có bằng chứng kiểm lại được. Chốt ngưỡng chính thức sau khi có bộ đánh giá đủ đại diện.
- **Đo vận hành.** Ghi cấu hình máy/trình duyệt, số tệp, số dòng, số bản ghi lỗi, thời gian nhập, độ trễ truy vấn P95, thời gian từ khi bấm Hủy đến khi tác vụ dừng và mức sử dụng bộ nhớ quan sát được. Dùng các phép đo để chốt giới hạn tệp/bản ghi/chỉ mục và kiểm tra khả năng tiếp tục tra cứu trong lúc nhập.
- **Bàn giao dự kiến.** Gói tĩnh offline, hướng dẫn sử dụng và giới hạn hỗ trợ, log giả lập, báo cáo kiểm thử, mô tả schema/phiên bản và cách xóa dữ liệu phiên. Sau khi phát hành chức năng học từ phản hồi, bổ sung hướng dẫn duyệt, huấn luyện và quay lại gói mô hình.

## 6. Điều kiện xác minh nội quy trước khi sử dụng nội bộ

Đối chiếu bản gốc của `社内PC利用_点検チェックシート.xlsx` đang có hiệu lực và các phụ lục liên quan khi đánh giá tuân thủ. Ghi phiên bản/ngày, sheet hoặc mục, cách hiểu được xác nhận và người có thẩm quyền xác nhận. Phản hồi trong cuộc trao đổi trước chỉ được dùng để nhận diện tài liệu cần đối chiếu.

| Cần xác minh | Hồ sơ cần có trước khi sử dụng |
|---|---|
| Trình duyệt, gói HTML/JS tự phát triển và cách đưa gói vào máy đích có được phép không? | Kết luận xác nhận về trình duyệt, vị trí lưu, kênh phân phối và quy trình duyệt áp dụng. |
| Yêu cầu đối với kết nối mạng, DLL, công cụ phụ trợ và kiểm tra offline là gì? | Kiểm tra gói tài nguyên và ghi nhận quan sát mạng trên môi trường đích. |
| Ai được đọc log, loại log nào được phép, trường nào cần che và có được hiển thị đoạn trích không? | Phạm vi dữ liệu, vai trò được quyền, quy tắc che và quy trình xử lý dữ liệu đã được xác nhận. |
| Có được lưu chỉ mục, hội thoại, phản hồi hoặc phiên bản mô hình trên đĩa không? | Quyết định về lưu bền, thời hạn lưu, xóa và phạm vi được xuất/chia sẻ. Dữ liệu sử dụng mặc định chỉ nằm trong phiên. Xuất JSON phản hồi là thao tác lưu tệp riêng cần xác nhận trước khi triển khai. |
| Dữ liệu hoặc gói được chuyển qua kênh nào? | Xác nhận các kênh được phép, bao gồm việc đánh giá thiết bị lưu trữ và dịch vụ đồng bộ nếu có liên quan. |

Chỉ đưa log nội bộ vào thử nghiệm sau khi có xác nhận cho môi trường, phạm vi dữ liệu và cách xử lý. Công việc trong tài liệu này dừng ở kế hoạch và ví dụ giả lập.

## 7. Nguồn kỹ thuật

1. [MDN — File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API), giao diện đọc tệp do người dùng chọn.
2. [PostgreSQL — SQL Lexical Structure](https://www.postgresql.org/docs/current/sql-syntax-lexical.html), ví dụ tài liệu chính thức về token, comment và trích dẫn SQL. SQL dialect của G215 còn chờ xác nhận.
3. [MDN — IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API), phương án lưu dữ liệu có cấu trúc nếu lưu bền được duyệt.
4. [McCallum & Nigam — A Comparison of Event Models for Naive Bayes Text Classification](https://www.cmi.ac.in/~madhavan/courses/dmml2020jan/literature/mccallum-nigam.pdf), cơ sở cho mô hình đếm token multinomial.
5. [Sedgewick & Wayne — BreadthFirstDirectedPaths](https://algs4.cs.princeton.edu/code/javadoc/edu/princeton/cs/algs4/BreadthFirstDirectedPaths.html), tìm đường ngắn nhất theo số cạnh trong đồ thị có hướng.
6. [MDN — Blob.slice()](https://developer.mozilla.org/en-US/docs/Web/API/Blob/slice), quy ước vị trí byte và đọc lát cắt của tệp.
7. [MDN — TextDecoder.decode()](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/decode), giải mã dữ liệu đọc theo khối.
8. [web.dev — Optimize long tasks](https://web.dev/articles/optimize-long-tasks), chia việc và nhường luồng chính để giao diện nhận tương tác.
9. [MDN — AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController), tín hiệu hủy cho tác vụ bất đồng bộ.
10. [Nhận xét của Antigravity về kế hoạch](https://chatgpt.com/library?file_id=libfile_a7e1f777dc1c8191b58edada1503002f&account_id=personal), căn cứ rà soát thứ tự triển khai, hội thoại, bằng chứng và phạm vi kỹ thuật. Liên kết dùng để đối chiếu bản nhận xét gốc khi có quyền truy cập.

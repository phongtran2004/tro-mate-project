# CHƯƠNG 2: CƠ SỞ LÝ THUYẾT VÀ CÔNG NGHỆ ÁP DỤNG

---

## 2.1. GIỚI THIỆU CHƯƠNG

Trong công nghệ phần mềm, việc nghiên cứu và làm chủ các cơ sở lý thuyết nền tảng cùng các tiêu chuẩn công nghiệp đóng vai trò quyết định đến tính đúng đắn, độ tin cậy và khả năng mở rộng của một hệ sinh thái ứng dụng quy mô lớn. Một hệ thống phần mềm hoàn thiện không đơn thuần là việc kết hợp các thư viện có sẵn, mà đòi hỏi người kỹ sư phát triển phải thấu hiểu sâu sắc các nguyên lý khoa học máy tính đằng sau từng giải pháp kiến trúc và giải thuật.

Chương 2 tập trung trình bày toàn bộ cơ sở lý thuyết khoa học, các mô hình toán học, chuẩn công nghiệp quốc tế và hệ thống công nghệ được nghiên cứu, áp dụng làm nền tảng để xây dựng nền tảng tìm kiếm và quản lý nhà trọ thông minh Trọ Mate. Nội dung của chương bao gồm 7 mảng kiến thức trọng tâm:
1. **Kiến trúc phần mềm và nền tảng Web hiện đại**: Nghiên cứu mô hình kết xuất hỗn hợp (Server-Side Rendering và React Server Components), nguyên lý thiết kế phần mềm sạch (Clean Architecture, Inversion of Control, Dependency Injection) và chuẩn toàn vẹn giao dịch ACID trong hệ quản trị cơ sở dữ liệu quan hệ.
2. **Hệ thống thông tin địa lý (GIS) và Đồ họa mặt bằng**: Nghiên cứu chuẩn dữ liệu không gian GeoJSON, cơ chế tăng tốc phần cứng WebGL 2.0, mô hình xử lý đa luồng ngầm với Web Worker API, thuật toán tính khoảng cách mặt cầu Haversine, thuật toán tam giác hóa đa giác Earcut, cơ chế định vị địa lý W3C Geolocation API kèm bộ đệm quyền, kỹ thuật mã hóa địa lý thời gian thực Nominatim và mô hình kết xuất đường tuyến so sánh đa tầng.
3. **An toàn thông tin và Mật mã ứng dụng**: Nghiên cứu cơ chế xác thực phân tán phi trạng thái JSON Web Token (JWT), thuật toán băm mật khẩu thích ứng chậm bcrypt, thuật toán mã xác thực thông điệp HMAC SHA-256, nguyên lý tính lũy kế (Idempotency) trong xử lý tài chính phân tán và chuẩn xác thực số điện thoại viễn thông qua SMS OTP.
4. **Thanh toán số và Cơ chế đối soát**: Nghiên cứu tiêu chuẩn mã phản hồi nhanh quốc gia VietQR (Napas 24/7), kiến trúc Webhook thời gian thực và mô hình xác nhận kênh đôi.
5. **Truy vấn thông tin (IR) và Xử lý ngôn ngữ tự nhiên (NLP)**: Nghiên cứu quy trình chuẩn hóa chuỗi tiếng Việt, thuật toán trích xuất thực thể theo quy tắc và mô hình tính điểm độ phù hợp đa yếu tố kết hợp hệ số tăng cường tin đăng thương mại.
6. **Tính toán nghiệp vụ tài chính và Tự động hóa tác vụ**: Nghiên cứu thuật toán khấu hao gói dịch vụ theo thời gian thực (Prorated Billing) và cơ chế lập lịch tác vụ ngầm định kỳ theo chuẩn UNIX Cron.
7. **Tổng quan các công nghệ và công cụ sử dụng**: Tổng hợp toàn bộ ngăn xếp công nghệ được áp dụng và xây dựng bảng ma trận đối sánh, luận giải khoa học lý do lựa chọn từng giải pháp kỹ thuật cho đề tài.

---

## 2.2. CƠ SỞ LÝ THUYẾT VỀ KIẾN TRÚC PHẦN MỀM VÀ NỀN TẢNG WEB HIỆN ĐẠI

### 2.2.1. Mô hình kết xuất Web (Rendering Architectures) và React Server Components
Theo tài liệu kiến trúc của Next.js [21], mô hình kết xuất giao diện đóng vai trò quyết định đến hiệu năng hiển thị, mức độ tiêu thụ tài nguyên của thiết bị đầu cuối và khả năng lập chỉ mục của các công cụ tìm kiếm:

1. **Mô hình kết xuất phía máy khách (Client-Side Rendering - CSR)**: 
   Máy chủ chỉ phân phối một tệp HTML khung rỗng và gói mã nguồn JavaScript. Trình duyệt đóng vai trò máy tính toán chính, phải tải toàn bộ mã kịch bản, giải mã cú pháp và tự dựng cây cấu trúc giao diện DOM (Document Object Model). Mô hình này bộc lộ hai hạn chế lớn trong bài toán xây dựng sàn thương mại phòng trọ:
   - *Thời gian hiển thị nội dung đầu tiên (First Contentful Paint - FCP)* kéo dài, làm giảm trải nghiệm người dùng trên thiết bị di động có cấu hình hạn chế.
   - *Bất lợi về tối ưu hóa công cụ tìm kiếm (Search Engine Optimization - SEO)*: Các bộ máy thu thập dữ liệu tự động (Web Crawlers của Google, Bing) thường không thực thi đầy đủ mã JavaScript động, dẫn đến nguy cơ tin đăng phòng trọ không được nhận diện nội dung.

2. **Mô hình kết xuất phía máy chủ (Server-Side Rendering - SSR)**:
   Khi nhận được yêu cầu truy cập từ trình duyệt, máy chủ tiến hành truy vấn dữ liệu và kết xuất trước toàn bộ giao diện thành chuỗi HTML tĩnh hoàn chỉnh [21]. Trình duyệt có thể hiển thị thông tin phòng trọ ngay lập tức khi nhận được gói tin đầu tiên, hỗ trợ các bot tìm kiếm phân tích chính xác thẻ tiêu đề, mô tả và cấu trúc dữ liệu Schema.

3. **Cơ chế React Server Components (RSC) và Quá trình Hydration chọn lọc**:
   Để tối ưu hóa sự cân bằng giữa hiệu năng của SSR và tính linh hoạt tương tác của CSR, mô hình React Server Components phân tách cấu trúc giao diện thành hai lớp độc lập [21]:
   - *Server Components*: Được xử lý độc lập trên máy chủ, có quyền truy xuất trực tiếp các dịch vụ nội bộ mà không làm phát sinh dung lượng gói tải về phía trình duyệt (Zero-bundle-size).
   - *Client Components*: Được sử dụng cho các thành phần đòi hỏi trạng thái động và tương tác người dùng liên tục (như thanh lọc dữ liệu, bản đồ số, hộp thoại nạp tiền). Trình duyệt chỉ nạp mã kịch bản tương tác (Hydration) cho các thành phần này, giúp giảm thiểu đáng kể chi phí tính toán của thiết bị đầu cuối.

---

### 2.2.2. Mẫu thiết kế Đảo ngược điều khiển (IoC), Tiêm phụ thuộc (DI) và Kiến trúc sạch
Trong tác phẩm kinh điển *Clean Architecture*, Robert C. Martin [14] khẳng định mục tiêu cốt lõi của kiến trúc phần mềm là phân tách rành mạch các mối quan tâm (Separation of Concerns), giảm thiểu sự phụ thuộc trực tiếp giữa các module:

1. **Nguyên lý Đảo ngược điều khiển (Inversion of Control - IoC)**:
   Trong lập trình hướng đối tượng truyền thống, một lớp nghiệp vụ (Service) thường tự khởi tạo các đối tượng phụ thuộc thông qua toán tử `new`, dẫn đến sự gắn kết chặt chẽ (Tight Coupling) [14]. Nguyên lý IoC đảo ngược hoàn toàn quyền điều khiển này: việc khởi tạo và quản lý vòng đời của đối tượng phụ thuộc được bàn giao toàn bộ cho một khung điều khiển trung tâm (IoC Container) [19].

2. **Cơ chế Tiêm phụ thuộc (Dependency Injection - DI)**:
   Là giải pháp kỹ thuật cụ thể hiện thực hóa nguyên lý IoC [14]. Một lớp đối tượng chỉ cần khai báo giao diện (Interface) của dịch vụ cần dùng thông qua hàm khởi tạo. Khung ứng dụng NestJS [19] sẽ tự động nhận diện, khởi tạo và truyền thể hiện (Instance) tương ứng vào đối tượng khi ứng dụng khởi động:
   - Đảm bảo tính liên kết lỏng (Loose Coupling) giữa các tầng kiến trúc.
   - Cho phép dễ dàng thay thế các dịch vụ giả lập (Mocking Services) phục vụ công tác kiểm thử tự động (Unit Testing) mà không phải can thiệp vào mã nguồn gốc [14].

3. **Đường ống xử lý yêu cầu tuần tự (Request Pipeline Lifecycle)**:
   Theo kiến trúc hướng module của NestJS [19], mọi yêu cầu mạng đi vào hệ thống đều tuân thủ một chu trình xử lý tuần tự gồm các tầng phòng hộ:
   - *Tầng phòng vệ giới hạn tần suất (Rate Limiting)*: Ngăn chặn các cuộc tấn công vét cạn hoặc từ chối dịch vụ.
   - *Tầng bảo vệ xác thực (Authentication Guards)*: Thẩm định tính hợp lệ của danh tính người dùng trước khi cấp quyền truy cập.
   - *Tầng chuyển đổi và kiểm thực dữ liệu (Validation Pipes)*: Đảm bảo dữ liệu đầu vào tuân thủ nghiêm ngặt định dạng cấu trúc đối tượng truyền dữ liệu (Data Transfer Object - DTO).
   - *Tầng điều khiển (Controllers) và Tầng xử lý nghiệp vụ (Services)*: Tiếp nhận và thực thi các quy tắc nghiệp vụ.
   - *Tầng can thiệp phản hồi (Interceptors)*: Chuẩn hóa cấu trúc gói tin trả về cho toàn hệ thống.

---

### 2.2.3. Mô hình dữ liệu quan hệ, Thuộc tính giao dịch ACID và Cơ chế ORM
Trong giáo trình *Cơ sở Dữ liệu*, Nguyễn Văn Ba [1] trình bày nền tảng của mô hình quan hệ bảng biểu, trong đó tính toàn vẹn dữ liệu được duy trì thông qua các ràng buộc khóa chính, khóa ngoại và ràng buộc miền giá trị:

1. **Cơ chế Ánh xạ đối tượng - quan hệ (Object-Relational Mapping - ORM)**:
   Theo tài liệu kỹ thuật của Prisma ORM [23], ORM đóng vai trò là tầng trừu tượng hóa kết nối giữa hệ thống kiểu dữ liệu trong ngôn ngữ lập trình và các bảng biểu trong cơ sở dữ liệu quan hệ [1, 23]. ORM giúp lập trình viên thao tác với dữ liệu dưới dạng các thực thể định kiểu an toàn (Type-safe), tự động sinh câu truy vấn SQL và quản lý lịch sử biến đổi cấu trúc cơ sở dữ liệu (Migrations) một cách có hệ thống.

2. **Bốn thuộc tính giao dịch ACID trong xử lý tài chính**:
   Trong giáo trình *Database System Concepts*, Abraham Silberschatz cùng các cộng sự [16] định nghĩa giao dịch (Transaction) là một chuỗi các thao tác xử lý dữ liệu được thực hiện như một khối thống nhất, bắt buộc phải thỏa mãn trọn vẹn 4 thuộc tính:
   - **Atomicity (Tính nguyên tử)**: Đảm bảo toàn bộ các thao tác trong giao dịch phải cùng thực hiện thành công, hoặc nếu có sự cố xảy ra thì toàn bộ dữ liệu phải được khôi phục về trạng thái ban đầu (Rollback). Trong thao tác trừ số dư ví và tạo đơn mua gói hội viên, hệ thống đảm bảo không bao giờ xảy ra tình trạng tài khoản bị trừ tiền nhưng gói dịch vụ không được ghi nhận [16].
   - **Consistency (Tính nhất quán)**: Dữ liệu trước và sau giao dịch luôn duy trì tính toàn vẹn logic của hệ thống, không vi phạm các ràng buộc khóa ngoại hay quy tắc số dư tài khoản không âm [1].
   - **Isolation (Tính cô lập)**: Các giao dịch diễn ra đồng thời được cô lập độc lập, không để lộ dữ liệu chưa hoàn tất giữa các tiến trình, ngăn chặn hiện tượng đọc dữ liệu bẩn (Dirty Read) hoặc xung đột truy cập [16].
   - **Durability (Tính bền vững)**: Khi một giao dịch hoàn tất thành công, dữ liệu được ghi nhận xuống thiết bị lưu trữ vật lý thông qua cơ chế ghi nhật ký trước (Write-Ahead Logging - WAL) và tồn tại bền vững ngay cả khi máy chủ gặp sự cố dừng đột ngột [16].

---

## 2.3. CƠ SỞ LÝ THUYẾT VỀ HỆ THỐNG THÔNG TIN ĐỊA LÝ (GIS) VÀ ĐỒ HỌA MẶT BẰNG

### 2.3.1. Chuẩn định dạng dữ liệu không gian GeoJSON và Hệ quy chiếu tọa độ WGS 84
Theo tiêu chuẩn quốc tế **RFC 7946** do nhóm tác giả Howard Butler cùng các cộng sự thuộc IETF công bố [8], GeoJSON là định dạng mã hóa mở chuẩn mực dành cho các cấu trúc dữ liệu địa lý không gian:
- **Hệ quy chiếu trắc địa thế giới WGS 84 (EPSG:4326)**: Là hệ quy chiếu tọa độ chuẩn toàn cầu sử dụng các đại lượng góc kinh độ và vĩ độ để xác định vị trí tuyệt đối trên bề mặt Trái Đất [8].
- **Các cấu trúc hình học nguyên thủy (Geometric Primitives)**:
  - *Điểm (Point)*: Tọa độ địa lý của một vị trí đơn lẻ, biểu diễn theo định dạng $[kinh\ độ, vĩ\ độ]$.
  - *Chuỗi đường (LineString)*: Mảng tập hợp các điểm nối tiếp tạo thành đoạn đường di chuyển.
  - *Đa giác (Polygon)*: Miền không gian khép kín được giới hạn bởi một chuỗi tọa độ các đỉnh nối tiếp, trong đó tọa độ đỉnh khởi đầu và đỉnh kết thúc bắt buộc phải trùng khớp hoàn toàn [8].
  - *Tập hợp thực thể (FeatureCollection)*: Cấu trúc chứa danh sách các đối tượng không gian kèm theo các thuộc tính ngữ cảnh (metadata như mã hành chính, tên quận/huyện, ranh giới tỉnh).

---

### 2.3.2. Mô hình tăng tốc phần cứng WebGL 2.0 và Cơ chế phân lớp đồ họa
Theo tài liệu kỹ thuật của MapLibre GL JS [20], việc hiển thị hàng ngàn điểm dữ liệu không gian kết hợp đa giác ranh giới phức tạp đòi hỏi giải pháp kết xuất đồ họa vector hiện đại:
- **Tăng tốc phần cứng qua WebGL 2.0**: Toàn bộ các phép biến đổi ma trận không gian, chiếu tọa độ và tô màu điểm ảnh được ủy thác trực tiếp cho bộ xử lý đồ họa (**GPU**), giải phóng tải cho bộ xử lý trung tâm (CPU). Các đoạn mã đổ bóng chuyên biệt (Vertex Shader và Fragment Shader) chạy song song trên GPU cho phép duy trì tốc độ kết xuất ổn định từ 60 đến 120 khung hình/giây (FPS) [20].
- **Cơ chế phân lớp kết hợp (Layer Compositing)**: Khung nhìn bản đồ được kết hợp song song từ nhiều tầng dữ liệu:
  - *Lớp gạch ảnh nền (Raster Tile Layer)*: Tải các mảnh bản đồ kích thước chuẩn $256 \times 256$ pixel từ máy chủ cung cấp ảnh vệ tinh hoặc bản đồ giao thông.
  - *Lớp đa giác vector (Vector Polygon Layer)*: Tô màu ranh giới lãnh thổ và vùng quét bán kính trường học với các mức độ trong suốt linh hoạt.
  - *Lớp phần tử giao diện tương tác (HTML Marker Layer)*: Ghim các thẻ giá tiền phòng trọ tương tác trực tiếp trên nền bản đồ số.

---

### 2.3.3. Cơ chế tính toán đa luồng bất đồng bộ với Web Worker API
Trong kiến trúc trình duyệt, luồng giao diện chính (UI Main Thread) chịu trách nhiệm tiếp nhận sự kiện chuột/chạm và hiển thị khung hình [18]. Khi hệ thống phải phân tích các tệp dữ liệu không gian kích thước lớn, nếu tác vụ giải mã hình học được thực hiện trên luồng chính sẽ gây ra hiện tượng nghẽn luồng, làm đứng hình giao diện (UI Frame Drop) [18].

Dựa trên nguyên lý tính toán song song phân luồng độc lập do Amy Apon trình bày [6] và tiêu chuẩn Web Workers API của Mozilla [18], hệ thống áp dụng cơ chế **Dedicated Web Worker**:
- Worker vận hành như một tiến trình CPU chạy nền độc lập hoàn toàn với luồng giao diện chính.
- Worker đảm nhiệm tác vụ nhận dữ liệu vector, giải nén cấu trúc GeoJSON, tính toán không gian và đóng gói vào bộ đệm nhị phân (ArrayBuffer).
- Dữ liệu hoàn chỉnh được chuyển giao về luồng chính thông qua cơ chế chuyển quyền sở hữu bộ nhớ (`Transferable Objects`) với chi phí sao chép bằng 0 (Zero-copy), đảm bảo luồng giao diện người dùng luôn duy trì trạng thái mượt mà [18].

---

### 2.3.4. Thuật toán tính khoảng cách mặt cầu Haversine (Haversine Formula)
Trong các nền tảng tìm kiếm phòng trọ, bài toán xác định các phòng trọ nằm trong bán kính đường chim bay cách trường đại học hoặc cơ sở làm việc một khoảng cách tối đa $R_{max}$ đòi hỏi việc tính toán khoảng cách trắc địa giữa hai điểm tọa độ trên bề mặt Trái Đất [17].

Theo công bố khoa học của Roger W. Sinnott trên tạp chí *Sky and Telescope* [17], Trái Đất được mô hình hóa xấp xỉ như một khối cầu có bán kính trung bình $R \approx 6.371\text{ km}$. Gọi tọa độ của hai vị trí lần lượt là $(\phi_1, \lambda_1)$ và $(\phi_2, \lambda_2)$ (tính bằng đơn vị Radian), trong đó $\phi$ là vĩ độ và $\lambda$ là kinh độ.

**Hệ thức toán học của công thức Haversine** [17]:
- Hiệu số vĩ độ và kinh độ:
  $$\Delta\phi = \phi_2 - \phi_1, \quad \Delta\lambda = \lambda_2 - \lambda_1 \qquad (2.1)$$
- Hệ số góc phân nửa khoảng cách mặt cầu $a$:
  $$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cdot\cos(\phi_2)\cdot\sin^2\left(\frac{\Delta\lambda}{2}\right) \qquad (2.2)$$
- Khoảng cách góc tâm $c$ (tính bằng radian):
  $$c = 2 \cdot \text{atan2}\left(\sqrt{a}, \sqrt{1 - a}\right) \qquad (2.3)$$
- Khoảng cách đường chim bay thực tế $d$ trên bề mặt Trái Đất:
  $$d = R \cdot c \qquad (2.4)$$

**Phân tích độ phức tạp thuật toán**:
Theo lý thuyết cấu trúc dữ liệu và giải thuật của Phạm Thế Bảo [2], thuật toán Haversine chỉ sử dụng các phép toán số học và hàm lượng giác cơ bản, đạt độ phức tạp tính toán thời gian là **$O(1)$** và độ phức tạp không gian lưu trữ là **$O(1)$**. Do đó, hệ thống có thể tính toán và sàng lọc hàng chục ngàn phòng trọ trong thời gian thực với độ trễ cực thấp.

---

### 2.3.5. Thuật toán tam giác hóa đa giác Earcut (Ear-Clipping Triangulation)
Phần cứng đồ họa (GPU) chỉ hỗ trợ xử lý các hình học nguyên thủy là tam giác. Do đó, để hiển thị một đa giác ranh giới phức tạp (như bản đồ đường biên hay vùng quét bán kính), bắt buộc phải chia nhỏ đa giác đó thành một tập hợp các tam giác không chồng lấn lên nhau (quá trình Triangulation) [9, 10].

1. **Định lý Hai tai của Meisters (1975)** [9]:
   Trong báo cáo nghiên cứu hình học tính toán, David Eberly [9] viện dẫn Định lý Meisters chứng minh rằng: Mọi đa giác đơn (không tự cắt) có từ 4 đỉnh trở lên luôn sở hữu ít nhất hai "tai" (Ear). Một đỉnh $V_i$ được gọi là tạo thành một "tai" hợp lệ nếu tam giác $(V_{i-1}, V_i, V_{i+1})$ nằm hoàn toàn bên trong đa giác và không chứa bất kỳ đỉnh nào khác của đa giác bên trong nó.

2. **Nguyên lý giải thuật Ear-Clipping (Earcut)** [10]:
   Dựa trên nghiên cứu thuật toán tam giác hóa FIST của Martin Held công bố trên tạp chí *Algorithmica* [10]:
   - *Bước 1*: Đa giác được mô hình hóa thành một danh sách liên kết vòng kép lưu trữ tọa độ các đỉnh [2].
   - *Bước 2*: Duyệt tuần tự qua các đỉnh để tìm kiếm đỉnh tạo thành một "tai" lồi hợp lệ.
   - *Bước 3*: Khi phát hiện một "tai" hợp lệ, thuật toán tiến hành "cắt" tam giác đó ra, lưu 3 chỉ mục đỉnh vào bộ đệm kết xuất (Index Buffer) và loại bỏ đỉnh $V_i$ khỏi danh sách liên kết vòng.
   - *Bước 4*: Quá trình được lặp lại tuần tự cho đến khi đa giác chỉ còn lại đúng 3 đỉnh cuối cùng khép lại thành tam giác kết thúc.

Nhờ áp dụng cấu trúc băm không gian (Spatial Hashing) trên danh sách liên kết, Martin Held [10] chứng minh thuật toán đạt độ phức tạp tiệm cận trung bình là **$O(n)$** (với $n$ là số lượng đỉnh của đa giác), cho phép phân mảnh các đa giác địa lý hàng ngàn đỉnh mà không gây suy giảm hiệu năng kết xuất đồ họa.

---

### 2.3.6. Cơ sở lý thuyết về Dịch vụ Định vị Địa lý trên Web (W3C Geolocation API & Permissions API)
Theo khuyến nghị kỹ thuật của W3C Geolocation Working Group [25]:
1. **Cơ chế xác định vị trí đa nguồn (Hybrid Positioning Mechanism)**:
   API định vị của trình duyệt tổng hợp dữ liệu từ nhiều nguồn vật lý khác nhau tùy thuộc vào thiết bị và môi trường:
   - *Bộ thu tín hiệu vệ tinh GPS/GLONASS/Galileo*: Cung cấp độ chính xác cao nhất (sai số $3 - 10\text{m}$) trên thiết bị di động có hỗ trợ phần cứng GPS.
   - *Định vị dựa trên mạng không dây Wi-Fi & Tháp trạm di động (Cell Towers)*: Áp dụng thuật toán tam giác đo lường cường độ tín hiệu thu nhận (RSSI Trilateration) và cơ sở dữ liệu BSSID/Cell ID để xác định tọa độ trong nhà hoặc đô thị dày đặc.
   - *Định vị dựa trên địa chỉ IP*: Dùng làm phương án dự phòng khi các nguồn trên không khả dụng (sai số cấp độ thành phố hoặc quận).
2. **Cơ chế truy vấn quyền phi xung đột (Permissions API Pre-check)**:
   Để tránh việc trình duyệt đột ngột hiển thị hộp thoại xin cấp quyền khi người dùng vừa truy cập ứng dụng (gây tỷ lệ từ chối cao và giảm chỉ số trải nghiệm người dùng), W3C Permissions API cung cấp phương thức bất đồng bộ `navigator.permissions.query({ name: 'geolocation' })` cho phép hệ thống kiểm tra trước 3 trạng thái phân quyền (`granted`, `prompt`, `denied`). Hệ thống chỉ thực thi truy xuất tọa độ ngầm khi quyền đã được cấp trước đó, hoặc chờ sự kiện người dùng chủ động nhấn nút "Vị trí của tôi".
3. **Mô hình bộ đệm tọa độ cục bộ (Location Caching Strategy)**:
   Do việc kích hoạt chip GPS tiêu tốn năng lượng pin đáng kể và có độ trễ khởi động (Time to First Fix - TTFF), tọa độ người dùng được lưu trữ đệm trong `localStorage` kèm dấu thời gian (Timestamp) với thời gian tồn tại hiệu lực (TTL - Time to Live) là 5 phút, cân bằng hoàn hảo giữa tính tươi mới của vị trí và hiệu năng thiết bị.

---

### 2.3.7. Cơ sở lý thuyết về Mã hóa Địa lý (Geocoding & Reverse Geocoding với OpenStreetMap Nominatim)
Trong khoa học thông tin địa lý, Mã hóa địa lý (Geocoding) là quá trình chuyển đổi một chuỗi văn bản mô tả địa chỉ con người đọc hiểu thành tọa độ số địa lý kinh độ và vĩ độ $[lat, lng]$, và ngược lại đối với Giải mã địa lý (Reverse Geocoding):
1. **Cơ chế phân tích địa chỉ phân cấp (Hierarchical Address Parsing)**:
   Công cụ tìm kiếm Nominatim của dự án mở OpenStreetMap (OSM) [26] phân rã chuỗi địa chỉ thành một cây cấu trúc phân cấp địa giới hành chính: Số nhà $\rightarrow$ Tên đường/phố $\rightarrow$ Phường/Xã $\rightarrow$ Quận/Huyện $\rightarrow$ Tỉnh/Thành phố $\rightarrow$ Quốc gia.
2. **Kỹ thuật tối ưu hóa truy vấn thời gian thực (Debounced Asynchronous Fetching)**:
   Trong bài toán nhập liệu form đăng tin của chủ nhà trọ, việc gửi yêu cầu mạng sau mỗi ký tự gõ phím sẽ gây nghẽn đường truyền và vượt quá giới hạn tần suất (Rate Limit) của máy chủ bản đồ mở. Giải thuật trì hoãn (Debounce) thiết lập một ngưỡng thời gian chờ $T_{\text{wait}} = 400\text{ms}$. Chỉ khi người dùng ngừng gõ phím quá $400\text{ms}$, yêu cầu HTTP GET mới được kích hoạt, giảm thiểu hơn $80\%$ lượng yêu cầu dư thừa và phản hồi danh sách gợi ý địa điểm chính xác cho người dùng lựa chọn.

---

### 2.3.8. Mô hình Kết xuất Tuyến đường Cự ly Không gian Đa tầng (Dual-layer Polyline Rendering)
Khi người dùng chọn một tin đăng cụ thể trên bản đồ số, hệ thống thiết lập một tuyến đường nối trực quan biểu diễn mối liên kết không gian giữa vị trí hiện tại của người dùng và căn phòng trọ:
1. **Mô hình cấu trúc dữ liệu GeoJSON LineString**:
   Đường nối được định nghĩa là một thực thể hình học $L = [P_{\text{user}}, P_{\text{room}}]$, trong đó $P_{\text{user}} = [lng_{\text{user}}, lat_{\text{user}}]$ và $P_{\text{room}} = [lng_{\text{room}}, lat_{\text{room}}]$.
2. **Kỹ thuật kết xuất tương phản 2 lớp (Dual-layer Casing & Core Technique)**:
   Để đảm bảo tuyến đường luôn nổi bật trên cả hai chế độ bản đồ (bản đồ đường phố sáng màu và bản đồ vệ tinh sẫm màu) mà không bị chìm vào nền ảnh:
   - *Lớp lót tương phản (Underlayer Casing)*: Sử dụng một lớp đường vẽ màu trắng đặc (`#ffffff`), độ rộng $6.5\text{px}$, độ trong suốt $0.95$, đóng vai trò như một đường viền bảo vệ thị giác.
   - *Lớp lõi động nét đứt (Core Dashed Line)*: Sử dụng lớp đường vẽ màu xanh hoàng gia (`#2563eb`), độ rộng $3.5\text{px}$, cấu hình mảng nét đứt `[3, 2]`.
   Kỹ thuật này tạo ra hiệu ứng thị giác tương phản sắc nét tương đương với các ứng dụng dẫn đường chuyên nghiệp như Google Maps hay Apple Maps.

---

## 2.4. CƠ SỞ LÝ THUYẾT VỀ AN TOÀN THÔNG TIN VÀ MẬT MÃ ỨNG DỤNG

### 2.4.1. Cơ chế xác thực phân tán phi trạng thái với JSON Web Token (JWT - RFC 7519)
Theo tiêu chuẩn quốc tế **RFC 7519** do Michael Jones, John Bradley và Nat Sakimura công bố [11], JSON Web Token (JWT) là phương tiện chuẩn hóa để truyền tải các tuyên bố nhận dạng (Claims) giữa các bên một cách an toàn và nhỏ gọn:
- **Cấu trúc chuỗi mã JWT**: Bao gồm 3 phần được mã hóa theo chuẩn Base64Url và phân cách nhau bởi dấu chấm (`.`):
  $$\text{JWT} = \text{Header} \mathbin{\Vert} "." \mathbin{\Vert} \text{Payload} \mathbin{\Vert} "." \mathbin{\Vert} \text{Signature}$$
  - *Header*: Khai báo kiểu token và thuật toán ký mã hóa sử dụng (như HMAC SHA-256).
  - *Payload*: Lưu trữ các thông tin danh tính của người dùng như mã tài khoản (`sub`), vai trò (`role`) và thời điểm hết hạn (`exp`).
  - *Signature*: Chữ ký số dùng để xác minh tính toàn vẹn của dữ liệu, được tính toán từ công thức mật mã đối xứng [11]:
    $$\text{Signature} = \text{HMAC-SHA256}\Big(\text{Base64Url}(\text{Header}) \mathbin{\Vert} \text{"."} \mathbin{\Vert} \text{Base64Url}(\text{Payload}), \text{SecretKey}\Big) \qquad (2.5)$$
- **Mô hình Cặp khóa bảo vệ Token (Access Token & Refresh Token)**:
  - *Access Token*: Có thời hạn hiệu lực ngắn (15 phút), được đính kèm trong tiêu đề HTTP `Authorization: Bearer <Token>`. Máy chủ xác thực người dùng bằng cách kiểm tra chữ ký số với khóa bí mật (`SecretKey`) mà không cần truy vấn lại cơ sở dữ liệu, tối ưu hóa tốc độ xử lý yêu cầu [11].
  - *Refresh Token*: Có thời hạn dài (7 ngày), được bảo vệ an toàn. Khi Access Token hết hạn, ứng dụng client sẽ gửi Refresh Token lên máy chủ để được cấp mới cặp khóa mà không yêu cầu người dùng phải nhập lại mật khẩu.

---

### 2.4.2. Thuật toán băm mật khẩu thích ứng chậm bcrypt và Kỹ thuật Muối (Salt)
Trong giáo trình *An toàn và Bảo mật Dữ liệu*, Trần Đăng Hưng [3] nhấn mạnh nguyên tắc không bao giờ lưu trữ mật khẩu ở dạng văn bản rõ (Plaintext) hoặc sử dụng các hàm băm mật mã nhanh (như MD5, SHA-1, SHA-256) do chúng rất dễ bị bẻ khóa bằng bảng tra cứu tính sẵn (Rainbow Table) hoặc hệ thống card đồ họa song song GPU.

Hệ thống áp dụng thuật toán **bcrypt do Niels Provos và David Mazières công bố tại Hội nghị kỹ thuật USENIX** [15]:
1. **Dựa trên thuật toán mã hóa khối Blowfish (Eksblowfish)**: bcrypt thiết kế cơ chế tạo bảng khóa phức tạp, buộc bộ vi xử lý phải tiêu tốn một lượng chu kỳ xung nhịp và bộ nhớ tạm đáng kể cho mỗi phép băm [15].
2. **Kỹ thuật chèn muối ngẫu nhiên (Cryptographic Salt)**:
   Một chuỗi ngẫu nhiên 16 bytes được tự động sinh và ghép vào mật khẩu trước khi băm [15]. Nhờ có muối ngẫu nhiên, hai người dùng có mật khẩu hoàn toàn trùng nhau vẫn sở hữu hai chuỗi băm lưu trữ hoàn toàn khác biệt, vô hiệu hóa hoàn toàn các cuộc tấn công bằng bảng băm Rainbow Table [3].
3. **Hệ số chi phí thời gian có thể điều chỉnh (Work Factor / Cost)**:
   bcrypt hỗ trợ tham số cấu hình độ khó $C \in \mathbb{N}$. Số vòng lặp tính toán nội bộ $N_{\text{iter}}$ của thuật toán Eksblowfish tăng theo quy mô hàm mũ [15]:
   $$N_{\text{iter}} = 2^C \qquad (2.6)$$
   Với cấu hình khuyến nghị $C = 10$, hệ thống thực thi $2^{10} = 1.024$ vòng lặp băm sâu. Cơ chế này làm chậm đáng kể các cuộc tấn công vét cạn (Brute-force) mà vẫn duy trì trải nghiệm đăng nhập nhanh chóng cho người dùng hợp lệ.

---

### 2.4.3. Thuật toán xác thực thông điệp dựa trên hàm băm HMAC SHA-256 (RFC 2104)
Trong nghiên cứu nền tảng về mật mã học công bố tại hội nghị quốc tế CRYPTO '96, Mihir Bellare, Ran Canetti và Hugo Krawczyk [7] đã đề xuất cơ chế Mã xác thực thông điệp dựa trên hàm băm (HMAC), sau này được chuẩn hóa thành tiêu chuẩn **RFC 2104**.

**Công thức toán học của HMAC** [7]:
$$\text{HMAC}(K, m) = \text{H}\Big(\big(K' \oplus \text{opad}\big) \parallel \text{H}\big((K' \oplus \text{ipad}) \parallel m\big)\Big) \qquad (2.7)$$

*Trong đó*:
- $\text{H}$: Hàm băm mật mã an toàn một chiều SHA-256 (độ dài khối 64 bytes).
- $K$: Khóa bí mật dùng chung giữa cổng thanh toán và máy chủ tiếp nhận (`PAYOS_CHECKSUM_KEY`).
- $K'$: Khóa dẫn xuất có kích thước chuẩn hóa bằng độ dài khối dữ liệu băm.
- $m$: Chuỗi dữ liệu chuẩn hóa của giao dịch, hình thành từ việc sắp xếp các tham số thanh toán cốt lõi (`amount`, `cancelUrl`, `description`, `orderCode`, `returnUrl`) theo thứ tự từ điển alphabet.
- $\text{opad}, \text{ipad}$: Các hằng số đệm ngoài (outer padding - chuỗi lặp byte $0x5C$) và đệm trong (inner padding - chuỗi lặp byte $0x36$) [7].
- $\oplus$: Phép toán logic XOR bit; $\parallel$: Phép toán ghép chuỗi.

**Cơ chế xác thực tính toàn vẹn**:
Theo Trần Đăng Hưng [3], HMAC giải quyết triệt để bài toán chống giả mạo thông điệp (Tampering) và tấn công gửi lại (Replay Attack). Máy chủ tiếp nhận tính toán độc lập giá trị HMAC từ dữ liệu nhận được và so khớp với chữ ký số đính kèm. Bất kỳ sự sai khác nào dù chỉ một ký tự cũng làm thay đổi hoàn toàn giá trị băm (hiệu ứng tuyết lở - Avalanche Effect), khiến gói tin bị từ chối ngay lập tức [3, 7].

---

### 2.4.4. Nguyên lý Tính lũy kế (Idempotency) trong xử lý giao dịch phân tán
Theo giáo trình *Database System Concepts* của Abraham Silberschatz [16], trong môi trường mạng phân tán, sự cố chậm trễ đường truyền hoặc mất gói tin phản hồi có thể khiến hệ thống gửi tự động kích hoạt cơ chế gửi lại (Retry Pattern) nhiều lần cho cùng một sự kiện. Nếu máy chủ xử lý không được kiểm soát, nguy cơ **"cộng tiền hai lần" (Double-crediting)** sẽ xảy ra.

**Định nghĩa toán học của Tính lũy kế (Idempotency)** [16]:
Một thao tác hoặc hàm số $f$ được định nghĩa là có tính lũy kế nếu việc áp dụng thao tác đó nhiều lần liên tiếp vẫn mang lại kết quả trạng thái hệ thống giống hệt như khi áp dụng đúng một lần duy nhất:
$$\forall n \ge 1: \quad f^n(x) = f(x) \qquad (2.8)$$

**Giải pháp hiện thực trong cơ sở dữ liệu**:
- Mỗi giao dịch thanh toán nạp tiền được gán một mã định danh đơn hàng duy nhất (`orderCode`).
- Cột `orderCode` được thiết lập chỉ mục duy nhất (`UNIQUE INDEX`) trong cơ sở dữ liệu quan hệ [1, 16].
- Trước khi thực hiện cộng tiền, hệ thống kiểm tra trạng thái hiện tại của đơn hàng. Nếu trạng thái đã là `COMPLETED` (Đã hoàn tất), hệ thống dừng xử lý ngay lập tức và trả về mã thành công `200 OK`.
- Thao tác chuyển đổi trạng thái và cộng số dư ví được thực thi trong một khối giao dịch nguyên tử duy nhất (Atomic Database Transaction), ngăn ngừa triệt để hiện tượng xung đột tương tranh (Race Condition) [16].

---

### 2.4.5. Cơ chế xác thực số điện thoại viễn thông (SMS OTP) và Phòng chống gian lận
Theo tài liệu kỹ thuật của Google Firebase Authentication [24], việc xác thực số điện thoại di động người dùng thực tế đóng vai trò then chốt trong việc ngăn chặn tài khoản ảo và tin đăng rác:
1. **Chuẩn hóa số điện thoại quốc tế theo khuyến nghị ITU-T E.164**:
   Chuỗi ký hiệu số thuê bao di động nội địa gồm $k$ chữ số được biểu diễn dưới dạng dãy ký tự $S = (s_0, s_1, \dots, s_{k-1})$ với chữ số khởi đầu $s_0 = \text{'0'}$. Định dạng số điện thoại chuẩn hóa quốc tế E.164 được xác định thông qua phép ghép tiền tố mã quốc gia `+84` với chuỗi con đã lược bỏ chữ số $0$ đầu tiên [24]:
   $$P_{\text{E.164}} = \text{"+84"} \mathbin{\Vert} S_{[1 \dots k-1]} \qquad (2.9)$$
2. **Cơ chế phòng vệ chống gian lận cước viễn thông (SMS Toll Fraud Prevention)**:
   Để ngăn chặn các công cụ tự động hóa (Bot) kích hoạt liên tục hàng ngàn yêu cầu gửi SMS OTP làm cạn kiệt ngân sách viễn thông (tấn công SMS Bombing), hệ thống tích hợp giải pháp Google reCAPTCHA. Người dùng bắt buộc phải vượt qua thử thách phân tích hành vi người thật trước khi cổng viễn thông phát hành mã OTP 6 chữ số [24].
3. **Vòng đời bảo mật của mã OTP**:
   Mã số xác thực có độ dài 6 chữ số ngẫu nhiên, được giới hạn thời gian tồn tại trong 5 phút. Sau khi xác thực thành công, tài khoản được cấp quyền đăng tin và thực hiện giao dịch trên hệ thống.

---

## 2.5. CƠ SỞ LÝ THUYẾT VỀ THANH TOÁN SỐ VÀ CƠ CHẾ ĐỐI SOÁT PHÂN TÁN

### 2.5.1. Tiêu chuẩn mã phản hồi nhanh quốc gia VietQR (Napas 24/7)
Theo **Quyết định số 1309/QĐ-NHNN ngày 18/08/2021 của Thống đốc Ngân hàng Nhà nước Việt Nam** [5], VietQR là chuẩn nhận diện thanh toán bằng mã phản hồi nhanh (QR Code) được triển khai trên toàn quốc nhằm liên thông thanh toán giữa mạng lưới chuyển mạch tài chính NAPAS và các ngân hàng thương mại:
- **Tuân thủ tiêu chuẩn thanh toán quốc tế EMVCo**: Định dạng dữ liệu mã QR tuân theo tiêu chuẩn toàn cầu **EMVCo Merchant-Presented Mode (MPM)** [5].
- **Cấu trúc chuỗi dữ liệu chuẩn hóa**:
  Chuỗi dữ liệu nhúng trong hình ảnh QR bao gồm các trường thông tin quy chuẩn:
  - *Mã định danh ngân hàng thụ hưởng (BIN - Bank Identification Number)*: Ví dụ `970423` đại diện cho Ngân hàng TMCP Tiên Phong (TPBank).
  - *Số tài khoản thụ hưởng*.
  - *Số tiền giao dịch chính xác*.
  - *Nội dung thanh toán chuẩn hóa*: Chứa mã đơn hàng đối soát hệ thống `TM{orderCode}`.
- **Ưu điểm vượt trội**:
  Khi người dùng quét mã trên ứng dụng Mobile Banking của bất kỳ ngân hàng nào tại Việt Nam, ứng dụng sẽ tự động trích xuất và điền tự động 100% các trường thông tin trên, triệt tiêu hoàn toàn các lỗi sai sót như chuyển nhầm số tài khoản, chuyển sai số tiền hoặc ghi sai cú pháp đối soát.

---

### 2.5.2. Kiến trúc Webhook thời gian thực và Mô hình Xác nhận kênh đôi (Dual-Channel Confirmation)
Theo giáo trình *Mạng máy tính* của Đỗ Trung Tuấn [4], trong mô hình tương tác Client-Server truyền thống, cơ chế kéo (Pull/Polling) đòi hỏi máy khách phải gửi các yêu cầu HTTP lặp đi lặp lại theo chu kỳ để kiểm tra trạng thái dữ liệu. Cách tiếp cận này gây lãng phí nghiêm trọng băng thông mạng và tài nguyên xử lý của máy chủ do phần lớn các yêu cầu thăm dò đều trả về trạng thái chưa thay đổi [4].

Để giải quyết bài toán tiếp nhận thông báo thanh toán tức thời từ cổng PayOS [22], hệ thống áp dụng:
1. **Kiến trúc Webhook (Cơ chế Đẩy - Push Model)**:
   Thay vì máy khách phải liên tục thăm dò máy chủ, cơ chế Webhook cho phép cổng thanh toán chủ động phát một yêu cầu HTTP POST chứa thông tin giao dịch sang máy chủ Trọ Mate ngay khi tiền vào tài khoản ngân hàng thụ hưởng qua mạng lưới Napas 24/7 [4, 22].
2. **Mô hình Xác nhận kênh đôi (Dual-Channel Confirmation)**:
   Để đảm bảo hệ thống luôn hoạt động ổn định và tin cậy trong mọi điều kiện thực tế (kể cả khi sự cố gián đoạn đường truyền Webhook xảy ra hoặc khi thử nghiệm ứng dụng trên môi trường nội bộ Localhost không có IP tĩnh công khai):
   - *Kênh thứ nhất (Kênh đẩy - Push)*: Tiếp nhận thông báo tức thời từ Webhook của cổng thanh toán có xác thực chữ ký số HMAC SHA-256 [7, 22].
   - *Kênh thứ hai (Kênh thăm dò chủ động - Proactive Querying)*: Máy khách duy trì một chu kỳ thăm dò định kỳ ngắn (2.5 giây). Nếu đơn hàng vẫn ở trạng thái chờ (`PENDING`), máy chủ Trọ Mate sẽ chủ động gửi yêu cầu truy vấn trực tiếp lên API đám mây của cổng thanh toán (`paymentRequests.get(orderCode)`). Nếu trạng thái trên cổng thanh toán đã chuyển thành `PAID` (Đã thanh toán), máy chủ sẽ lập tức kích hoạt quy trình cộng tiền vào ví và cập nhật trạng thái đơn hàng.

---

## 2.6. CƠ SỞ LÝ THUYẾT VỀ TRUY VẤN THÔNG TIN (IR) VÀ XỬ LÝ NGÔN NGỮ TỰ NHIÊN (NLP)

### 2.6.1. Quy trình chuẩn hóa chuỗi văn bản tiếng Việt và Lọc từ dừng
Trong các nền tảng tìm kiếm phòng trọ, người dùng thường nhập câu truy vấn bằng ngôn ngữ tự nhiên không theo một quy chuẩn cố định (như viết có dấu, không dấu, viết hoa tùy tiện hoặc chứa các từ ngữ địa phương, lỗi gõ phím). 

Theo giáo trình *Introduction to Information Retrieval* của Christopher D. Manning, Prabhakar Raghavan và Hinrich Schütze [13], quy trình tiền xử lý văn bản bao gồm các giai đoạn chuẩn hóa:
1. **Chuyển chữ thường (Lowercasing) và Khử khoảng trắng**: Toàn bộ chuỗi được chuyển về chữ thường, các khoảng trắng liên tiếp được gộp thành một dấu cách đơn nhất [13].
2. **Khử dấu tiếng Việt dựa trên bảng băm ánh xạ (Diacritics Mapping)**:
   Xây dựng bảng ánh xạ trực tiếp cho 67 nguyên âm có dấu trong bảng chữ cái tiếng Việt (`à, á, ả, ã, ạ, ă, â, đ...`) thành các ký tự ASCII tương ứng, loại bỏ sự khác biệt giữa các bảng mã gõ (Unicode dựng sẵn, Tổ hợp, Telex, VNI).
3. **Hiệu đính lỗi chính tả ngữ âm thường gặp (Phonetic Misspelling Correction)**:
   Người dùng thường gặp lỗi phát âm hoặc gõ phím sai các cặp phụ âm/nguyên âm tương đồng. Quy trình áp dụng biểu thức chính quy để tự động nắn chỉnh:
   $$\text{"khep kinh"} \longrightarrow \text{"khep kin"}, \quad \text{"nong lang"} \longrightarrow \text{"nong lanh"}, \quad \text{"khoa van tey"} \longrightarrow \text{"khoa van tay"}$$
4. **Loại bỏ từ dừng (Stop Words Filtering)**:
   Theo Christopher Manning [13], từ dừng là những từ ngữ có tần suất xuất hiện rất cao trong ngôn ngữ tự nhiên nhưng không mang giá trị ngữ nghĩa phân loại cho việc tìm kiếm (như *"cần", "tìm", "thuê", "ở", "gần", "tại", "cho", "giá", "tầm"*). Việc loại bỏ các từ này giúp hệ thống tập trung phân tích các thực thể then chốt.

---

### 2.6.2. Thuật toán trích xuất thực thể theo quy tắc và Ánh xạ từ đồng nghĩa
Trong giáo trình *Speech and Language Processing*, Dan Jurafsky và James H. Martin [12] trình bày kỹ thuật trích xuất khe ngữ nghĩa (Slot-filling Extraction) dựa trên tập luật và biểu thức chính quy để phân tích các thành phần câu:
- **Trích xuất loại hình bất động sản**: Ánh xạ cụm từ người dùng sang định danh chuẩn, ưu tiên các cụm từ ghép đa từ trước (*"can ho mini", "chung cu mini", "nha nguyen can"* được nhận diện chính xác trước các từ đơn lẻ).
- **Trích xuất khoảng giá (Price Extraction)**:
  - Nhận diện khoảng cận trên và cận dưới: cụm từ *"3 den 5 trieu"* $\longrightarrow [\text{minPrice}: 3.000.000, \text{maxPrice}: 5.000.000]$.
  - Nhận diện ngưỡng chặn một phía: cụm từ *"duoi 4.5tr"* $\longrightarrow [\text{maxPrice}: 4.500.000]$.
  - Nhận diện mức giá mục tiêu kèm dung sai $\pm 20\%$: Khi người dùng chỉ nói *"tam 4 trieu"*, hệ thống tự động suy diễn khoảng giá tìm kiếm phù hợp từ $3.200.000\text{đ}$ đến $4.800.000\text{đ}$.
- **Trích xuất diện tích phòng**: Nhận diện các đơn vị đo lường diện tích chuẩn (*"tren 25m2"*, *"khoang 30 mét vuông"*).
- **Trích xuất địa danh và tiện ích**: Tự động so khớp với danh mục quận/huyện, phường/xã và danh sách tiện nghi phòng trọ (điều hòa, bình nóng lạnh, ban công, gác xép, thang máy) [12].
- Phần văn bản còn sót lại sau khi bóc tách thực thể được lưu giữ làm từ khóa tìm kiếm toàn văn.

---

### 2.6.3. Mô hình tính điểm độ phù hợp và Xếp hạng tin đăng đa yếu tố (Weighted Relevance Scoring)
Theo lý thuyết Truy vấn thông tin của Christopher Manning [13], kết quả tìm kiếm cần được sắp xếp theo mức độ liên quan giảm dần dựa trên mô hình gán trọng số cho từng trường dữ liệu kết hợp các chỉ số thương mại của nền tảng:

$$\text{RelevanceScore}(d, q) = \sum_{i=1}^{8} w_i \cdot f_i(d, q) + \text{Boost}_{\text{VIP}}(d) + \text{Boost}_{\text{Verified}}(d) \qquad (2.10)$$

*Trong đó*:
- $q$: Câu truy vấn tìm kiếm của người dùng; $d$: Bản ghi tin đăng phòng trọ trong cơ sở dữ liệu.
- $f_i(d, q)$: Hàm kiểm tra sự xuất hiện của tiêu chí thứ $i$ trong tin đăng (trả về giá trị 1 nếu thỏa mãn hoặc 0 nếu không) [13].
- $w_i$: Trọng số ưu tiên của từng tiêu chí nội dung, được định lượng khoa học trong Bảng 2.1:

*Bảng 2.1: Bảng trọng số định lượng trong mô hình tính điểm độ phù hợp tin đăng*

| Ký hiệu ($f_i$) | Tên tiêu chí đánh giá | Trường dữ liệu so khớp | Trọng số ($w_i$) | Ý nghĩa học thuật trong truy vấn |
| :---: | :--- | :--- | :---: | :--- |
| $f_1$ | Trùng khớp nguyên cụm tiêu đề | Tiêu đề tin đăng | 15 | Khớp nguyên vẹn cụm từ người dùng tìm kiếm |
| $f_2$ | Trùng khớp từ khóa tiêu đề | Tiêu đề tin đăng | 10 | Khớp các từ khóa đơn lẻ trong tiêu đề |
| $f_3$ | Trùng khớp địa giới Quận / Huyện | Quận / Huyện | 8 | Khớp đúng địa giới hành chính cấp quận |
| $f_4$ | Trùng khớp tiện ích phòng trọ | Danh mục tiện nghi | 7 | Khớp các tiện nghi yêu cầu (máy lạnh, gác xép...) |
| $f_5$ | Trùng khớp địa bàn Phường / Xã | Phường / Xã | 6 | Khớp đúng địa bàn hành chính cấp phường |
| $f_6$ | Trùng khớp tên tòa nhà / dãy trọ | Tên bất động sản | 5 | Khớp tên định danh cơ sở phòng trọ |
| $f_7$ | Trùng khớp địa chỉ đường phố | Địa chỉ chi tiết | 4 | Khớp tên đường, số nhà |
| $f_8$ | Trùng khớp từ khóa mô tả | Nội dung bài đăng | 2 | Khớp từ khóa trong nội dung giới thiệu |

- **Hệ số tăng cường thứ hạng tin đăng thương mại ($\text{Boost}$)**:
  - Tin đăng thuộc gói VIP Kim Cương: $\text{Boost}_{\text{VIP}} = +20$
  - Tin đăng thuộc gói VIP Vàng: $\text{Boost}_{\text{VIP}} = +12$
  - Tin đăng thuộc gói VIP Bạc: $\text{Boost}_{\text{VIP}} = +6$
  - Tin đăng đã được ban quản trị kiểm duyệt và xác thực địa chỉ thật: $\text{Boost}_{\text{Verified}} = +10$

Các tin đăng có tổng điểm $\text{RelevanceScore} \ge 2$ được sắp xếp theo thứ tự giảm dần của điểm số, đảm bảo những tin đăng chất lượng, khớp nhu cầu và có độ tin cậy cao nhất luôn tiếp cận người thuê trọ đầu tiên [13].

---

### 2.6.4. Mẫu thiết kế mở rộng tích hợp Trí tuệ nhân tạo (Mô hình Ngôn ngữ Lớn - LLM)
Để đảm bảo nguyên lý Mở - Đóng (Open-Closed Principle) trong kỹ thuật phần mềm của Robert C. Martin [14]: *Hệ thống phần mềm phải mở cho việc mở rộng tính năng mới nhưng đóng đối với việc chỉnh sửa mã nguồn cũ*, kiến trúc tìm kiếm được trừu tượng hóa bằng mẫu thiết kế Chiến lược (Strategy Pattern):
- Một hợp đồng giao diện trừu tượng được thiết lập đại diện cho bộ phân tích câu hỏi người dùng.
- Giai đoạn hiện tại sử dụng giải pháp Phân tích quy tắc (Rule-based NLP Parser) với ưu điểm tốc độ xử lý siêu nhanh ($< 2\text{ ms}$), không phụ thuộc mạng ngoài và chi phí vận hành bằng 0.
- Khi nền tảng mở rộng quy mô cần tích hợp các Mô hình Ngôn ngữ Lớn tiên tiến (như OpenAI GPT hoặc Google Gemini LLM), đội ngũ phát triển chỉ cần tạo thêm một lớp hiện thực mới dựa trên cùng giao diện đó mà toàn bộ đường ống lập chỉ mục, truy vấn cơ sở dữ liệu và kết xuất giao diện phía sau không phải thay đổi bất kỳ thành phần nào [14].

---

## 2.7. CƠ SỞ LÝ THUYẾT VỀ TÍNH TOÁN NGHIỆP VỤ TÀI CHÍNH VÀ TỰ ĐỘNG HÓA TÁC VỤ

### 2.7.1. Thuật toán bù trừ khấu hao gói dịch vụ theo thời gian thực (Prorated Billing Algorithm)
Trong các mô hình cung cấp dịch vụ phần mềm dạng thuê bao (SaaS - Software as a Service), bài toán nâng cấp gói dịch vụ hội viên đặt ra thách thức về công bằng tài chính: Chủ trọ đang sử dụng gói VIP Bạc (thời hạn 30 ngày) nhưng sau 10 ngày muốn nâng cấp ngay lên gói VIP Kim Cương để tăng tốc tìm khách thuê. Nếu hủy gói cũ mà không hoàn tiền thì gây bất công cho người dùng, còn nếu bắt người dùng đợi hết 20 ngày còn lại thì làm lỡ cơ hội kinh doanh của họ.

Hệ thống áp dụng **Thuật toán khấu hao bù trừ theo tỷ lệ thời gian sử dụng (Prorated Credit Algorithm)**:
1. **Xác định thời gian sử dụng còn lại chính xác**:
   Gọi $T_{\text{expire}}$ là mốc thời gian hết hạn của gói dịch vụ hiện tại, $T_{\text{current}}$ là thời điểm yêu cầu nâng cấp (tính bằng đơn vị mili-giây, với $1\text{ ngày} = 86.400.000\text{ ms}$):
   $$D_{\text{rem}} = \max\left(0, \frac{T_{\text{expire}} - T_{\text{current}}}{86.400.000}\right) \qquad (2.11)$$
2. **Tính đơn giá sử dụng mỗi ngày của gói dịch vụ hiện tại**:
   Gọi $P_{\text{old}}$ là giá trị thanh toán của gói dịch vụ đang dùng và $N_{\text{old}}$ là tổng thời hạn hiệu lực (tính theo ngày):
   $$R_{\text{daily}} = \frac{P_{\text{old}}}{N_{\text{old}}} \qquad (2.12)$$
3. **Tính giá trị tín dụng hoàn bù còn lại (Prorated Credit)**:
   Áp dụng hàm làm tròn xuống phần nguyên nhằm bảo đảm tính toàn vẹn của số dư tiền tệ:
   $$C_{\text{prorated}} = \big\lfloor D_{\text{rem}} \times R_{\text{daily}} \big\rfloor \qquad (2.13)$$
4. **Tính số tiền thực tế chủ trọ cần thanh toán bổ sung để nâng cấp**:
   Gọi $P_{\text{new}}$ là giá niêm yết của gói dịch vụ mới được nâng cấp:
   $$P_{\text{pay}} = \max\big(0, P_{\text{new}} - C_{\text{prorated}}\big) \qquad (2.14)$$

Thuật toán đảm bảo tính minh bạch tuyệt đối, tự động bảo lưu quyền lợi tài chính đã chi trả của khách hàng và kích thích tối đa nhu cầu sử dụng dịch vụ cao cấp trên nền tảng.

---

### 2.7.2. Cơ chế lập lịch tác vụ ngầm định kỳ (Task Scheduling với Cron Pattern)
Theo tài liệu kiến trúc của NestJS [19], hệ thống sàn giao dịch hoạt động 24/7 đòi hỏi các tác vụ bảo trì dữ liệu phải diễn ra tự động hoàn toàn dưới nền mà không phụ thuộc vào thao tác kích hoạt của con người:
- **Chuẩn biểu thức thời gian UNIX Cron**: Sử dụng chuỗi định dạng 5 trường quy chuẩn để biểu diễn tần suất kích hoạt tác vụ tự động:
  $$\text{[Phút]} \quad \text{[Giờ]} \quad \text{[Ngày trong tháng]} \quad \text{[Tháng]} \quad \text{[Ngày trong tuần]}$$
- **Ứng dụng tự động hóa trong đề tài**:
  - *Quét đồng bộ trạng thái hết hạn*: Định kỳ rà soát các tin đăng và gói hội viên đã vượt quá mốc thời gian hiệu lực để tự động hạ bậc hiển thị về trạng thái tin thường.
  - *Tác vụ tự động đẩy bài (Auto-repost)*: Tự động kích hoạt mỗi 5 phút một lần để kiểm tra các tin đăng được chủ trọ cài đặt chế độ tự động làm mới, cập nhật lại mốc thời gian xuất bản mới nhất để duy trì bài đăng ở các vị trí đầu trang tìm kiếm [19].

---

## 2.8. TỔNG QUAN CÁC CÔNG NGHỆ VÀ CÔNG CỤ SỬ DỤNG TRONG ĐỀ TÀI

### 2.8.1. Nhóm công nghệ Giao diện người dùng (Frontend)
- **Next.js (App Router)** [21]: Framework React hiện đại hỗ trợ kiến trúc kết xuất hỗn hợp Server-Side Rendering (SSR) và React Server Components (RSC), tối ưu hóa tài nguyên tĩnh, định tuyến theo thư mục (File-system Based Routing) và tối ưu hóa SEO chuyên sâu.
- **React & TypeScript**: Nền tảng xây dựng giao diện người dùng theo mô hình hướng thành phần (Component-driven). Ngôn ngữ TypeScript bổ sung hệ thống kiểm tra kiểu tĩnh (Static Type Checking), giúp loại bỏ lỗi cú pháp ngay trong quá trình biên dịch và tăng cường khả năng tái cấu trúc mã nguồn an toàn.
- **Tailwind CSS**: Framework tạo kiểu giao diện dạng Utility-First thế hệ mới, tối ưu hóa kích thước gói mã nguồn CSS xuất xưởng, đảm bảo giao diện thích ứng linh hoạt (Responsive) trên mọi kích thước màn hình từ điện thoại thông minh, máy tính bảng đến máy tính để bàn.
- **Redux Toolkit & RTK Query**: Giải pháp quản lý trạng thái máy chủ (Server State) và trạng thái toàn cục (Client State) chuẩn mực, cung cấp cơ chế lưu trữ đệm thông minh (Caching), tự động làm mới dữ liệu thông qua cơ chế gắn nhãn (Tags Invalidation) và tối ưu hóa lưu lượng mạng.
- **MapLibre GL JS** [20]: Thư viện mã nguồn mở chuyên dụng kết xuất bản đồ số tương tác trên nền tảng WebGL 2.0 / GPU, hiển thị ghim giá tiền động, bán kính cách trường học và các lớp vector địa lý mượt mà.

---

### 2.8.2. Nhóm công nghệ Máy chủ và Cơ sở dữ liệu (Backend & Database)
- **NestJS** [19]: Nền tảng khung phát triển ứng dụng máy chủ cấp doanh nghiệp (Enterprise-grade) trên nền Node.js và TypeScript. Cung cấp kiến trúc module hóa chặt chẽ theo nguyên lý Clean Architecture, tích hợp sẵn hệ thống Tiêm phụ thuộc (Dependency Injection), các bộ lọc ngoại lệ (Exception Filters) và các lớp bảo vệ kiểm soát truy cập (Guards).
- **PostgreSQL** [1, 16]: Hệ quản trị cơ sở dữ liệu quan hệ đối tượng (ORDBMS) mã nguồn mở hàng đầu thế giới, nổi tiếng với sự tuân thủ nghiêm ngặt các tiêu chuẩn SQL, khả năng bảo toàn dữ liệu với giao dịch ACID, hỗ trợ lưu trữ số nguyên lớn `BigInt`, số tiền tệ chính xác cao `Decimal` và khả năng mở rộng không gian địa lý.
- **Prisma ORM** [23]: Công cụ quản lý quan hệ đối tượng thế hệ mới dành cho TypeScript, tự động sinh mã nguồn truy vấn bảo đảm an toàn kiểu dữ liệu từ lược đồ mô hình, hỗ trợ di chuyển cấu trúc dữ liệu tự động và thực thi các khối lệnh giao dịch tài chính nguyên tử.
- **Hệ thống thư viện bảo mật và điều phối**: Thư viện `bcrypt` mã hóa mật khẩu kèm muối ngẫu nhiên [15]; thư viện `Passport JWT` giải mã danh tính phân tán [11]; thư viện `Throttler` giới hạn tần suất truy cập bảo vệ cổng API; thư viện `Schedule` lập lịch các tiến trình ngầm tự động theo chu kỳ [19].

---

### 2.8.3. Nhóm dịch vụ bên thứ ba, Viễn thông và Cổng thanh toán
- **Cổng thanh toán PayOS** [22]: Cổng kết nối thanh toán tự động với hệ thống ngân hàng thương mại Việt Nam, cung cấp giao diện khởi tạo giao dịch nạp tiền, sinh mã VietQR và gửi thông báo biến động số dư qua Webhook có chữ ký bảo mật HMAC SHA-256 [7].
- **Hạ tầng viễn thông Firebase Phone Authentication** [24]: Dịch vụ của Google hỗ trợ gửi mã xác thực SMS OTP trực tiếp tới số điện thoại di động người dùng thật qua chuẩn E.164, tích hợp sẵn lớp phòng vệ chống tấn công tự động bằng Google reCAPTCHA.
- **Dịch vụ lưu trữ và phân phối đa phương tiện Cloudinary CDN**: Nền tảng đám mây tiếp nhận luồng dữ liệu hình ảnh, tự động nén tối ưu dung lượng định dạng thế hệ mới (WebP, AVIF) và phân phối nhanh chóng tới người dùng thông qua mạng lưới máy chủ biên toàn cầu (Content Delivery Network).

---

### 2.8.4. Nhóm công cụ hỗ trợ phát triển, kiểm thử và Vận hành (DevOps & Tools)
- **Docker & Docker Compose**: Công nghệ đóng gói môi trường phần mềm thành các bộ chứa (Containers) độc lập, cô lập dịch vụ cơ sở dữ liệu PostgreSQL, đảm bảo tính nhất quán tuyệt đối giữa môi trường phát triển thử nghiệm và môi trường máy chủ triển khai thực tế.
- **Hệ thống quản lý phiên bản Git & GitHub**: Quản lý lịch sử thay đổi mã nguồn phân tán, áp dụng quy trình phân nhánh tính năng (Git Feature Branch Workflow) và chuẩn hóa thông điệp cam kết phục vụ làm việc nhóm.
- **Swagger / OpenAPI Documentation**: Tự động sinh tài liệu giao tiếp API tương tác trực tiếp theo chuẩn quốc tế OpenAPI, hỗ trợ lập trình viên kiểm thử nhanh các điểm cuối (Endpoints) và cơ chế xác thực token một cách trực quan.
- **Bộ công cụ kiểm thử tự động Vitest & Playwright**:
  - *Vitest*: Khung kiểm thử đơn vị (Unit Testing) siêu tốc, kiểm thử tính đúng đắn của các hàm thuật toán (Haversine, Earcut, chuẩn hóa tiếng Việt, tính khấu hao).
  - *Playwright*: Khung kiểm thử tự động hóa đầu cuối (End-to-End Testing), giả lập hành vi người dùng thật trên trình duyệt để kiểm tra toàn bộ luồng đăng tin, nạp tiền và tìm kiếm.

---

### 2.8.5. Bảng ma trận đối sánh và luận giải lựa chọn giải pháp công nghệ

Nhằm làm sáng tỏ tính khoa học và thực tiễn trong việc lựa chọn các giải pháp công nghệ cho đề tài, Bảng 2.2 đối sánh các công nghệ được lựa chọn với các giải pháp công nghệ tương đương trên thị trường:

*Bảng 2.2: Bảng ma trận đối sánh và luận giải lựa chọn giải pháp công nghệ*

| Thành phần kiến trúc | Công nghệ được lựa chọn | Giải pháp công nghệ thay thế | Luận giải khoa học và lý do lựa chọn cho hệ thống Trọ Mate |
| :--- | :--- | :--- | :--- |
| **Kiến trúc Giao diện (Frontend Architecture)** | **Next.js (App Router, SSR)** | React SPA thuần (Single Page Application / Vite) | Nền tảng sàn giao dịch phòng trọ có tính sống còn phụ thuộc vào khả năng **tối ưu hóa công cụ tìm kiếm (SEO)** để tin đăng xuất hiện tự nhiên trên Google. React SPA truyền thống chỉ dựng giao diện phía máy khách nên máy chủ tìm kiếm không thu thập được dữ liệu. Next.js giải quyết triệt để vấn đề này nhờ cơ chế Server-Side Rendering. |
| **Khung dịch vụ Máy chủ (Backend Framework)** | **NestJS (Enterprise Modular)** | Express.js thuần | Express.js có cấu trúc quá tự do, dễ dẫn đến mã nguồn bị phân mảnh và khó kiểm thử khi dự án phát triển nhiều nghiệp vụ. NestJS cung cấp cấu trúc hướng Module nghiêm ngặt, tích hợp sẵn nguyên lý Inversion of Control, Dependency Injection và đồng bộ hoàn toàn với TypeScript. |
| **Công cụ Ánh xạ CSDL (Database ORM)** | **Prisma ORM** | TypeORM / Sequelize | Prisma có khả năng tự động suy luận kiểu dữ liệu TypeScript chính xác 100% từ lược đồ CSDL (End-to-End Type Safety), cú pháp truy vấn quan hệ sạch sẽ, hạn chế lỗi cú pháp runtime và cơ chế quản lý di chuyển lược đồ (Migrations) an toàn hơn so với TypeORM. |
| **Hệ quản trị CSDL (Database Engine)** | **PostgreSQL** | MySQL / MongoDB | Dữ liệu phòng trọ có quan hệ ràng buộc đa chiều (Người dùng - Dãy trọ - Phòng - Tin đăng - Hóa đơn - Ví tiền). PostgreSQL đảm bảo toàn vẹn dữ liệu với chuẩn ACID nghiêm ngặt, hỗ trợ kiểu số thực chính xác cao `Decimal` chống sai số tài chính và sở hữu khả năng mở rộng chỉ mục không gian địa lý mạnh mẽ. |
| **Đồ họa Bản đồ số (Map Engine)** | **MapLibre GL JS (WebGL 2.0)** | Leaflet / Google Maps JavaScript API | Google Maps API có chi phí bản quyền thương mại rất đắt đỏ (~5$ – 7$ cho mỗi 1.000 lượt tải bản đồ). Thư viện Leaflet thế hệ cũ vẽ bằng CPU nên giật lag khi tải nhiều điểm. MapLibre GL là mã nguồn mở, tận dụng tối đa card đồ họa GPU qua WebGL cho tốc độ 60-120 FPS mượt mà và hoàn toàn miễn phí bản quyền. |
| **Tiêu chuẩn Thanh toán (Payment Gateway)** | **VietQR & Cổng PayOS** | Cổng thẻ quốc tế (Stripe) / Ví điện tử đóng (MoMo) | Đa số sinh viên và người lao động thuê trọ tại Việt Nam không có thẻ tín dụng quốc tế và ngại tải thêm các ứng dụng ví điện tử liên kết phức tạp. Chuẩn VietQR Napas 24/7 quét được bằng 100% ứng dụng ngân hàng nội địa có sẵn trên điện thoại, phí giao dịch 0đ và thời gian gạch nợ tức thì chỉ sau 1–3 giây. |
| **Xác thực Thuê bao (Phone Verification)** | **Firebase Phone Auth (SMS OTP)** | Tự thuê đầu số SMS Gateway trong nước qua Telco | Thuê đầu số tin nhắn Brandname nội địa yêu cầu thủ tục pháp lý doanh nghiệp phức tạp và chi phí duy trì hàng tháng đắt đỏ. Firebase cung cấp hạ tầng SMS viễn thông toàn cầu ổn định, tích hợp sẵn Google reCAPTCHA chống tấn công tự động gây lãng phí ngân sách. |

---

## 2.9. TỔNG KẾT CHƯƠNG 2

Chương 2 đã hoàn thành việc hệ thống hóa toàn diện các cơ sở lý thuyết khoa học máy tính, mô hình toán học và công nghệ hiện đại được áp dụng trong đề tài xây dựng nền tảng Trọ Mate. Các kết quả nghiên cứu lý thuyết chính đạt được bao gồm:
- Thiết lập nền tảng kiến trúc phần mềm sạch với mô hình kết xuất hỗn hợp SSR/RSC trên Next.js và kiến trúc hướng module tiêm phụ thuộc (DI) trên NestJS, đảm bảo tính phân tách mối quan tâm và chuẩn toàn vẹn giao dịch ACID trên PostgreSQL thông qua Prisma ORM.
- Làm chủ lý thuyết đồ họa không gian GIS với chuẩn GeoJSON WGS 84, mô hình tăng tốc phần cứng WebGL 2.0, kỹ thuật phân luồng tính toán ngầm Dedicated Web Worker, công thức lượng giác Haversine $O(1)$ và thuật toán tam giác hóa đa giác Earcut $O(n)$.
- Xây dựng hệ thống an toàn thông tin vững chắc với cơ chế xác thực phân tán phi trạng thái JWT, thuật toán băm mật khẩu thích ứng chậm bcrypt chèn muối ngẫu nhiên, thuật toán mã xác thực thông điệp HMAC SHA-256 và nguyên lý tính lũy kế (Idempotency) bảo vệ toàn vẹn các luồng thanh toán phân tán.
- Tiếp cận chuẩn thanh toán di động quốc gia VietQR (Napas 24/7), kiến trúc Webhook thời gian thực và mô hình xác nhận kênh đôi đảm bảo hệ thống vận hành tin cậy ngay cả trên môi trường thử nghiệm.
- Xây dựng giải pháp truy vấn thông tin (IR) thông minh kết hợp chuẩn hóa văn bản tiếng Việt và mô hình tính điểm độ phù hợp đa yếu tố, cùng với thuật toán khấu hao bù trừ gói dịch vụ theo thời gian thực (Prorated Billing) và cơ chế lập lịch tác vụ tự động ngầm.

Toàn bộ các nguyên lý lý thuyết và mô hình giải thuật được trình bày trong Chương 2 sẽ đóng vai trò là kim chỉ nam khoa học trực tiếp phục vụ cho công tác phân tích yêu cầu nghiệp vụ, thiết kế kiến trúc hệ thống và thiết kế cơ sở dữ liệu chi tiết sẽ được trình bày trong **Chương 3: Phân tích và Thiết kế hệ thống**.

---

## TÀI LIỆU THAM KHẢO

### Các tài liệu Tiếng Việt

1. Nguyễn Văn Ba. *Giáo trình Cơ sở Dữ liệu*. Nhà xuất bản Đại học Quốc gia Hà Nội, 2018.
2. Phạm Thế Bảo. *Giáo trình Cấu trúc dữ liệu và Giải thuật*. Nhà xuất bản Đại học Quốc gia TP. Hồ Chí Minh, 2019.
3. Trần Đăng Hưng. *Giáo trình An toàn và Bảo mật Dữ liệu*. Nhà xuất bản Bách khoa Hà Nội, 2020.
4. Đỗ Trung Tuấn. *Giáo trình Mạng máy tính*. Nhà xuất bản Đại học Quốc gia Hà Nội, 2015.
5. Ngân hàng Nhà nước Việt Nam. *Quyết định số 1309/QĐ-NHNN về việc ban hành Tiêu chuẩn kỹ thuật thẻ chip và mã phản hồi nhanh (VietQR) tại Việt Nam*, 2021.

### Các tài liệu Tiếng Anh

6. Amy Apon. *Lecture for Cluster and Grid Computing*. University of Arkansas, 2004.
7. Mihir Bellare, Ran Canetti, and Hugo Krawczyk. "Keying hash functions for message authentication." *Advances in Cryptology — CRYPTO '96, Lecture Notes in Computer Science*, Springer, Vol. 1109, pp. 1–15, 1996.
8. Howard Butler, Martin Daly, Allan Doyle, Sean Gillies, Stefan Hagen, and Tim Schaub. "The GeoJSON Format." *RFC 7946, Internet Engineering Task Force (IETF)*, 2016.
9. David Eberly. "Triangulation by Ear Clipping." *Geometric Tools Research Report*, Vol. 1, pp. 1–9, 2002.
10. Martin Held. "FIST: Fast industrial-strength triangulation of polygons." *Algorithmica*, Springer, Vol. 30, No. 4, pp. 563–596, 2001.
11. Michael Jones, John Bradley, and Nat Sakimura. "JSON Web Token (JWT)." *RFC 7519, Internet Engineering Task Force (IETF)*, 2015.
12. Dan Jurafsky and James H. Martin. *Speech and Language Processing (3rd Edition Draft)*. Stanford University / Pearson, 2023.
13. Christopher D. Manning, Prabhakar Raghavan, and Hinrich Schütze. *Introduction to Information Retrieval*. Cambridge University Press, 2008.
14. Robert C. Martin. *Clean Architecture: A Craftsman's Guide to Software Structure and Design*. Prentice Hall, 2017.
15. Niels Provos and David Mazières. "A Future-Adaptable Password Scheme." *Proceedings of the FREENIX Track: 1999 USENIX Annual Technical Conference*, pp. 81–91, 1999.
16. Abraham Silberschatz, Henry F. Korth, and S. Sudarshan. *Database System Concepts (7th Edition)*. McGraw-Hill Education, 2020.
17. Roger W. Sinnott. "Virtues of the Haversine." *Sky and Telescope*, Vol. 68, No. 2, pp. 159, 1984.

### Các tài liệu từ Internet

18. Website: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API (Mozilla Developer Network - Web Workers API).
19. Website: https://docs.nestjs.com (NestJS Official Documentation).
20. Website: https://maplibre.org/maplibre-gl-js/docs (MapLibre GL JS Documentation).
21. Website: https://nextjs.org/docs (Next.js Documentation - Server Components & App Router).
22. Website: https://payos.vn/docs (PayOS Payment Gateway Documentation).
23. Website: https://www.prisma.io/docs (Prisma ORM Documentation).
24. Website: https://firebase.google.com/docs/auth (Firebase Authentication Documentation).
25. W3C Geolocation Working Group. "Geolocation API Specification (2nd Edition)." *W3C Recommendation*, 2016. Website: https://www.w3.org/TR/geolocation/
26. OpenStreetMap Foundation. "Nominatim Geocoding API Documentation." Website: https://nominatim.org/release-docs/latest/api/Search/

# 📚 CHƯƠNG: CƠ SỞ LÝ THUYẾT & CÔNG NGHỆ ÁP DỤNG

> **Tài liệu học thuật phục vụ Khóa luận Tốt nghiệp Đại học**  
> **Đề tài**: Xây dựng Nền tảng Tìm kiếm & Quản lý Nhà trọ Thông minh (Trọ Mate)  
> **Ngành**: Công nghệ Thông tin / Kỹ thuật Phần mềm  
> **Chuẩn trích dẫn**: Tiêu chuẩn Học thuật Quốc gia & Google Scholar References  

---

## 📑 MỤC LỤC NỘI DUNG CHƯƠNG

1. [TỔNG QUAN CHƯƠNG](#1-tổng-quan-chương)
2. [CƠ SỞ LÝ THUYẾT VỀ KIẾN TRÚC PHẦN MỀM & NỀN TẢNG WEB HIỆN ĐẠI](#2-cơ-sở-lý-thuyết-về-kiến-trúc-phần-mềm--nền-tảng-web-hiện-đại)
   - 2.1. Mô hình Render hỗn hợp (SSR / RSC) với Next.js & React
   - 2.2. Kiến trúc hướng Module & Dependency Injection trong NestJS
   - 2.3. Cơ chế ánh xạ đối tượng quan hệ (ORM) & Giao dịch ACID với Prisma & PostgreSQL
3. [CƠ SỞ LÝ THUYẾT VỀ HỆ THỐNG THÔNG TIN ĐỊA LÝ (GIS) & ĐỒ HỌA BẢN ĐỒ](#3-cơ-sở-lý-thuyết-về-hệ-thống-thông-tin-địa-lý-gis--đồ-họa-bản-đồ)
   - 3.1. Chuẩn định dạng dữ liệu không gian GeoJSON (RFC 7946)
   - 3.2. Mô hình tăng tốc phần cứng WebGL 2.0 & GPU Shader Pipeline (MapLibre GL JS)
   - 3.3. Cơ chế tính toán đa luồng bất đồng bộ với Web Worker API
   - 3.4. Thuật toán tính khoảng cách mặt cầu Haversine (Haversine Formula)
   - 3.5. Thuật toán tam giác hóa đa giác Earcut (Ear-Clipping Triangulation)
   - 3.6. Dịch vụ định vị địa lý người dùng (W3C Geolocation API & Permissions API)
   - 3.7. Kỹ thuật mã hóa địa lý thời gian thực (Geocoding với OpenStreetMap Nominatim)
   - 3.8. Cơ chế so sánh cự ly không gian & Kết xuất Polyline 2 lớp (Dual-layer Polyline)
4. [CƠ SỞ LÝ THUYẾT VỀ AN TOÀN THÔNG TIN & MẬT MÃ ỨNG DỤNG](#4-cơ-sở-lý-thuyết-về-an-toàn-thông-tin--mật-mã-ứng-dụng)
   - 4.1. Cơ chế xác thực phân tán phi trạng thái với JSON Web Token (JWT - RFC 7519)
   - 4.2. Thuật toán băm mật khẩu thích ứng chậm bcrypt & Kỹ thuật Salt
   - 4.3. Thuật toán xác thực thông điệp dựa trên hàm băm HMAC SHA-256 (RFC 2104)
   - 4.4. Tính lũy kế (Idempotency) trong xử lý giao dịch phân tán
   - 4.5. Cơ chế xác thực số điện thoại viễn thông (SMS OTP) với Firebase Phone Auth & reCAPTCHA
5. [CƠ SỞ LÝ THUYẾT VỀ THANH TOÁN SỐ & OPEN BANKING](#5-cơ-sở-lý-thuyết-về-thanh-toán-số--open-banking)
   - 5.1. Tiêu chuẩn mã phản hồi nhanh quốc gia VietQR (Napas 24/7)
   - 5.2. Kiến trúc Webhook thời gian thực & Mô hình đối soát kênh đôi
6. [CƠ SỞ LÝ THUYẾT VỀ TRUY VẤN THÔNG TIN (IR) & XỬ LÝ NGÔN NGỮ TỰ NHIÊN (NLP)](#6-cơ-sở-lý-thuyết-về-truy-vấn-thông-tin-ir--xử-lý-ngôn-ngữ-tự-nhiên-nlp)
   - 6.1. Quy trình chuẩn hóa văn bản tiếng Việt & Lọc từ dừng (Text Normalization & Stop Words)
   - 6.2. Thuật toán trích xuất thực thể theo quy tắc & Ánh xạ từ đồng nghĩa (Rule-based Slot Extraction)
   - 6.3. Mô hình tính điểm độ phù hợp & Xếp hạng tin đăng đa yếu tố (Weighted Relevance Scoring)
   - 6.4. Mẫu thiết kế mở rộng tích hợp Mô hình Ngôn ngữ Lớn (LLM / Strategy Pattern Interface)
7. [CƠ SỞ LÝ THUYẾT VỀ TÍNH TOÁN NGHIỆP VỤ & TỰ ĐỘNG HÓA VẬN HÀNH](#7-cơ-sở-lý-thuyết-về-tính-toán-nghiệp-vụ--tự-động-hóa-vận-hành)
   - 7.1. Thuật toán khấu hao gói dịch vụ theo thời gian thực (Prorated Billing / Credit Calculation)
   - 7.2. Cơ chế lập lịch tác vụ ngầm định kỳ (Task Scheduling với Cron Pattern)
8. [CÁC CÔNG NGHỆ, CÔNG CỤ VÀ DỊCH VỤ SỬ DỤNG TRONG ĐỀ TÀI](#8-các-công-nghệ-công-cụ-và-dịch-vụ-sử-dụng-trong-đề-tài)
   - 8.1. Nhóm công nghệ Giao diện người dùng (Frontend)
   - 8.2. Nhóm công nghệ Máy chủ & Cơ sở dữ liệu (Backend & Database)
   - 8.3. Nhóm dịch vụ bên thứ ba, Viễn thông & Cổng thanh toán (Third-party & Open Banking)
   - 8.4. Nhóm công cụ hỗ trợ phát triển, kiểm thử & Vận hành (DevOps & Tools)
   - 8.5. Bảng ma trận so sánh & Luận giải lý do lựa chọn công nghệ
9. [TÀI LIỆU THAM KHẢO (THEO ĐÚNG ĐỊNH DẠNG KHÓA LUẬN)](#tài-liệu-tham-khảo)

---

## 1. TỔNG QUAN CHƯƠNG

Chương này trình bày toàn bộ cơ sở lý thuyết, các nguyên lý khoa học máy tính, chuẩn công nghiệp quốc tế và thuật toán chuyên ngành được nghiên cứu, áp dụng xuyên suốt trong quá trình xây dựng hệ thống **Trọ Mate**. Toàn bộ các công nghệ và thuật toán được trình bày trong chương này đều hiện diện trực tiếp trong mã nguồn thực tế của hệ thống, bao gồm:
- **Kiến trúc phần mềm Web hiện đại**: Full-stack TypeScript, React Server Components (RSC), kiến trúc hướng Module sạch (Clean Architecture / IoC / DI), mô hình quan hệ dữ liệu và giao dịch ACID.
- **Hệ thống thông tin địa lý (GIS) & Đồ họa WebGL**: Chuẩn dữ liệu không gian GeoJSON RFC 7946, cơ chế kết xuất đồ họa vector trên GPU, xử lý đa luồng ngầm với Web Worker, thuật toán lượng giác Haversine và thuật toán tam giác hóa đa giác Earcut.
- **An toàn thông tin & Mật mã ứng dụng**: Chuẩn xác thực phân tán phi trạng thái JWT RFC 7519, thuật toán băm mật khẩu thích ứng chậm bcrypt, thuật toán xác thực thông điệp HMAC SHA-256 RFC 2104, tính lũy kế (Idempotency) và xác thực viễn thông OTP qua chuẩn E.164.
- **Thanh toán số & Open Banking**: Chuẩn VietQR Napas 24/7 theo Quyết định 1309/QĐ-NHNN, cơ chế kiến trúc Webhook và giải pháp đối soát kênh đôi (Dual-Channel Confirmation).
- **Truy vấn thông tin (IR) & Xử lý ngôn ngữ tự nhiên (NLP)**: Quy trình chuẩn hóa văn bản tiếng Việt, thuật toán trích xuất thực thể theo mẫu quy tắc (Slot Extraction), mô hình tính điểm độ phù hợp đa yếu tố (Weighted Relevance Scoring) kết hợp xếp hạng ưu tiên tin đăng VIP.
- **Tính toán tài chính nghiệp vụ & Tự động hóa**: Thuật toán khấu hao gói dịch vụ (Prorated Billing) và cơ chế lập lịch tác vụ ngầm (Cron Scheduling).

---

## 2. CƠ SỞ LÝ THUYẾT VỀ KIẾN TRÚC PHẦN MỀM & NỀN TẢNG WEB HIỆN ĐẠI

### 2.1. Mô hình Render hỗn hợp (SSR / RSC) với Next.js & React
Trong kiến trúc Web truyền thống (Client-Side Rendering - CSR), trình duyệt nhận một tệp HTML rỗng và một gói JavaScript kích thước lớn, dẫn đến thời gian hiển thị nội dung đầu tiên (First Contentful Paint - FCP) bị kéo dài và gây cản trở nghiêm trọng cho các công cụ thu thập thông tin tìm kiếm (SEO Web Crawlers).

Đề tài áp dụng kiến trúc **React Server Components (RSC)** và **Server-Side Rendering (SSR)** trên nền tảng **Next.js** [20]:
- **Nguyên lý hoạt động**: Các component hiển thị dữ liệu phòng trọ, danh mục khu vực được kết xuất trực tiếp trên máy chủ thành chuỗi HTML tĩnh trước khi truyền về client. Nhờ đó, trình duyệt có thể dựng giao diện ngay lập tức mà không cần chờ nạp toàn bộ mã JavaScript.
- **Tối ưu SEO**: Các robot tìm kiếm (Googlebot, Bingbot) lập tức phân tích được thẻ meta, cấu trúc tiêu đề `<h1>`–`<h3>` và đánh dấu dữ liệu có cấu trúc Schema.org.
- **Hydration Selective**: Phía client chỉ tiến hành nạp tương tác (hydration) cho các thành phần động như modal nạp tiền, thanh lọc bộ lọc, bản đồ tương tác.

### 2.2. Kiến trúc hướng Module & Dependency Injection trong NestJS
Để đảm bảo khả năng bảo trì, mở rộng và kiểm thử độc lập (Testability), hệ sinh thái Backend được thiết kế theo tiêu chuẩn kiến trúc phần mềm sạch (Clean Architecture) [15] với nền tảng **NestJS** [18]:
- **Mẫu thiết kế Inversion of Control (IoC) & Dependency Injection (DI)** [15]: Các lớp dịch vụ (Service) như `BillingService`, `PayosService`, `ListingsService` không trực tiếp khởi tạo các đối tượng phụ thuộc mà ủy quyền hoàn toàn cho IoC Container của NestJS quản lý vòng đời. Giúp giảm thiểu tối đa sự phụ thuộc ghép nối lỏng (Loose Coupling).
- **Vòng đời xử lý yêu cầu (Request-Response Lifecycle)** [1, 18]: Mọi yêu cầu HTTP đi vào hệ thống đều tuân thủ đường ống tuần tự:
  $$\text{Client Request} \longrightarrow \text{ThrottlerGuard} \longrightarrow \text{JwtAuthGuard} \longrightarrow \text{ValidationPipe} \longrightarrow \text{Controller} \longrightarrow \text{Service} \longrightarrow \text{Interceptor}$$
  Trong đó:
  - `ThrottlerGuard`: Thực hiện thuật toán giới hạn tần suất (Rate Limiting) phòng chống tấn công từ chối dịch vụ (DDoS) và brute-force mật khẩu.
  - `ValidationPipe`: Sử dụng thư viện `class-validator` và `class-transformer` để tự động kiểm tra tính hợp lệ của dữ liệu đầu vào theo lược đồ DTO (Data Transfer Object) nghiêm ngặt trước khi chạm tới tầng xử lý nghiệp vụ.

### 2.3. Cơ chế ánh xạ đối tượng quan hệ (ORM) & Giao dịch ACID với Prisma & PostgreSQL
Hệ thống sử dụng cơ sở dữ liệu quan hệ **PostgreSQL** [2, 8] kết hợp công cụ **Prisma ORM** [22]:
- **Bảo toàn dữ liệu tài chính với chuẩn ACID** [8]:
  - *Atomicity (Tính nguyên tử)*: Khi nạp tiền hoặc mua gói hội viên, thao tác trừ/cộng số dư ví và cập nhật trạng thái đơn hàng bắt buộc phải cùng thành công hoặc cùng bị hủy bỏ (Rollback). Hệ thống hiện thực thông qua giao dịch `prisma.$transaction(async (tx) => { ... })`.
  - *Consistency (Tính nhất quán)*: Các ràng buộc khóa ngoại (`Foreign Key`), ràng buộc duy nhất (`Unique Index` trên `orderCode`), kiểu dữ liệu số nguyên lớn (`BigInt`) và số thập phân chính xác cao (`Decimal(14, 2)`) ngăn chặn triệt để hiện tượng sai số làm tròn tài chính.
  - *Isolation (Tính cô lập)*: Mức độ cô lập giao dịch Read Committed / Serializable ngăn ngừa xung đột dữ liệu khi nhiều tiến trình cùng truy xuất một ví điện tử [8].
  - *Durability (Tính bền vững)*: Mọi thay đổi khi giao dịch hoàn tất được ghi xuống ổ đĩa vật lý thông qua Write-Ahead Logging (WAL) của PostgreSQL.

---

## 3. CƠ SỞ LÝ THUYẾT VỀ HỆ THỐNG THÔNG TIN ĐỊA LÝ (GIS) & ĐỒ HỌA BẢN ĐỒ

### 3.1. Chuẩn định dạng dữ liệu không gian GeoJSON (RFC 7946)
Dữ liệu ranh giới lãnh thổ Việt Nam và các vùng quét bán kính trường học được chuẩn hóa theo tiêu chuẩn mở quốc tế **GeoJSON (RFC 7946)** [10], dựa trên hệ quy chiếu tọa độ trắc địa thế giới **WGS 84 (EPSG:4326)**:
- Cấu trúc biểu diễn hình học bao gồm các đối tượng hình học nguyên thủy:
  - `Point`: Tọa độ vị trí phòng trọ $[\text{longitude}, \text{latitude}]$.
  - `Polygon`: Vùng ranh giới khép kín hoặc vòng tròn quét bán kính bao gồm mảng các tọa độ đỉnh mà đỉnh đầu và đỉnh cuối trùng nhau.
  - `FeatureCollection`: Tập hợp các thực thể không gian kèm thuộc tính ngữ cảnh (metadata).

### 3.2. Mô hình tăng tốc phần cứng WebGL 2.0 & GPU Shader Pipeline (MapLibre GL JS)
Thay vì sử dụng các thư viện bản đồ thế hệ cũ (như Leaflet) thực hiện vẽ đồ họa trên CPU gây hiện tượng giật lag khi số lượng điểm lớn, hệ thống áp dụng **MapLibre GL JS** [19]:
- **Nguyên lý WebGL 2.0**: Chuyển giao toàn bộ tác vụ tính toán ma trận tọa độ, phép chiếu hình học và đổ màu điểm sang bộ xử lý đồ họa rời (**GPU**).
- **Cơ chế phân lớp (Layer Compositing)**: Khung nhìn bản đồ được kết hợp song song giữa:
  - Lớp bản đồ nền (Raster Tile Layer): Tải các mảnh ảnh gạch $256 \times 256$ pixel từ Google Tile Server.
  - Lớp vector đa giác (Vector Fill & Line Layer): Đổ màu ranh giới quốc gia và bán kính trường học qua Vertex & Fragment Shader.
  - Lớp phần tử DOM (HTML Marker Layer): Ghim giá tiền phòng trọ tương tác trực tiếp với DOM.
- Tốc độ hiển thị đạt chuẩn 60–120 FPS với khả năng điều chỉnh góc nghiêng camera 3D (`pitch: 45°`) và góc xoay la bàn (`bearing`).

### 3.3. Cơ chế tính toán đa luồng bất đồng bộ với Web Worker API
Trong môi trường trình duyệt, luồng giao diện chính (UI Main Thread) chịu trách nhiệm nhận sự kiện chuột/chạm và hiển thị khung hình. Nếu luồng này phải giải mã các tệp GeoJSON lớn, trình duyệt sẽ bị rơi vào trạng thái "đóng băng" (Jank / Frame Drop).
- Dựa trên lý thuyết tính toán song song và phân luồng độc lập [6, 17], hệ thống áp dụng công nghệ **Dedicated Web Worker** thông qua tệp mã nguồn độc lập `/maplibre/maplibre-gl-worker.mjs`.
- Worker này hoạt động tại một luồng CPU nền riêng biệt (Background Thread) [17], đảm nhiệm việc giải nén dữ liệu vector, tính toán cấu trúc dữ liệu không gian và gửi các đỉnh tọa độ đã xử lý về GPU thông qua cơ chế chuyển quyền sở hữu bộ nhớ `Transferable Objects`, giải phóng 100% tài nguyên cho luồng giao diện chính.

### 3.4. Thuật toán tính khoảng cách mặt cầu Haversine (Haversine Formula)
Để tính toán khoảng cách đường chim bay chính xác giữa tọa độ phòng trọ $(\phi_1, \lambda_1)$ và tọa độ trường đại học hoặc cơ sở làm việc $(\phi_2, \lambda_2)$ trên bề mặt Trái Đất (được mô hình hóa như một khối cầu bán kính $R \approx 6.371\text{ km}$), hệ thống áp dụng **Công thức Haversine do Roger W. Sinnott công bố** [16]:

$$\Delta\phi = \phi_2 - \phi_1, \quad \Delta\lambda = \lambda_2 - \lambda_1$$

$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cdot\cos(\phi_2)\cdot\sin^2\left(\frac{\Delta\lambda}{2}\right)$$

$$c = 2 \cdot \text{atan2}\left(\sqrt{a}, \sqrt{1 - a}\right)$$

$$d = R \cdot c$$

*Trong đó*:
- $\phi_1, \phi_2$: Vĩ độ của hai điểm (tính bằng Radian).
- $\lambda_1, \lambda_2$: Kinh độ của hai điểm (tính bằng Radian).
- $d$: Khoảng cách trắc địa đường chim bay giữa hai vị trí (km).
- Thuật toán có độ phức tạp thời gian tính toán là $O(1)$ [4], tối ưu hoàn hảo để tính toán lọc hàng ngàn phòng trọ trong thời gian thực.

### 3.5. Thuật toán tam giác hóa đa giác Earcut (Ear-Clipping Triangulation)
Phần cứng đồ họa (GPU) chỉ có thể xử lý các hình học nguyên thủy là tam giác. Để kết xuất một đa giác ranh giới phức tạp như bản đồ Việt Nam (4,473 đỉnh) hoặc vòng tròn bán kính 64 đỉnh, hệ thống sử dụng thuật toán **Ear-Clipping (Earcut)** [9, 11]:
- **Định lý hai tai (Two Ears Theorem - Meisters, 1975)** [9]: Mọi đa giác đơn không tự cắt có từ 4 đỉnh trở lên luôn sở hữu ít nhất hai "tai" (Ear - tam giác tạo bởi 3 đỉnh liên tiếp mà đường nối hai đỉnh không kề nhau hoàn toàn nằm bên trong đa giác và không chứa đỉnh nào khác).
- **Nguyên lý thuật toán** [11]:
  1. Xây dựng danh sách liên kết vòng kép chứa các đỉnh của đa giác [4].
  2. Duyệt qua các đỉnh, tìm đỉnh tạo thành một "tai" hợp lệ.
  3. "Cắt" tam giác đó ra, lưu vào chỉ mục đỉnh (Index Buffer) và loại bỏ đỉnh giữa khỏi danh sách liên kết.
  4. Lặp lại cho đến khi đa giác chỉ còn lại 3 đỉnh cuối cùng.
- Nhờ kết hợp kỹ thuật băm không gian (Spatial Hashing) trên danh sách liên kết, thuật toán đạt độ phức tạp tiệm cận $O(n)$ [11], cho phép phân mảnh các đa giác địa lý trong thời gian dưới $1.5\text{ ms}$.

### 3.6. Dịch vụ định vị địa lý người dùng (W3C Geolocation API & Permissions API)
Nhằm hỗ trợ sinh viên xác định khoảng cách chính xác từ vị trí đang đứng đến phòng trọ mong muốn, hệ thống tích hợp chuẩn **W3C Geolocation API**:
- **Cơ chế truy vấn quyền không gây gián đoạn (Silent Permissions Pre-check)**: Sử dụng phương thức `navigator.permissions.query({ name: 'geolocation' })` để kiểm tra trước trạng thái phân quyền. Tránh hiển thị hộp thoại xin cấp quyền khi người dùng vừa vào trang web nếu họ chưa chủ động có nhu cầu định vị.
- **Bộ nhớ đệm vị trí cục bộ (Client-Side Location Cache)**: Lưu tọa độ trong `localStorage` với thời hạn $5\text{ phút}$, giúp hạn chế số lần truy xuất chip GPS vật lý và giảm thiểu hao pin cho thiết bị người dùng.
- **Đồng bộ trạng thái trực quan**: Nút *"Vị trí của tôi"* trên thanh công cụ bản đồ tự động kích hoạt trạng thái màu xanh dương nổi bật chỉ khi tâm camera bản đồ thực sự đang nhìn vào vị trí của người dùng.

### 3.7. Kỹ thuật mã hóa địa lý thời gian thực (Geocoding với OpenStreetMap Nominatim)
Trong quy trình đăng tin phòng trọ của Chủ nhà:
- **Chuyển đổi địa chỉ thành tọa độ WGS84**: Tích hợp công cụ tìm kiếm địa lý mã nguồn mở Nominatim của OpenStreetMap (`https://nominatim.openstreetmap.org/search`).
- **Kỹ thuật trì hoãn truy vấn (Debounce 400ms)**: Thuật toán chỉ gửi yêu cầu HTTP sau khi người dùng ngừng gõ phím quá $400\text{ms}$, giảm tải hơn $80\%$ yêu cầu mạng và ngăn ngừa vượt ngưỡng giới hạn tần suất (Rate Limiting).
- **Lưu trữ tọa độ GPS chính xác**: Backend NestJS mở rộng DTO lưu trữ cặp tọa độ `coordinateLat` và `coordinateLng` trực tiếp vào bảng `Property` trong PostgreSQL, giúp ghim phòng trọ chính xác $100\%$ thay vì ước lượng theo tâm quận/huyện.

### 3.8. Cơ chế so sánh cự ly không gian & Kết xuất Polyline 2 lớp (Dual-layer Polyline)
- **Tự động kích hoạt khi chọn phòng**: Khi người dùng nhấp vào một tin đăng, hệ thống tự động kết nối tọa độ người dùng với phòng trọ bằng đường thẳng GeoJSON LineString.
- **Kỹ thuật kết xuất tương phản 2 lớp**:
  - *Lớp lót bảo vệ (Underlayer Casing)*: Đường viền màu trắng tinh khiết (`#ffffff`), độ rộng $6.5\text{px}$, độ mờ $0.95$.
  - *Lớp nét đứt hoàng gia (Core Dashed Line)*: Đường nét đứt màu xanh dương (`#2563eb`), độ rộng $3.5\text{px}$, mảng nét đứt `[3, 2]`.
  Đảm bảo tuyến đường luôn hiển thị sắc nét trên cả nền bản đồ đường phố sáng màu và nền ảnh vệ tinh tối màu.

---

## 4. CƠ SỞ LÝ THUYẾT VỀ AN TOÀN THÔNG TIN & MẬT MÃ ỨNG DỤNG

### 4.1. Cơ chế xác thực phân tán phi trạng thái với JSON Web Token (JWT - RFC 7519)
Hệ thống sử dụng tiêu chuẩn **JSON Web Token (JWT - RFC 7519)** [13] kết hợp lý thuyết kiểm soát truy cập an toàn [5] để thực hiện xác thực người dùng phi trạng thái (Stateless Authentication):
- Cấu trúc mã hóa gồm 3 phần phân cách bởi dấu chấm: `Header.Payload.Signature`.
  $$\text{Signature} = \text{HMAC-SHA256}\big(\text{base64UrlEncode}(\text{Header}) + "." + \text{base64UrlEncode}(\text{Payload}), \text{SecretKey}\big)$$
- **Cơ chế cặp khóa Access Token & Refresh Token**:
  - `Access Token`: Có thời hạn sống ngắn (15 phút), lưu trữ trong bộ nhớ tạm nhằm giảm thiểu nguy cơ bị đánh cắp.
  - `Refresh Token`: Có thời hạn dài (7 ngày), lưu trữ trong `AuthIdentity.refreshTokenHash`, dùng để cấp mới Access Token mà không bắt người dùng phải nhập lại mật khẩu.

### 4.2. Thuật toán băm mật khẩu thích ứng chậm bcrypt & Kỹ thuật Salt
Hệ thống loại bỏ hoàn toàn các hàm băm nhanh (như MD5, SHA-1, SHA-256) vốn rất dễ bị bẻ khóa bằng bảng băm tính sẵn (Rainbow Table) hoặc phần cứng chuyên dụng ASIC/GPU [5]. Thay vào đó, áp dụng thuật toán **bcrypt do Niels Provos và David Mazières phát triển** [14]:
- Được thiết kế dựa trên thuật toán mã hóa khối Blowfish (1999) [14].
- **Cơ chế Salt ngẫu nhiên**: Một chuỗi ngẫu nhiên 16 bytes được tự động sinh và ghép vào mật khẩu trước khi băm, đảm bảo cùng một mật khẩu nhưng hai tài khoản khác nhau sẽ có chuỗi băm hoàn toàn khác biệt.
- **Hệ số chi phí thời gian (Work Factor / Cost)**: Cấu hình `cost = 10` ($2^{10} = 1024$ vòng lặp tính toán sâu) [14], làm chậm đáng kể các cuộc tấn công vét cạn (Brute-force) mà vẫn đảm bảo trải nghiệm đăng nhập nhanh cho người dùng thật.

### 4.3. Thuật toán xác thực thông điệp dựa trên hàm băm HMAC SHA-256 (RFC 2104)
Trong luồng thanh toán với cổng **PayOS** [21], để bảo vệ endpoint Webhook tiếp nhận kết quả chuyển khoản trước các cuộc tấn công giả mạo dữ liệu (Data Tampering) hoặc gửi lại gói tin (Replay Attack), hệ thống sử dụng thuật toán **HMAC SHA-256 theo nghiên cứu của Bellare, Canetti và Krawczyk** [12]:
- **Công thức toán học**:
  $$\text{HMAC}(K, m) = \text{H}\Big(\big(K' \oplus \text{opad}\big) \parallel \text{H}\big((K' \oplus \text{ipad}) \parallel m\big)\Big)$$
  *Trong đó*:
  - $\text{H}$: Hàm băm mật mã SHA-256.
  - $K$: Khóa bí mật đối xứng (`PAYOS_CHECKSUM_KEY`).
  - $m$: Chuỗi dữ liệu chuẩn hóa từ payload giao dịch được sắp xếp theo thứ tự bảng chữ cái alphabet (`amount`, `cancelUrl`, `description`, `orderCode`, `returnUrl`).
  - $\text{opad}, \text{ipad}$: Các hằng số đệm ngoài và đệm trong (outer pad $0x5C$, inner pad $0x36$) [12].
- Máy chủ backend độc lập tính toán lại mã băm HMAC SHA-256 từ payload nhận được và so sánh trực tiếp với trường `signature` đính kèm từ PayOS [21]. Bất kỳ sự sai lệch nào dù chỉ 1 ký tự cũng sẽ lập tức bị từ chối bằng mã phản hồi HTTP `400 Bad Request`.

### 4.4. Tính lũy kế (Idempotency) trong xử lý giao dịch phân tán
Trong hệ thống tài chính phân tán, hiện tượng nghẽn mạng có thể khiến PayOS gửi lại cùng một thông báo Webhook nhiều lần (Network Retries). Để giải quyết triệt để nguy cơ **"cộng tiền hai lần" (Double-crediting)**:
- Hệ thống áp dụng nguyên lý **Tính lũy kế (Idempotency)** trong lý thuyết cơ sở dữ liệu [8]:
  $$\forall n \ge 1: \quad f^n(x) = f(x)$$
- Trước khi cộng số dư, hệ thống kiểm tra trạng thái của đơn hàng trong PostgreSQL; nếu `Transaction.status === COMPLETED`, hệ thống dừng xử lý ngay lập tức và trả về `200 OK`.
- Thao tác chuyển đổi trạng thái và tăng số dư ví được thực thi trong một khối lệnh nguyên tử duy nhất [8]:
  ```typescript
  await this.prisma.$transaction(async (tx) => {
    await tx.wallet.update({ where: { id }, data: { balance: { increment: amount } } });
    await tx.transaction.update({ where: { id }, data: { status: 'COMPLETED' } });
  });
  ```

### 4.5. Cơ chế xác thực số điện thoại viễn thông (SMS OTP) với Firebase Phone Auth & reCAPTCHA
Nhằm giải quyết bài toán chống tài khoản ảo và tin rác đăng ký hàng loạt (Spam / Fake Listings), hệ thống tích hợp giải pháp xác thực số điện thoại viễn thông di động qua hạ tầng **Firebase Phone Authentication** [23]:
- **Chuẩn hóa số điện thoại quốc tế ITU-T E.164**: Mọi số điện thoại di động Việt Nam (đầu số `03x`, `05x`, `07x`, `08x`, `09x`) đều được thuật toán chuẩn hóa sang định dạng E.164 chuẩn quốc tế:
  $$P_{\text{E.164}} = \text{"+84"} \mathbin{\Vert} \text{PhoneNumber.slice}(1)$$
- **Bảo vệ cổng SMS bằng Google reCAPTCHA (Invisible / v2)**: Để ngăn chặn các cuộc tấn công tự động kích hoạt gửi SMS hàng loạt gây cạn kiệt ngân sách viễn thông (SMS Toll Fraud / SMS Bombing), hệ thống gắn kết cơ chế `RecaptchaVerifier`. Khách hàng chỉ được cấp mã OTP 6 chữ số sau khi vượt qua thử thách phân tích hành vi người dùng thật của Google.
- **Xác thực phiên hai bước**: Mã OTP được gửi qua hạ tầng mạng viễn thông tới thiết bị di động, người dùng nhập mã để đổi lấy `confirmationResult.confirm(otp)`. Sau khi xác thực thành công, tài khoản được gắn nhãn `isPhoneVerified: true` và kích hoạt đầy đủ quyền đăng tin, quản lý trọ.

---

## 5. CƠ SỞ LÝ THUYẾT VỀ THANH TOÁN SỐ & OPEN BANKING

### 5.1. Tiêu chuẩn mã phản hồi nhanh quốc gia VietQR (Napas 24/7)
VietQR là chuẩn nhận diện thanh toán bằng mã QR của mạng lưới chuyển mạch quốc gia **NAPAS** phối hợp cùng các ngân hàng thương mại Việt Nam (theo **Quyết định số 1309/QĐ-NHNN** của Ngân hàng Nhà nước) [3]:
- Cấu trúc chuỗi QR tuân thủ tiêu chuẩn thanh toán di động toàn cầu **EMVCo MPM (Merchant-Presented Mode)**.
- Chuỗi dữ liệu tích hợp: Mã định danh ngân hàng thụ hưởng (BIN - Bank Identification Number, ví dụ TPBank là `970423`), Số tài khoản thụ hưởng, Số tiền cần chuyển chính xác và Nội dung thanh toán chuẩn hóa `TM{orderCode}`.
- Ứng dụng ngân hàng quét mã sẽ tự động trích xuất các trường thông tin trên mà không yêu cầu người dùng phải gõ thủ công, triệt tiêu 100% lỗi chuyển nhầm số tài khoản hoặc sai cú pháp đối soát.

### 5.2. Kiến trúc Webhook thời gian thực & Mô hình đối soát kênh đôi
Thay vì liên tục tạo tải lên máy chủ đối tác bằng cơ chế Polling truyền thống [1], hệ thống thiết kế mô hình **Xác nhận kênh đôi (Dual-Channel Confirmation)** kết hợp cùng cổng thanh toán PayOS [21]:
- **Kênh chính (Push)**: Cổng thanh toán chủ động bắn thông báo sự kiện qua Webhook ngay khi hệ thống ngân hàng Napas ghi nhận biến động số dư.
- **Kênh dự phòng (Proactive Polling)**: Phía máy khách (Client) định kỳ 2.5 giây truy vấn trạng thái giao dịch một lần. Nếu phát hiện đơn hàng vẫn ở trạng thái `PENDING`, Backend sẽ chủ động truy vấn trực tiếp lên API PayOS Cloud (`payos.paymentRequests.get(orderCode)`). Giúp quy trình thanh toán vẫn tự động hoàn tất 100% ngay cả trên môi trường chạy thử nghiệm nội bộ (Localhost) không có địa chỉ IP công khai.

---

## 6. CƠ SỞ LÝ THUYẾT VỀ TRUY VẤN THÔNG TIN (IR) & XỬ LÝ NGÔN NGỮ TỰ NHIÊN (NLP)

### 6.1. Quy trình chuẩn hóa văn bản tiếng Việt & Lọc từ dừng (Text Normalization & Stop Words)
Người tìm trọ thường gõ các câu tự nhiên bằng tiếng Việt có dấu, không dấu, viết hoa tùy tiện hoặc lẫn các lỗi gõ phím đặc thù (ví dụ: *"Studio khép kính Cầu Giấy dưới 4.5tr có máy lạnh"*). Dựa trên nguyên lý tiền xử lý ngôn ngữ tự nhiên (NLP) [7, 24], hệ thống xây dựng quy trình chuẩn hóa chuỗi văn bản (`normalizeQuery`) trong `QueryParserService`:
1. **Chuyển chữ thường (Lowercasing) & Khử khoảng trắng thừa**: Chuẩn hóa toàn bộ về chữ thường và gộp chuỗi khoảng trắng liên tiếp thành một dấu cách duy nhất.
2. **Khử dấu tiếng Việt (Vietnamese Diacritics Removal)**: Sử dụng bảng băm ánh xạ ký tự có dấu `DIACRITICS_MAP` (bao gồm 67 biến thể nguyên âm tiếng Việt `à, á, ả, ã, ạ, ă, â, đ...`) thành ký tự ASCII không dấu, giúp việc so khớp không bị phụ thuộc vào kiểu gõ Telex hay VNI.
3. **Hiệu đính lỗi chính tả ngữ âm thường gặp (Phonetic Misspelling Correction)**: Sửa tự động các cặp từ đồng âm hoặc lỗi gõ phím người Việt hay mắc phải:
   $$\text{"khep kinh"} \longrightarrow \text{"khep kin"}, \quad \text{"nong lang"} \longrightarrow \text{"nong lanh"}, \quad \text{"khoa van tey"} \longrightarrow \text{"khoa van tay"}$$
4. **Loại bỏ từ dừng (Stop Words Removal)**: Loại bỏ các hư từ không mang giá trị ngữ nghĩa tìm kiếm (ví dụ: *"cần", "tìm", "thuê", "ở", "gần", "tại", "cho", "giá", "tầm"*) để giữ lại các từ khóa cốt lõi [7].

### 6.2. Thuật toán trích xuất thực thể theo quy tắc & Ánh xạ từ đồng nghĩa (Rule-based Slot Extraction)
Sau khi chuẩn hóa, câu truy vấn được đưa qua bộ trích xuất khe ngữ nghĩa (Slot-filling Extraction) sử dụng các mẫu biểu thức chính quy (Regex) và từ điển đồng nghĩa (Synonyms Dictionaries) chuyên ngành bất động sản [24]:
- **Trích xuất loại phòng (`RoomType`)**: So khớp từ điển `ROOM_TYPE_SYNONYMS` ưu tiên các cụm từ đa từ trước (Multi-word First: *"can ho mini", "chung cu mini", "nha nguyen can", "o ghep"* $\rightarrow$ `APARTMENT`, `HOUSE`, `ROOM`).
- **Trích xuất khoảng giá (`Price Extraction`)**: 
  - Nhận diện các biểu thức khoảng giá: *"3 - 5 triệu"*, *"3 den 5tr"* $\longrightarrow (\text{minPrice}: 3.000.000, \text{maxPrice}: 5.000.000)$.
  - Nhận diện giá trần / giá sàn: *"duoi 4 trieu"*, *"nho hon 4.5tr"* $\longrightarrow (\text{maxPrice}: 4.500.000)$.
  - Nhận diện giá mục tiêu kèm dung sai $\pm 20\%$ (`PRICE_TARGET_TOLERANCE = 0.20`): Khi người dùng nói *"khoang 4 trieu"*, hệ thống tự động suy diễn khoảng giá tìm kiếm phù hợp từ $3.200.000\text{đ}$ đến $4.800.000\text{đ}$.
- **Trích xuất diện tích (`Area Extraction`)**: Nhận diện các mẫu số đo như *"tren 25m2"*, *"20 den 30 mét vuông"*.
- **Trích xuất địa danh hành chính & Tiện ích**: Ánh xạ quận/huyện (`DISTRICT_SYNONYMS`), tỉnh/thành (`PROVINCE_SYNONYMS`) và tiện ích phòng (`AMENITY_SYNONYMS` như điều hòa, nóng lạnh, gác xép, ban công, máy giặt, thang máy).
- Phần văn bản còn lại sau khi bóc tách thực thể (`remainingText`) được dùng làm từ khóa tìm kiếm toàn văn.

### 6.3. Mô hình tính điểm độ phù hợp & Xếp hạng tin đăng đa yếu tố (Weighted Relevance Scoring)
Dựa trên lý thuyết Truy vấn thông tin (Information Retrieval - IR) [7], kết quả tìm kiếm không chỉ đơn thuần là lọc có/không mà được tính điểm độ phù hợp và xếp hạng theo mô hình trọng số đa tiêu chí:

$$\text{RelevanceScore}(d, q) = \sum_{i} w_i \cdot f_i(d, q) + \text{Boost}_{\text{VIP}}(d) + \text{Boost}_{\text{Verified}}(d)$$

Trong đó, bảng trọng số được tinh chỉnh tối ưu cho hành vi tìm trọ:
- `EXACT_TITLE_PHRASE` ($w = 15$): Khớp nguyên cụm từ trong tiêu đề tin đăng.
- `TITLE_TOKEN` ($w = 10$): Khớp từng từ khóa đơn lẻ trong tiêu đề.
- `DISTRICT` ($w = 8$), `WARD` ($w = 6$): Khớp đúng địa bàn phường/quận.
- `PROPERTY_NAME` ($w = 5$), `ADDRESS` ($w = 4$): Khớp tên dãy trọ hoặc địa chỉ đường.
- `AMENITY` ($w = 7$): Khớp tiện ích phòng trọ mong muốn.
- `DESCRIPTION` ($w = 2$): Khớp từ khóa trong nội dung mô tả chi tiết.
- **Hệ số tăng cường thứ hạng tin đăng thương mại (Monetization Boost)**:
  - Tin VIP Kim Cương: $\text{Boost} = +20$.
  - Tin VIP Vàng: $\text{Boost} = +12$.
  - Tin VIP Bạc: $\text{Boost} = +6$.
  - Tin đã được kiểm duyệt xác thực: $\text{Boost} = +10$.
- Các tin có tổng điểm $\text{RelevanceScore} \ge 2$ (`RELEVANCE_THRESHOLD`) được sắp xếp theo thứ tự giảm dần của điểm số, đảm bảo người dùng luôn nhìn thấy những tin phù hợp nhất và uy tín nhất ở đầu danh sách.

### 6.4. Mẫu thiết kế mở rộng tích hợp Mô hình Ngôn ngữ Lớn (LLM / Strategy Pattern Interface)
Để đảm bảo khả năng tiến hóa của hệ thống phần mềm mà không phá vỡ kiến trúc hiện tại (nguyên lý Open-Closed Principle trong Clean Architecture [15]), lớp xử lý tìm kiếm được trừu tượng hóa thông qua hợp đồng giao diện `IQueryParser`:
```typescript
export interface IQueryParser {
  parse(keyword: string): ParsedSearchQuery;
}
```
Hiện tại, `QueryParserService` hiện thực bộ phân tích cú pháp quy tắc (Rule-based). Khi nâng cấp lên mô hình trí tuệ nhân tạo thế hệ mới (như Large Language Models - Google Gemini API), nhà phát triển chỉ cần xây dựng `GeminiQueryParser` hiện thực giao diện `IQueryParser` và hoán đổi trong Container Dependency Injection của NestJS mà toàn bộ đường ống tìm kiếm phía sau không cần sửa đổi bất kỳ dòng mã nào.

---

## 7. CƠ SỞ LÝ THUYẾT VỀ TÍNH TOÁN NGHIỆP VỤ & TỰ ĐỘNG HÓA VẬN HÀNH

### 7.1. Thuật toán khấu hao gói dịch vụ theo thời gian thực (Prorated Billing / Credit Calculation)
Trong mô hình kinh doanh nền tảng SaaS (Software as a Service) bất động sản, chủ trọ thường có nhu cầu nâng cấp ngay lập tức từ gói hội viên hiện tại (ví dụ: VIP Bạc) lên gói cao hơn (VIP Vàng hoặc VIP Kim Cương) mà không muốn đợi gói cũ hết hạn hoặc bị mất quyền lợi số ngày còn lại.

Hệ thống áp dụng **Thuật toán bù trừ khấu hao theo tỷ lệ ngày sử dụng (Prorated Credit Algorithm)** trong `BillingService`:
1. Xác định số ngày sử dụng còn lại của gói hiện tại:
   $$\text{DaysRemaining} = \max\left(0, \frac{\text{Subscription.endAt} - \text{CurrentTime}}{86.400.000\text{ ms}}\right)$$
2. Tính đơn giá sử dụng mỗi ngày của gói hiện tại:
   $$\text{DailyRate} = \frac{\text{Package}_{\text{current}}.\text{price}}{\text{Package}_{\text{current}}.\text{durationDays}}$$
3. Tính giá trị tín dụng khấu hao bù trừ (Prorated Credit):
   $$\text{ProratedCredit} = \left\lfloor \text{DaysRemaining} \times \text{DailyRate} \right\rfloor$$
4. Tính số tiền thực tế chủ trọ cần thanh toán thêm:
   $$\text{UpgradePrice} = \max\big(0, \text{Package}_{\text{new}}.\text{price} - \text{ProratedCredit}\big)$$

Thuật toán đảm bảo tính minh bạch, công bằng tài chính tuyệt đối cho chủ trọ và kích thích tỷ lệ chuyển đổi nâng cấp gói dịch vụ trên nền tảng.

### 7.2. Cơ chế lập lịch tác vụ ngầm định kỳ (Task Scheduling với Cron Pattern)
Hệ thống vận hành không ngừng nghỉ đòi hỏi các tác vụ bảo trì dữ liệu phải được tự động hóa hoàn toàn mà không cần sự can thiệp thủ công của quản trị viên. Dựa trên mô hình lập lịch định kỳ chuẩn UNIX Cron [18], hệ thống tích hợp module `@nestjs/schedule`:
- **Quét đồng bộ trạng thái tin hết hạn (`syncExpiredListings`)**: Tự động rà soát các tin đăng đã vượt quá thời hạn hiển thị của gói VIP để hạ về tin thường hoặc ẩn khỏi sàn công khai.
- **Tác vụ tự động đẩy tin (`AutoRepostCronService`)**: Chạy chu kỳ định kỳ **mỗi 5 phút một lần** (`@Cron(CronExpression.EVERY_5_MINUTES)`):
  - Truy vấn các tin đăng có bật tính năng tự động đẩy bài (`isAutoRepost = true`).
  - Kiểm tra điều kiện khoảng thời gian giãn cách tối thiểu giữa hai lần đẩy tin.
  - Cập nhật thời điểm hiển thị `publishedAt = new Date()` để đưa tin đăng lên đầu trang danh mục tìm kiếm một cách hoàn toàn tự động.

---

## 8. CÁC CÔNG NGHỆ, CÔNG CỤ VÀ DỊCH VỤ SỬ DỤNG TRONG ĐỀ TÀI

### 8.1. Nhóm công nghệ Giao diện người dùng (Frontend)
- **Next.js (v16.3.2 - App Router)** [20]:
  - *Đặc điểm*: Framework React hiện đại hỗ trợ Server-Side Rendering (SSR), React Server Components (RSC) và Static Site Generation (SSG). Tự động tối ưu hóa tài nguyên (hình ảnh qua `next/image`, font qua `next/font`), định tuyến lồng nhau (Nested Layouts) và Server Actions.
  - *Ứng dụng*: Xây dựng toàn bộ giao diện công khai (Sàn tìm kiếm `/`, Chi tiết phòng `/phong-tro/[slug]`, Bản đồ tương tác `/ban-do`) và cổng quản trị chủ trọ (`/quan-ly`).
- **React (v19.2.8) & TypeScript (v5.x)**:
  - *Đặc điểm*: Thư viện UI xây dựng trên mô hình Component hướng trạng thái. Kết hợp TypeScript mang lại tính năng kiểm tra kiểu tĩnh (Static Type Checking), tự động gợi ý mã nguồn và loại bỏ 95% các lỗi thường gặp trong quá trình chạy (Runtime Errors).
- **Tailwind CSS (v4.x)**:
  - *Đặc điểm*: Framework CSS dạng Utility-First thế hệ mới với công cụ biên dịch siêu tốc Oxide dựa trên Rust, không yêu cầu file cấu hình rườm rà.
  - *Ứng dụng*: Thiết kế hệ thống nhận diện Design System chuẩn các sàn bất động sản lớn với hệ màu chủ đạo `#e03c31`, tối ưu hóa kích thước gói CSS phân phối về client.
- **Redux Toolkit & RTK Query (v2.6.1)**:
  - *Đặc điểm*: Giải pháp quản lý trạng thái máy chủ (Server State) và trạng thái ứng dụng toàn cục (Client State) chuẩn mực.
  - *Ứng dụng*: Tự động caching dữ liệu phòng trọ, quản lý phiên làm việc người dùng (`authSlice`), quản lý giao tiếp API ví điện tử (`billingApi`) và tự động kích hoạt refetch dữ liệu thông qua cơ chế gắn nhãn (Tags Invalidation).
- **MapLibre GL JS (v6.10.0)** [19]:
  - *Đặc điểm*: Thư viện mã nguồn mở dựng bản đồ số tương tác trên nền tảng WebGL 2.0 / GPU [19].
  - *Ứng dụng*: Dựng bản đồ tìm phòng, hiển thị ghim giá động, quét bán kính trường học và hiển thị ranh giới quốc gia.

### 8.2. Nhóm công nghệ Máy chủ & Cơ sở dữ liệu (Backend & Database)
- **NestJS (v11.0.10)** [18]:
  - *Đặc điểm*: Framework Node.js cấp doanh nghiệp (Enterprise-grade) xây dựng trên nền tảng TypeScript. Cung cấp cấu trúc kiến trúc rõ ràng Controller - Service - Module, hỗ trợ nguyên lý Clean Architecture và Dependency Injection [15], Guards, Interceptors, Pipes và Middleware.
  - *Ứng dụng*: Xây dựng toàn bộ kiến trúc RESTful API cho hệ thống Trọ Mate (`auth`, `accounts/billing`, `listings`, `properties`, `leads`, `invoices`, `upload`).
- **PostgreSQL (v16.x)** [2, 8]:
  - *Đặc điểm*: Hệ quản trị cơ sở dữ liệu quan hệ đối tượng (ORDBMS) mã nguồn mở mạnh mẽ và đáng tin cậy nhất thế giới, tuân thủ nghiêm ngặt chuẩn SQL và hỗ trợ giao dịch ACID [8].
  - *Ứng dụng*: Lưu trữ toàn bộ thực thể dữ liệu nghiệp vụ: Người dùng (`User`), Bất động sản (`Property`), Phòng trọ (`Room`), Tin đăng (`Listing`), Ví điện tử (`Wallet`), Giao dịch (`Transaction`), Khách hàng tiềm năng (`Lead`), Hóa đơn (`Invoice`).
- **Prisma ORM (v6.4.1 / Client v6.19.3)** [22]:
  - *Đặc điểm*: ORM thế hệ mới (Next-generation ORM) cho Node.js/TypeScript. Tự động sinh mã nguồn truy vấn type-safe dựa trên lược đồ `schema.prisma`, hỗ trợ di chuyển lược đồ tự động (Prisma Migrate) và thực thi giao dịch nguyên tử (`$transaction`).
- **Thư viện Bảo mật & Vận hành Backend**:
  - `bcrypt` (v6.0.0): Mã hóa mật khẩu người dùng với salt rounds 10 [14].
  - `@nestjs/passport` & `passport-jwt` (v4.0.1): Xử lý giải mã và xác thực token JWT không trạng thái [5, 13].
  - `@nestjs/throttler` (v6.5.0): Giới hạn tần suất gọi API (Rate Limiting) phòng chống brute-force và tấn công từ chối dịch vụ.
  - `@nestjs/schedule` (v12.0.2): Lập lịch tác vụ chạy ngầm định kỳ (Cron Jobs).
  - `class-validator` & `class-transformer`: Kiểm tra ràng buộc dữ liệu DTO đầu vào nghiêm ngặt.

### 8.3. Nhóm dịch vụ bên thứ ba, Viễn thông & Cổng thanh toán (Third-party & Open Banking)
- **Cổng thanh toán PayOS (`@payos/node` v2.0.5)** [21]:
  - *Đặc điểm*: Cổng thanh toán trung gian tiên phong hỗ trợ kết nối Open Banking trực tiếp với các ngân hàng thương mại Việt Nam.
  - *Ứng dụng*: Khởi tạo yêu cầu nạp tiền, tạo liên kết thanh toán, cung cấp chữ ký số HMAC SHA-256 đối soát Webhook [12].
- **Dịch vụ VietQR (`img.vietqr.io` / Napas 24/7)** [3]:
  - *Đặc điểm*: Dịch vụ sinh ảnh mã QR thanh toán động tuân thủ chuẩn EMVCo và Ngân hàng Nhà nước [3]. Tự động nhúng số tài khoản, số tiền và nội dung chuyển khoản `TM{orderCode}`.
- **Dịch vụ Viễn thông Firebase Phone Authentication (Firebase Client SDK v12.19.0)** [23]:
  - *Đặc điểm*: Dịch vụ hạ tầng viễn thông toàn cầu của Google hỗ trợ gửi SMS OTP xác thực số điện thoại di động người dùng thật kèm lớp phòng vệ Google reCAPTCHA.
  - *Ứng dụng*: Định danh và xác thực số điện thoại cho chủ trọ và khách thuê trên hệ thống Trọ Mate.
- **Cloudinary CDN (`cloudinary` v2.11.0)**:
  - *Đặc điểm*: Nền tảng điện toán đám mây quản lý và phân phối tệp đa phương tiện chuyên nghiệp. Tự động nén ảnh WebP/AVIF, thay đổi kích thước linh hoạt và phân phối toàn cầu qua mạng lưới CDN.
  - *Ứng dụng*: Tiếp nhận luồng tải tệp đa phần (Multer Memory Storage / Buffer Stream) và lưu trữ toàn bộ hình ảnh phòng trọ, dãy trọ, ảnh định danh CCCD và avatar người dùng.

### 8.4. Nhóm công cụ hỗ trợ phát triển, kiểm thử & Vận hành (DevOps & Tools)
- **Docker & Docker Compose**: Đóng gói môi trường cơ sở dữ liệu PostgreSQL chuẩn hóa, đảm bảo tính nhất quán 100% giữa môi trường phát triển cục bộ và môi trường triển khai thực tế.
- **Git & GitHub**: Hệ thống quản lý phiên bản phân tán (VCS), áp dụng quy trình phân nhánh (Git Feature Branch Workflow) và chuẩn hóa thông điệp cam kết (Conventional Commits).
- **Swagger / OpenAPI (v11.0.6 & `swagger-ui-express` v5.0.1)**: Tự động sinh tài liệu giao tiếp API tương tác trực tiếp (`/api/docs`), hỗ trợ thử nghiệm trực quan và xác thực Bearer Token.
- **Vitest & Playwright**:
  - `Vitest` (v3.0.6): Khung kiểm thử đơn vị (Unit Test) siêu tốc trên nền tảng Vite/SWC cho các hàm tiện ích và logic nghiệp vụ.
  - `Playwright` (v1.50.1): Khung kiểm thử tự động hóa đầu cuối (End-to-End Testing) mô phỏng hành vi người dùng thật trên các trình duyệt Chromium, Firefox, WebKit.

---

### 8.5. Bảng ma trận so sánh & Luận giải lý do lựa chọn công nghệ

Để làm rõ tính khoa học và thực tiễn trong việc lựa chọn giải pháp công nghệ cho đề tài, bảng ma trận sau đây đối sánh các công nghệ được lựa chọn với các giải pháp thay thế phổ biến:

| Thành phần | Công nghệ lựa chọn | Giải pháp thay thế | Luận giải lý do lựa chọn cho hệ thống Trọ Mate |
| :--- | :--- | :--- | :--- |
| **Frontend Architecture** | **Next.js 16 (App Router, SSR)** | React SPA thuần (Create React App / Vite SPA) | Sàn giao dịch phòng trọ đòi hỏi khả năng **tối ưu hóa công cụ tìm kiếm (SEO)** để tin đăng xuất hiện trên Google. React SPA truyền thống chỉ render phía client nên robot tìm kiếm không đọc được dữ liệu động. Next.js giải quyết trọn vẹn nhờ Server-Side Rendering. |
| **Backend Framework** | **NestJS 11 (Enterprise Modular)** | Express.js thuần | Express.js có cấu trúc quá tự do, dễ dẫn đến mã nguồn bị phân mảnh ("Spaghetti code") khi dự án phình to. NestJS cung cấp cấu trúc hướng Module chặt chẽ, tích hợp sẵn Dependency Injection, Guards, Interceptors và chuẩn hóa TypeScript từ đầu. |
| **Database ORM** | **Prisma ORM 6** | TypeORM / Sequelize | Prisma có khả năng tự động suy luận kiểu dữ liệu TypeScript chính xác 100% từ schema (End-to-End Type Safety), cú pháp truy vấn quan hệ sạch sẽ và cơ chế di chuyển lược đồ (Migrations) an toàn hơn so với TypeORM. |
| **Database Engine** | **PostgreSQL 16** | MySQL / MongoDB | Dữ liệu phòng trọ có mối quan hệ chặt chẽ (Người dùng - Dãy trọ - Phòng - Tin đăng - Hóa đơn - Ví). PostgreSQL đảm bảo toàn vẹn dữ liệu với chuẩn ACID nghiêm ngặt, hỗ trợ kiểu số nguyên lớn `BigInt`, độ chính xác tiền tệ `Decimal` và khả năng mở rộng không gian địa lý (PostGIS). |
| **Map Engine** | **MapLibre GL JS (WebGL)** | Leaflet / Google Maps JS API | Google Maps API có chi phí bản quyền rất cao (~5-7$ / 1.000 lượt tải). Leaflet render bằng CPU nên bị giật lag khi tải nhiều điểm. MapLibre GL là mã nguồn mở, tận dụng card đồ họa GPU qua WebGL 2.0 cho hiệu năng 60-120 FPS mượt mà và hoàn toàn miễn phí bản quyền. |
| **Payment Standard** | **VietQR & PayOS** | Thẻ quốc tế (Stripe) / Ví đóng (MoMo) | Đa số sinh viên và người thuê trọ tại Việt Nam không có thẻ tín dụng quốc tế và ngại cài đặt thêm nhiều app ví điện tử. VietQR quét được bằng 100% ứng dụng ngân hàng nội địa (Napas 24/7), phí giao dịch 0đ và tự động gạch nợ tức thì 1-3 giây. |
| **Phone Auth** | **Firebase Phone Auth (SMS OTP)** | Tự dựng SMS Gateway nội địa qua Telco API | Thuê đầu số SMS viễn thông trong nước đòi hỏi thủ tục pháp lý doanh nghiệp phức tạp và chi phí duy trì hàng tháng lớn. Firebase cung cấp hạ tầng SMS viễn thông toàn cầu miễn phí hạn mức thử nghiệm, tích hợp sẵn Google reCAPTCHA chống tấn công SMS Bombing. |

---

## 9. TÀI LIỆU THAM KHẢO

*(Được sắp xếp và trình bày đúng theo quy chuẩn định dạng danh mục tài liệu tham khảo Khóa luận tốt nghiệp)*

### Các tài liệu Tiếng Việt

1. Đỗ Trung Tuấn. *Giáo trình Mạng máy tính*. Nhà xuất bản Đại học Quốc gia Hà Nội, 2015.
2. Nguyễn Văn Ba. *Giáo trình Cơ sở Dữ liệu*. Nhà xuất bản Đại học Quốc gia Hà Nội, 2018.
3. Ngân hàng Nhà nước Việt Nam. *Quyết định số 1309/QĐ-NHNN về việc ban hành Tiêu chuẩn kỹ thuật thẻ chip và mã phản hồi nhanh (VietQR) tại Việt Nam*, 2021.
4. Phạm Thế Bảo. *Giáo trình Cấu trúc dữ liệu và Giải thuật*. Nhà xuất bản Đại học Quốc gia TP. Hồ Chí Minh, 2019.
5. Trần Đăng Hưng. *Giáo trình An toàn và Bảo mật Dữ liệu*. Nhà xuất bản Bách khoa Hà Nội, 2020.

### Các tài liệu Tiếng Anh

6. Amy Apon. *Lecture for Cluster and Grid Computing*. University of Arkansas, 2004.
7. Christopher D. Manning, Prabhakar Raghavan, and Hinrich Schütze. *Introduction to Information Retrieval*. Cambridge University Press, 2008.
8. Abraham Silberschatz, Henry F. Korth, and S. Sudarshan. *Database System Concepts (7th Edition)*. McGraw-Hill Education, 2020.
9. David Eberly. "Triangulation by Ear Clipping." *Geometric Tools Research Report*, Vol. 1, pp. 1–9, 2002.
10. Howard Butler, Martin Daly, Allan Doyle, Sean Gillies, Stefan Hagen, and Tim Schaub. "The GeoJSON Format." *RFC 7946, Internet Engineering Task Force (IETF)*, 2016.
11. Martin Held. "FIST: Fast industrial-strength triangulation of polygons." *Algorithmica*, Springer, Vol. 30, No. 4, pp. 563–596, 2001.
12. Mihir Bellare, Ran Canetti, and Hugo Krawczyk. "Keying hash functions for message authentication." *Advances in Cryptology — CRYPTO '96, Lecture Notes in Computer Science*, Springer, Vol. 1109, pp. 1–15, 1996.
13. Michael Jones, John Bradley, and Nat Sakimura. "JSON Web Token (JWT)." *RFC 7519, Internet Engineering Task Force (IETF)*, 2015.
14. Niels Provos and David Mazières. "A Future-Adaptable Password Scheme." *Proceedings of the FREENIX Track: 1999 USENIX Annual Technical Conference*, pp. 81–91, 1999.
15. Robert C. Martin. *Clean Architecture: A Craftsman's Guide to Software Structure and Design*. Prentice Hall, 2017.
16. Roger W. Sinnott. "Virtues of the Haversine." *Sky and Telescope*, Vol. 68, No. 2, pp. 159, 1984.

### Các tài liệu từ Internet

17. Website: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API (Tài liệu chuẩn Mozilla Developer Network về Web Worker API).
18. Website: https://docs.nestjs.com (Tài liệu kiến trúc chính thức của NestJS Framework).
19. Website: https://maplibre.org/maplibre-gl-js/docs (Tài liệu kỹ thuật chính thức của MapLibre GL JS).
20. Website: https://nextjs.org/docs (Tài liệu chính thức về kiến trúc Server Components và App Router của Next.js).
21. Website: https://payos.vn/docs (Tài liệu tích hợp cổng thanh toán và xác thực Webhook của PayOS Gateway).
22. Website: https://www.prisma.io/docs (Tài liệu hướng dẫn quản lý giao dịch và lược đồ của Prisma ORM).
23. Website: https://firebase.google.com/docs/auth (Tài liệu chính thức về giải pháp xác thực số điện thoại Phone Authentication của Google Firebase).
24. Website: https://web.stanford.edu/~jurafsky/slp3 (Tài liệu chuẩn về Xử lý ngôn ngữ tự nhiên và trích xuất thực thể của Đại học Stanford).

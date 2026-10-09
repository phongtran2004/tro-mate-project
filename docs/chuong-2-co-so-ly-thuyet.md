# CHƯƠNG 2: CƠ SỞ LÝ THUYẾT VÀ CÔNG NGHỆ ÁP DỤNG

---

## 2.1. CƠ SỞ LÝ THUYẾT VỀ KIẾN TRÚC PHẦN MỀM VÀ NỀN TẢNG WEB HIỆN ĐẠI

### 2.1.1. Mô hình kiến trúc kết xuất phía máy chủ (Server-Side Rendering) và React Server Components
Trong lịch sử phát triển của các ứng dụng web, mô hình kiến trúc kết xuất đóng vai trò quyết định đến hiệu năng, trải nghiệm người dùng và khả năng tiếp cận của các công cụ tìm kiếm [1, 20]:

1. **Kiến trúc kết xuất phía máy khách (Client-Side Rendering - CSR)**: 
   Máy chủ chỉ đóng vai trò phân phối một tệp HTML rỗng và gói tệp tin JavaScript chứa toàn bộ mã nguồn ứng dụng. Trình duyệt phải tải toàn bộ tệp JavaScript, thực thi phân tích cú pháp (parsing) và tự dựng cây cấu trúc giao diện DOM (Document Object Model). Mô hình này bộc lộ hai nhược điểm cốt tử đối với các cổng thông tin thương mại:
   - *Thời gian hiển thị nội dung đầu tiên (First Contentful Paint - FCP)* bị kéo dài, gây cảm giác ứng dụng phản hồi chậm trên các thiết bị di động có cấu hình trung bình.
   - *Bất lợi về tối ưu hóa công cụ tìm kiếm (Search Engine Optimization - SEO)*: Các bộ máy thu thập thông tin tự động (Web Crawlers của Google, Bing) thường gặp khó khăn hoặc không thực thi kịp JavaScript động, dẫn đến tin bài không được lập chỉ mục đầy đủ.

2. **Kiến trúc kết xuất phía máy chủ (Server-Side Rendering - SSR)**:
   Khi nhận được yêu cầu từ máy khách, máy chủ sẽ thực thi mã nguồn để tạo trước toàn bộ cây giao diện và chuyển đổi thành chuỗi HTML hoàn chỉnh trước khi truyền tải qua đường truyền mạng [20]. Nhờ đó, trình duyệt có thể hiển thị nội dung trang tin tức, danh sách phòng trọ ngay tức thì, đáp ứng hoàn hảo tiêu chí SEO.

3. **Cơ chế React Server Components (RSC) và Khái niệm Hydration chọn lọc**:
   Nhằm kết hợp tối ưu giữa tốc độ tải trang của SSR và khả năng tương tác mượt mà của CSR, mô hình React Server Components phân tách rõ rệt hai lớp thành phần [20]:
   - *Server Components*: Chạy độc lập hoàn toàn trên máy chủ, có quyền truy xuất trực tiếp tài nguyên mạng hoặc cơ sở dữ liệu mà không làm tăng dung lượng gói tải về của trình duyệt (Zero-bundle-size).
   - *Client Components*: Chỉ áp dụng cho các thành phần giao diện có tính tương tác cao (như thanh lọc dữ liệu, hộp thoại nạp tiền, bản đồ số). Trình duyệt chỉ thực hiện nạp mã tương tác (Hydration) cho những thành phần này, giảm thiểu tải bộ nhớ cho thiết bị đầu cuối.

---

### 2.1.2. Mẫu thiết kế Đảo ngược điều khiển (IoC), Tiêm phụ thuộc (DI) và Kiến trúc sạch
Kiến trúc phần mềm sạch (Clean Architecture) hướng tới mục tiêu phân tách sự quan tâm (Separation of Concerns), giúp hệ thống có khả năng mở rộng, kiểm thử độc lập và độc lập với các thư viện bên ngoài [15]:

1. **Nguyên lý Đảo ngược điều khiển (Inversion of Control - IoC)**:
   Trong lập trình hướng đối tượng cổ điển, một lớp nghiệp vụ (Service) thường tự mình khởi tạo trực tiếp các đối tượng phụ thuộc thông qua toán tử `new`. Cách làm này dẫn đến sự gắn kết chặt chẽ (Tight Coupling), gây khó khăn cho việc bảo trì và viết các bài kiểm thử tự động (Unit Tests) [15]. Nguyên lý IoC đảo ngược hoàn toàn quyền điều khiển này: việc khởi tạo và định đoạt vòng đời của đối tượng phụ thuộc được ủy quyền hoàn toàn cho một khung điều khiển trung tâm (IoC Container) [18].

2. **Cơ chế Tiêm phụ thuộc (Dependency Injection - DI)**:
   Là một dạng hiện thực hóa cụ thể của IoC [15]. Một lớp đối tượng chỉ cần khai báo giao diện (Interface) của dịch vụ mà nó cần trong hàm khởi tạo. Khung điều khiển sẽ tự động tìm kiếm, khởi tạo và "bơm" (inject) thể hiện tương ứng vào đối tượng đó khi khởi chạy:
   - Giúp giảm thiểu tối đa sự phụ thuộc ghép nối lỏng (Loose Coupling).
   - Cho phép dễ dàng thay thế một thành phần giả lập (Mock Service) trong quá trình kiểm thử mà không làm ảnh hưởng đến mã nguồn cốt lõi.

3. **Vòng đời xử lý yêu cầu tuần tự (Pipeline Request Lifecycle)**:
   Để kiểm soát chặt chẽ các yêu cầu mạng trước khi tiếp cận logic nghiệp vụ, kiến trúc hướng module thiết lập đường ống xử lý tuần tự [1, 18]:
   - *Tầng phòng hộ giới hạn tần suất (Rate Limiting)*: Ngăn chặn hiện tượng tấn công từ chối dịch vụ hoặc vét cạn tài nguyên.
   - *Tầng bảo vệ xác thực (Authentication Guards)*: Kiểm tra tính hợp lệ của danh tính người dùng.
   - *Tầng chuyển đổi và kiểm thực dữ liệu (Validation Pipes)*: Đảm bảo dữ liệu đầu vào tuân thủ tuyệt đối cấu trúc đối tượng truyền dữ liệu (Data Transfer Object - DTO).
   - *Tầng điều khiển (Controllers) và Tầng dịch vụ nghiệp vụ (Services)*: Điều hướng và xử lý tính toán chuyên sâu.
   - *Tầng can thiệp và định dạng phản hồi (Interceptors)*: Chuẩn hóa cấu trúc gói tin trả về cho toàn hệ thống.

---

### 2.1.3. Mô hình quan hệ đối tượng (ORM) và Thuộc tính giao dịch ACID trong Cơ sở dữ liệu
Hệ thống lưu trữ dữ liệu của nền tảng quản lý phòng trọ đòi hỏi tính toàn vẹn và nhất quán tuyệt đối, đặc biệt là các thông tin liên quan đến quyền sở hữu và số dư tài chính [2, 8]:

1. **Cơ chế Ánh xạ đối tượng - quan hệ (Object-Relational Mapping - ORM)**:
   Là kỹ thuật cầu nối giữa mô hình hướng đối tượng trong ngôn ngữ lập trình và mô hình quan hệ dữ liệu bảng biểu trong hệ quản trị cơ sở dữ liệu [2, 22]. ORM cho phép lập trình viên thao tác với dữ liệu dưới dạng các thực thể định kiểu an toàn (Type-safe), tự động hóa quá trình sinh câu lệnh truy vấn SQL, đồng thời quản lý lịch sử thay đổi cấu trúc bảng biểu (Database Migrations) một cách có hệ thống.

2. **Bảo toàn dữ liệu tài chính với bốn thuộc tính giao dịch ACID** [8]:
   Một giao dịch (Transaction) trong cơ sở dữ liệu là một chuỗi các thao tác xử lý dữ liệu đơn lẻ được thực hiện như một thể thống nhất, bắt buộc phải thỏa mãn trọn vẹn 4 thuộc tính:
   - **Atomicity (Tính nguyên tử)**: Đảm bảo toàn bộ các thao tác trong giao dịch phải cùng thực hiện thành công, hoặc nếu có một thao tác thất bại thì toàn bộ hệ thống phải quay trở về trạng thái ban đầu (Rollback). Trong bài toán trừ tiền ví và tạo bản ghi mua gói dịch vụ, không bao giờ xảy ra tình trạng tiền bị trừ nhưng gói hội viên không được kích hoạt.
   - **Consistency (Tính nhất quán)**: Dữ liệu trước và sau giao dịch phải luôn thỏa mãn mọi ràng buộc toàn vẹn của mô hình thực thể (như ràng buộc khóa ngoại, tính duy nhất của mã đơn hàng, số dư tài khoản không được âm) [2].
   - **Isolation (Tính cô lập)**: Nhiều giao dịch diễn ra đồng thời không được phép can thiệp hoặc nhìn thấy dữ liệu trung gian chưa hoàn tất của nhau, ngăn ngừa các hiện tượng đọc bẩn (Dirty Read) hoặc cập nhật mất mát (Lost Update) [8].
   - **Durability (Tính bền vững)**: Một khi giao dịch đã hoàn tất thành công, dữ liệu được cam kết ghi xuống thiết bị lưu trữ vật lý thông qua cơ chế ghi nhật ký trước (Write-Ahead Logging - WAL) và tồn tại an toàn kể cả khi hệ thống gặp sự cố mất điện đột ngột [8].

---

## 2.2. CƠ SỞ LÝ THUYẾT VỀ HỆ THỐNG THÔNG TIN ĐỊA LÝ (GIS) VÀ ĐỒ HỌA MẶT BẰNG

### 2.2.1. Chuẩn định dạng dữ liệu không gian GeoJSON và Hệ quy chiếu tọa độ WGS 84
Trong các ứng dụng bản đồ hiện đại, dữ liệu vị trí địa lý của phòng trọ và ranh giới hành chính được chuẩn hóa theo chuẩn quốc tế **GeoJSON (RFC 7946)** [10]:
- **Hệ quy chiếu trắc địa thế giới WGS 84 (EPSG:4326)**: Là hệ tọa độ tiêu chuẩn toàn cầu sử dụng phép đo góc kinh độ và vĩ độ dựa trên mô hình elipxoit của Trái Đất.
- **Cấu trúc hình học cơ bản (Geometric Primitives)**:
  - *Điểm (Point)*: Được biểu diễn bởi cặp tọa độ duy nhất theo quy ước $[kinh\ độ, vĩ\ độ]$.
  - *Chuỗi đường (LineString)*: Mảng liên tiếp các điểm biểu thị đoạn đường hoặc hướng di chuyển.
  - *Đa giác (Polygon)*: Vùng khép kín gồm danh sách tọa độ các đỉnh nối tiếp nhau, trong đó tọa độ của đỉnh bắt đầu và đỉnh kết thúc bắt buộc phải trùng khớp hoàn toàn.
  - *Tập hợp thực thể (FeatureCollection)*: Cấu trúc đóng gói toàn diện bao gồm thông tin hình học và các trường thuộc tính ngữ cảnh (metadata như tên quận, mã bưu chính, ranh giới tỉnh).

---

### 2.2.2. Mô hình tăng tốc đồ họa phần cứng WebGL 2.0 và Cơ chế phân lớp hiển thị
Để kết xuất hàng ngàn điểm dữ liệu phòng trọ cùng các đa giác ranh giới phức tạp mà không làm suy giảm tốc độ khung hình, hệ thống áp dụng công nghệ đồ họa vector dựa trên nền tảng **WebGL 2.0** [19]:
- **Nguyên lý tăng tốc phần cứng (Hardware Acceleration)**: Khác với các thư viện bản đồ cổ điển thực hiện vẽ đồ họa trên bộ xử lý trung tâm (CPU) dẫn đến nghẽn cổ chai, WebGL 2.0 chuyển giao toàn bộ tác vụ tính toán phép chiếu ma trận, biến đổi tọa độ và pha trộn màu sắc cho bộ xử lý đồ họa rời (**GPU**) thông qua các chương trình đổ bóng chuyên biệt (Vertex Shader và Fragment Shader).
- **Cơ chế phân lớp (Layer Compositing)**: Khung nhìn bản đồ được kết xuất song song thành nhiều tầng độc lập:
  - *Lớp gạch bản đồ nền (Raster Tile Layer)*: Tải các mảnh ảnh gạch chuẩn kích thước $256 \times 256$ pixel từ máy chủ bản đồ vệ tinh hoặc bản đồ giao thông.
  - *Lớp đa giác vector (Vector Polygon Layer)*: Đổ màu và tạo viền ranh giới quốc gia, vùng bán kính quét quanh trường đại học với độ trong suốt linh hoạt.
  - *Lớp phần tử giao diện tương tác (HTML Marker Layer)*: Ghim các thẻ giá tiền động trực tiếp trên nền bản đồ, hỗ trợ phóng to, thu nhỏ và di chuyển mượt mà ở tốc độ 60 khung hình/giây (FPS).

---

### 2.2.3. Cơ chế tính toán đa luồng bất đồng bộ với Web Worker API
Trong môi trường trình duyệt web, luồng giao diện chính (UI Main Thread) chịu trách nhiệm tiếp nhận tương tác người dùng, thực thi kịch bản và vẽ lại khung hình [17]. Khi người dùng tương tác với tập dữ liệu địa lý kích thước lớn (như tệp GeoJSON chứa hàng ngàn đỉnh đa giác ranh giới), nếu tác vụ giải mã và tính toán được thực hiện trực tiếp trên luồng chính sẽ dẫn đến hiện tượng "đóng băng" giao diện (UI Jank / Frame Drop) [6].

Dựa trên lý thuyết tính toán song song [6, 17], hệ thống áp dụng cơ chế **Dedicated Web Worker**:
- Worker hoạt động như một tiến trình CPU nền độc lập hoàn toàn với luồng giao diện chính.
- Worker đảm nhiệm việc tải dữ liệu, giải nén cấu trúc hình học, tính toán không gian và đóng gói dữ liệu vào cấu trúc bộ nhớ đệm dạng mảng (ArrayBuffer).
- Dữ liệu hoàn chỉnh được gửi ngược về luồng chính thông qua cơ chế chuyển quyền sở hữu bộ nhớ (`Transferable Objects`) mà không phát sinh chi phí sao chép dữ liệu (Zero-copy memory transfer), đảm bảo luồng giao diện người dùng luôn duy trì trạng thái phản hồi tức thì [17].

---

### 2.2.4. Thuật toán tính khoảng cách mặt cầu Haversine (Haversine Formula)
Trong ứng dụng tìm phòng trọ, bài toán lọc các phòng trọ nằm trong bán kính đường chim bay cách trường đại học hoặc cơ sở làm việc một khoảng cách $R_{max}$ đòi hỏi việc tính toán khoảng cách trắc địa giữa hai điểm tọa độ trên bề mặt Trái Đất [16].

Giả thiết Trái Đất là một khối cầu hoàn hảo có bán kính trung bình $R \approx 6.371\text{ km}$. Gọi tọa độ của hai điểm cần tính khoảng cách lần lượt là $(\phi_1, \lambda_1)$ và $(\phi_2, \lambda_2)$ (tính bằng đơn vị Radian), trong đó $\phi$ biểu thị vĩ độ và $\lambda$ biểu thị kinh độ.

**Hệ thức toán học của công thức Haversine do Roger W. Sinnott công bố** [16]:
- Độ biến thiên vĩ độ và kinh độ:
  $$\Delta\phi = \phi_2 - \phi_1, \quad \Delta\lambda = \lambda_2 - \lambda_1$$
- Hệ số góc phân nửa khoảng cách mặt cầu $a$:
  $$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cdot\cos(\phi_2)\cdot\sin^2\left(\frac{\Delta\lambda}{2}\right)$$
- Khoảng cách góc tâm $c$ (tính bằng radian):
  $$c = 2 \cdot \text{atan2}\left(\sqrt{a}, \sqrt{1 - a}\right)$$
- Khoảng cách đường chim bay thực tế $d$ trên bề mặt Trái Đất:
  $$d = R \cdot c$$

**Phân tích độ phức tạp thuật toán**:
- Thuật toán chỉ sử dụng các phép tính số học và lượng giác cơ bản, đạt độ phức tạp tính toán thời gian là **$O(1)$** và không gian lưu trữ là **$O(1)$** [4]. Nhờ đó, máy chủ có thể quét và lọc hàng chục ngàn phòng trọ xung quanh vị trí người dùng trong thời gian chỉ vài mili-giây.

---

### 2.2.5. Thuật toán tam giác hóa đa giác Earcut (Ear-Clipping Triangulation)
Phần cứng đồ họa (GPU) chỉ hỗ trợ dựng hình dựa trên các hình học nguyên thủy là điểm, đường thẳng và tam giác. Do đó, để vẽ một đa giác địa lý bất kỳ (như đường bao bán kính quét hay ranh giới lãnh thổ), bắt buộc phải phân rã đa giác đó thành một tập hợp các tam giác không chồng lấn lên nhau (quá trình Triangulation) [9, 11].

1. **Định lý Hai tai (Meisters' Two Ears Theorem, 1975)** [9]:
   Mọi đa giác đơn (không tự cắt) có từ 4 đỉnh trở lên luôn sở hữu ít nhất hai "tai" (Ear). Một đỉnh $V_i$ được gọi là tạo thành một "tai" hợp lệ nếu:
   - Tam giác tạo bởi ba đỉnh liên tiếp $(V_{i-1}, V_i, V_{i+1})$ là tam giác lồi (nằm hoàn toàn bên trong đa giác).
   - Không chứa bất kỳ đỉnh nào khác của đa giác nằm bên trong tam giác đó.

2. **Nguyên lý thuật toán Ear-Clipping (Earcut)** [11]:
   - *Bước 1*: Đa giác được khởi tạo thành một danh sách liên kết vòng kép chứa tọa độ các đỉnh [4].
   - *Bước 2*: Duyệt tuần tự qua các đỉnh, kiểm tra điều kiện tạo "tai" lồi hợp lệ.
   - *Bước 3*: Khi phát hiện một "tai" hợp lệ, thuật toán tiến hành "cắt" tam giác đó ra, lưu 3 chỉ số đỉnh vào bộ đệm chỉ mục (Index Buffer) và loại bỏ đỉnh $V_i$ khỏi danh sách liên kết vòng.
   - *Bước 4*: Lặp lại chu trình cho đến khi đa giác chỉ còn đúng 3 đỉnh cuối cùng (tạo thành tam giác khép lại).

Bằng việc kết hợp kỹ thuật băm không gian (Spatial Hashing) trên danh sách liên kết, thuật toán đạt độ phức tạp tiệm cận trung bình là **$O(n)$** (với $n$ là số lượng đỉnh của đa giác) [11], cho phép phân mảnh các đa giác phức tạp hàng ngàn đỉnh mà không gây suy giảm hiệu năng kết xuất.

---

## 2.3. CƠ SỞ LÝ THUYẾT VỀ AN TOÀN THÔNG TIN VÀ MẬT MÃ ỨNG DỤNG

### 2.3.1. Cơ chế xác thực phân tán phi trạng thái với JSON Web Token (JWT - RFC 7519)
Trong kiến trúc phần mềm phân tán hiện đại, mô hình xác thực dựa trên phiên làm việc truyền thống (Session-based) lưu trữ trạng thái tại bộ nhớ máy chủ bộc lộ hạn chế lớn khi hệ thống mở rộng theo chiều ngang (Horizontal Scaling) [1, 13].

Hệ thống áp dụng tiêu chuẩn mở **JSON Web Token (JWT - RFC 7519)** để xây dựng cơ chế xác thực phi trạng thái (Stateless Authentication) [5, 13]:
- **Cấu trúc chuẩn của chuỗi mã JWT**: Bao gồm 3 phần được mã hóa chuẩn Base64Url và phân cách nhau bởi dấu chấm (`.`):
  $$\text{JWT} = \text{Header} \mathbin{\Vert} "." \mathbin{\Vert} \text{Payload} \mathbin{\Vert} "." \mathbin{\Vert} \text{Signature}$$
  - *Header*: Khai báo kiểu token và thuật toán ký mã hóa sử dụng (ví dụ: HMAC SHA-256).
  - *Payload*: Chứa các trường dữ liệu danh tính người dùng (Claims) như mã định danh (`sub`), vai trò (`role`) và thời điểm hết hạn (`exp`).
  - *Signature*: Chữ ký số dùng để xác minh tính toàn vẹn của gói tin, được tạo thành từ công thức mật mã đối xứng:
    $$\text{Signature} = \text{HMAC-SHA256}\big(\text{base64UrlEncode}(\text{Header}) + "." + \text{base64UrlEncode}(\text{Payload}), \text{SecretKey}\big)$$
- **Mô hình Cặp khóa bảo vệ Token (Access Token & Refresh Token)**:
  - *Access Token*: Có vòng đời ngắn (15 phút), được gửi kèm trong tiêu đề HTTP `Authorization: Bearer <Token>` tại mỗi lượt gọi API. Do máy chủ chỉ cần giải mã chữ ký bằng khóa bí mật (`SecretKey`) để xác thực mà không cần truy vấn lại cơ sở dữ liệu, tốc độ phản hồi được tối ưu hóa tối đa [13].
  - *Refresh Token*: Có vòng đời dài (7 ngày), được bảo mật nghiêm ngặt. Khi Access Token hết hạn, ứng dụng client sẽ gửi Refresh Token lên máy chủ để xin cấp phát cặp khóa mới mà không bắt người dùng phải đăng nhập lại mật khẩu.

---

### 2.3.2. Thuật toán băm mật khẩu thích ứng chậm bcrypt và Kỹ thuật Muối (Salt)
Mật khẩu người dùng là thông tin nhạy cảm tối mật. Theo các nguyên lý an toàn dữ liệu hiện đại, việc sử dụng các hàm băm mật mã nhanh (như MD5, SHA-1, SHA-256) để lưu trữ mật khẩu đã bị nghiêm cấm vì các hàm này được thiết kế để tính toán nhanh, dẫn đến nguy cơ bị bẻ khóa hàng tỷ khóa mỗi giây khi hacker sử dụng phần cứng đồ họa chuyên dụng GPU/ASIC hoặc bảng tra cứu tính sẵn (Rainbow Table) [5, 14].

Hệ thống áp dụng thuật toán **bcrypt do Niels Provos và David Mazières phát triển** [14]:
1. **Dựa trên thuật toán mã hóa khối Blowfish**: bcrypt kế thừa cơ chế tạo bảng khóa phức tạp (Eksblowfish - Expensive Key Schedule), buộc phần cứng phải tiêu tốn một lượng lớn chu kỳ xung nhịp CPU và bộ nhớ tạm cho mỗi lần băm [14].
2. **Kỹ thuật chèn muối ngẫu nhiên (Cryptographic Salt)**:
   Trước khi tiến hành băm, một chuỗi ngẫu nhiên 16 bytes được tự động sinh ra và gắn kèm vào mật khẩu gốc. Nhờ có muối ngẫu nhiên, hai người dùng có mật khẩu hoàn toàn giống nhau vẫn sẽ sở hữu hai chuỗi băm lưu trữ trong cơ sở dữ liệu hoàn toàn khác biệt, triệt tiêu 100% khả năng tấn công bằng bảng băm tính sẵn Rainbow Table [5].
3. **Hệ số chi phí tính toán có thể điều chỉnh (Work Factor / Cost)**:
   bcrypt hỗ trợ tham số cấu hình độ khó $C$. Số vòng lặp xử lý nội bộ sẽ tăng theo quy mô hàm mũ:
   $$\text{Vòng lặp} = 2^C$$
   Khi thiết lập $C = 10$, thuật toán sẽ thực thi $2^{10} = 1.024$ vòng lặp mã hóa. Tham số này cho phép hệ thống chủ động làm chậm các cuộc tấn công vét cạn (Brute-force) mà vẫn duy trì thời gian phản hồi dưới $100\text{ ms}$ cho một lần đăng nhập của người dùng hợp lệ [14].

---

### 2.3.3. Thuật toán xác thực thông điệp dựa trên hàm băm HMAC SHA-256 (RFC 2104)
Trong các giao tiếp giữa các hệ thống máy chủ qua mạng Internet công cộng (như luồng nhận thông báo thanh toán Webhook từ ngân hàng), thông điệp rất dễ bị tin tặc chặn bắt, thay đổi nội dung (Data Tampering) hoặc gửi lặp lại gói tin cũ (Replay Attack) [1, 12].

Để đảm bảo tính xác thực nguồn gốc và tính toàn vẹn của dữ liệu, hệ thống sử dụng thuật toán **Mã xác thực thông điệp dựa trên hàm băm HMAC SHA-256 (RFC 2104) do Bellare, Canetti và Krawczyk phát minh** [12]:

**Công thức toán học của HMAC**:
$$\text{HMAC}(K, m) = \text{H}\Big(\big(K' \oplus \text{opad}\big) \parallel \text{H}\big((K' \oplus \text{ipad}) \parallel m\big)\Big)$$

*Trong đó*:
- $\text{H}$: Hàm băm mật mã an toàn một chiều SHA-256 (kích thước khối 64 bytes).
- $K$: Khóa bí mật chia sẻ chung giữa cổng thanh toán và máy chủ tiếp nhận (`PAYOS_CHECKSUM_KEY`).
- $K'$: Khóa dẫn xuất có độ dài chuẩn hóa bằng độ dài khối dữ liệu băm.
- $m$: Chuỗi dữ liệu chuẩn hóa của giao dịch, được tạo thành từ việc sắp xếp các trường khóa chính (`amount`, `cancelUrl`, `description`, `orderCode`, `returnUrl`) theo thứ tự từ điển alphabet.
- $\text{opad}, \text{ipad}$: Các hằng số đệm ngoài (outer padding - chuỗi lặp byte $0x5C$) và đệm trong (inner padding - chuỗi lặp byte $0x36$) [12].
- $\oplus$: Phép toán logic XOR bit; $\parallel$: Phép toán ghép chuỗi.

**Cơ chế bảo vệ**:
Máy chủ tiếp nhận sẽ tự động thực hiện phép toán băm HMAC SHA-256 độc lập trên nội dung gói tin nhận được. Chỉ khi kết quả chữ ký số tính toán trùng khớp hoàn toàn với chữ ký đính kèm trong tiêu đề yêu cầu, dữ liệu mới được công nhận là hợp lệ. Bất kỳ sự thay đổi nào dù chỉ một ký tự hoặc một con số trong số tiền thanh toán đều khiến giá trị băm biến đổi hoàn toàn (hiệu ứng tuyết lở - Avalanche Effect), bảo vệ an toàn tuyệt đối cho hệ thống [5, 12].

---

### 2.3.4. Nguyên lý Tính lũy kế (Idempotency) trong xử lý giao dịch tài chính phân tán
Trong hệ thống mạng phân tán, các sự cố chập chờn đường truyền mạng hoặc chậm trễ phản hồi HTTP có thể dẫn đến việc bên gửi tự động kích hoạt cơ chế gửi lại (Retry Pattern) nhiều lần cho cùng một gói tin sự kiện [1, 8]. Nếu hệ thống máy chủ tiếp nhận xử lý tuần tự một cách mù quáng, rủi ro **"cộng tiền hai lần" (Double-crediting)** hoặc **"trừ tiền hai lần"** sẽ xảy ra, gây tổn thất nghiêm trọng về tài chính.

**Định nghĩa toán học của Tính lũy kế (Idempotency)** [8]:
Một thao tác hoặc hàm số $f$ được gọi là có tính lũy kế nếu việc áp dụng thao tác đó nhiều lần liên tiếp vẫn mang lại kết quả trạng thái hệ thống giống hệt như khi áp dụng đúng một lần duy nhất:
$$\forall n \ge 1: \quad f^n(x) = f(x)$$

**Giải pháp hiện thực trong cơ sở dữ liệu**:
- Mỗi giao dịch thanh toán hoặc nạp tiền được gán một mã định danh đơn hàng duy nhất (`orderCode`).
- Cột `orderCode` được thiết lập chỉ mục duy nhất (`UNIQUE INDEX`) trong bảng lưu trữ giao dịch [8].
- Trước khi thực hiện cộng tiền, hệ thống kiểm tra trạng thái hiện tại của đơn hàng. Nếu trạng thái đã là `COMPLETED` (Đã hoàn tất), hệ thống sẽ lập tức dừng quy trình tính toán và trả về phản hồi thành công `200 OK`.
- Thao tác chuyển đổi trạng thái và cộng tiền được gói gọn trong một giao dịch nguyên tử (Atomic Database Transaction), loại bỏ triệt để xung đột truy cập đồng thời (Race Condition) [8].

---

### 2.3.5. Cơ chế xác thực số điện thoại viễn thông (SMS OTP) và Phòng chống gian lận
Để ngăn ngừa tình trạng tạo tài khoản ảo và đăng tin rác hàng loạt làm sai lệch dữ liệu thị trường, hệ thống xây dựng cơ chế định danh số điện thoại người dùng thông qua mã xác thực một lần (One-Time Password - OTP) qua mạng viễn thông [23]:
1. **Chuẩn hóa số điện thoại quốc tế theo chuẩn ITU-T E.164**:
   Mọi thuê bao di động nội địa Việt Nam được chuẩn hóa thành định dạng số quốc tế duy nhất: loại bỏ số `0` ở đầu và ghép mã quốc gia `+84`:
   $$P_{\text{E.164}} = \text{"+84"} \mathbin{\Vert} \text{SốThuêBao.slice}(1)$$
2. **Cơ chế phòng vệ chống gian lận cước viễn thông (SMS Toll Fraud Prevention)**:
   Do chi phí gửi tin nhắn SMS viễn thông là có thật, các đối tượng xấu có thể sử dụng công cụ tự động hóa (Bot) để kích hoạt liên tục hàng ngàn yêu cầu gửi mã OTP nhằm gây cạn kiệt tài chính của nền tảng (tấn công SMS Bombing). Hệ thống tích hợp hàng rào kiểm tra hành vi người dùng thông qua công nghệ Google reCAPTCHA: chỉ khi người dùng vượt qua bài kiểm tra xác thực không phải robot, máy chủ viễn thông mới tiến hành phát hành mã OTP 6 chữ số [23].
3. **Vòng đời và độ an toàn của mã OTP**:
   Mã số ngẫu nhiên có độ dài 6 chữ số được mã hóa và giới hạn thời gian hiệu lực nghiêm ngặt trong 5 phút. Sau khi xác thực thành công, tài khoản được cấp quyền đăng tin và thực hiện các giao dịch phòng trọ.

---

## 2.4. CƠ SỞ LÝ THUYẾT VỀ THANH TOÁN SỐ VÀ CƠ CHẾ ĐỐI SOÁT PHÂN TÁN

### 2.4.1. Tiêu chuẩn mã phản hồi nhanh quốc gia VietQR (Napas 24/7)
VietQR là chuẩn nhận diện thanh toán bằng mã phản hồi nhanh (QR Code) được triển khai bởi Công ty Cổ phần Thanh toán Quốc gia Việt Nam (**NAPAS**) và các ngân hàng thành viên, tuân thủ nghiêm ngặt theo **Quyết định số 1309/QĐ-NHNN của Thống đốc Ngân hàng Nhà nước Việt Nam** [3]:
- **Tuân thủ tiêu chuẩn quốc tế EMVCo**: Định dạng dữ liệu mã QR tuân theo tiêu chuẩn **EMVCo Merchant-Presented Mode (MPM)** dành cho thanh toán di động toàn cầu.
- **Cấu trúc chuỗi ký tự chuẩn hóa**:
  Chuỗi dữ liệu nhúng trong hình ảnh QR bao gồm các trường thông tin quy chuẩn:
  - *Mã định danh ngân hàng thụ hưởng (BIN - Bank Identification Number)*: Ví dụ `970423` đại diện cho Ngân hàng TMCP Tiên Phong (TPBank).
  - *Số tài khoản thụ hưởng*.
  - *Số tiền giao dịch chính xác*.
  - *Nội dung thanh toán chuẩn hóa*: Chứa tiền tố nhận diện và mã giao dịch hệ thống `TM{orderCode}`.
- **Ưu điểm vượt trội**:
  Khi người dùng sử dụng ứng dụng Mobile Banking của bất kỳ ngân hàng nào tại Việt Nam để quét mã, ứng dụng sẽ tự động trích xuất và điền tự động toàn bộ 100% các trường thông tin trên mà không yêu cầu người dùng phải nhập thủ công. Điều này triệt tiêu hoàn toàn các lỗi sai sót như chuyển nhầm số tài khoản, chuyển sai số tiền hoặc ghi sai cú pháp đối soát.

---

### 2.4.2. Kiến trúc Webhook thời gian thực và Mô hình Xác nhận kênh đôi (Dual-Channel Confirmation)
Trong việc tích hợp cổng thanh toán trực tuyến, mô hình giao tiếp giữa máy chủ ứng dụng và đối tác thanh toán quyết định tính kịp thời và độ tin cậy của quy trình xử lý giao dịch [1, 21]:

1. **Kiến trúc Webhook (Cơ chế Đẩy - Push Model)**:
   Thay vì máy khách phải liên tục gửi yêu cầu hỏi thăm dò máy chủ (Polling) gây lãng phí băng thông mạng và tài nguyên xử lý [1], cơ chế Webhook cho phép cổng thanh toán chủ động gửi một yêu cầu HTTP POST chứa thông tin biến động số dư sang máy chủ Trọ Mate ngay khi tiền vào tài khoản ngân hàng thụ hưởng qua mạng lưới Napas 24/7.

2. **Mô hình Xác nhận kênh đôi (Dual-Channel Confirmation)**:
   Để đảm bảo hệ thống luôn hoạt động ổn định và tin cậy trong mọi điều kiện thực tế (kể cả khi sự cố gián đoạn đường truyền Webhook xảy ra hoặc khi phát triển ứng dụng trên môi trường nội bộ Localhost không có địa chỉ IP công khai):
   - *Kênh thứ nhất (Kênh đẩy - Push)*: Tiếp nhận thông báo tức thời từ Webhook của cổng thanh toán có xác thực chữ ký số HMAC SHA-256 [12].
   - *Kênh thứ hai (Kênh thăm dò chủ động - Proactive Querying)*: Máy khách duy trì một chu kỳ thăm dò định kỳ ngắn (2.5 giây). Nếu đơn hàng vẫn ở trạng thái chờ (`PENDING`), máy chủ Trọ Mate sẽ chủ động gửi yêu cầu truy vấn trực tiếp lên giao diện lập trình đám mây của cổng thanh toán (`paymentRequests.get(orderCode)`). Nếu trạng thái trên cổng thanh toán đã chuyển thành `PAID` (Đã thanh toán), máy chủ sẽ lập tức kích hoạt quy trình cộng tiền vào ví và cập nhật trạng thái đơn hàng.

---

## 2.5. CƠ SỞ LÝ THUYẾT VỀ TRUY VẤN THÔNG TIN (IR) VÀ XỬ LÝ NGÔN NGỮ TỰ NHIÊN (NLP)

### 2.5.1. Quy trình chuẩn hóa chuỗi văn bản tiếng Việt và Lọc từ dừng
Trong các hệ thống tìm kiếm phòng trọ, người dùng thường nhập các câu truy vấn bằng ngôn ngữ tự nhiên không theo một quy chuẩn cố định (như viết có dấu, không dấu, viết hoa tùy tiện hoặc chứa các từ ngữ địa phương, lỗi gõ phím). Dựa trên nguyên lý tiền xử lý ngôn ngữ tự nhiên trong Truy vấn thông tin [7, 24], quy trình chuẩn hóa văn bản bao gồm các giai đoạn:

1. **Chuyển chữ thường (Lowercasing) và Khử khoảng trắng**: Toàn bộ chuỗi được chuyển về chữ thường, các khoảng trắng liên tiếp và ký tự xuống dòng được gộp thành một dấu cách đơn nhất.
2. **Khử dấu tiếng Việt dựa trên bảng băm ánh xạ (Diacritics Mapping)**:
   Xây dựng bảng ánh xạ trực tiếp cho 67 nguyên âm có dấu trong bảng chữ cái tiếng Việt (`à, á, ả, ã, ạ, ă, â, đ...`) thành các ký tự ASCII tương ứng, loại bỏ sự khác biệt giữa các bảng mã gõ (Unicode dựng sẵn, Tổ hợp, Telex, VNI).
3. **Hiệu đính lỗi chính tả ngữ âm thường gặp (Phonetic Misspelling Correction)**:
   Người dùng thường gặp lỗi phát âm hoặc gõ phím sai các cặp phụ âm/nguyên âm tương đồng. Quy trình áp dụng biểu thức chính quy để tự động nắn chỉnh:
   $$\text{"khep kinh"} \longrightarrow \text{"khep kin"}, \quad \text{"nong lang"} \longrightarrow \text{"nong lanh"}, \quad \text{"khoa van tey"} \longrightarrow \text{"khoa van tay"}$$
4. **Loại bỏ từ dừng (Stop Words Filtering)**:
   Từ dừng là những từ ngữ có tần suất xuất hiện rất cao nhưng không mang giá trị ngữ nghĩa phân loại cho việc lọc dữ liệu (ví dụ: *"cần", "tìm", "thuê", "ở", "gần", "tại", "cho", "giá", "tầm"*) [7]. Việc loại bỏ các từ này giúp hệ thống tập trung phân tích các thực thể then chốt.

---

### 2.5.2. Thuật toán trích xuất thực thể theo quy tắc và Ánh xạ từ đồng nghĩa
Sau khi chuỗi văn bản được làm sạch, hệ thống thực hiện kỹ thuật bóc tách khe ngữ nghĩa (Slot-filling Extraction) dựa trên tập luật và hệ thống từ điển đồng nghĩa chuyên ngành bất động sản [24]:
- **Trích xuất loại hình bất động sản**: Ánh xạ cụm từ người dùng sang định danh chuẩn, ưu tiên các cụm từ ghép dài trước (*"can ho mini", "chung cu mini", "nha nguyen can"* được nhận diện chính xác trước các từ đơn lẻ).
- **Trích xuất khoảng giá (Price Extraction)**:
  - Nhận diện khoảng cận trên và cận dưới: cụm từ *"3 den 5 trieu"* $\longrightarrow [\text{minPrice}: 3.000.000, \text{maxPrice}: 5.000.000]$.
  - Nhận diện ngưỡng chặn một phía: cụm từ *"duoi 4.5tr"* $\longrightarrow [\text{maxPrice}: 4.500.000]$.
  - Nhận diện mức giá mục tiêu kèm dung sai $\pm 20\%$: Khi người dùng chỉ nói *"tam 4 trieu"*, hệ thống tự động suy diễn khoảng giá tìm kiếm phù hợp từ $3.200.000\text{đ}$ đến $4.800.000\text{đ}$.
- **Trích xuất diện tích phòng**: Nhận diện các đơn vị đo lường diện tích chuẩn (*"tren 25m2"*, *"khoang 30 mét vuông"*).
- **Trích xuất địa danh và tiện ích**: Tự động so khớp với danh mục quận/huyện, phường/xã và danh sách tiện nghi phòng trọ (điều hòa, bình nóng lạnh, ban công, gác xép, thang máy).
- Phần văn bản còn sót lại sau khi bóc tách thực thể được lưu giữ làm từ khóa tìm kiếm toàn văn.

---

### 2.5.3. Mô hình tính điểm độ phù hợp và Xếp hạng tin đăng đa yếu tố (Weighted Relevance Scoring)
Dựa trên lý thuyết Hệ thống truy vấn thông tin (Information Retrieval - IR) [7], danh sách kết quả trả về không được sắp xếp ngẫu nhiên mà phải phản ánh chính xác mức độ liên quan của tin đăng đối với nhu cầu tìm kiếm của người dùng kết hợp với các chỉ số thương mại của nền tảng:

$$\text{RelevanceScore}(d, q) = \sum_{i} w_i \cdot f_i(d, q) + \text{Boost}_{\text{VIP}}(d) + \text{Boost}_{\text{Verified}}(d)$$

*Trong đó*:
- $q$: Câu truy vấn tìm kiếm của người dùng; $d$: Bản ghi tin đăng phòng trọ trong cơ sở dữ liệu.
- $f_i(d, q)$: Hàm kiểm tra sự xuất hiện của tiêu chí thứ $i$ trong tin đăng (trả về giá trị 1 nếu thỏa mãn hoặc 0 nếu không).
- $w_i$: Trọng số ưu tiên của từng tiêu chí nội dung, được định lượng khoa học:
  - Khớp nguyên cụm từ trong tiêu đề: $w = 15$
  - Khớp từ khóa đơn lẻ trong tiêu đề: $w = 10$
  - Khớp đúng địa bàn quận/huyện: $w = 8$
  - Khớp đúng địa bàn phường/xã: $w = 6$
  - Khớp tiện ích phòng trọ yêu cầu: $w = 7$
  - Khớp tên tòa nhà/dãy trọ: $w = 5$
  - Khớp địa chỉ đường phố: $w = 4$
  - Khớp từ khóa trong nội dung mô tả chi tiết: $w = 2$
- **Hệ số tăng cường thứ hạng tin đăng thương mại ($\text{Boost}$)**:
  - Tin đăng thuộc gói VIP Kim Cương: $\text{Boost}_{\text{VIP}} = +20$
  - Tin đăng thuộc gói VIP Vàng: $\text{Boost}_{\text{VIP}} = +12$
  - Tin đăng thuộc gói VIP Bạc: $\text{Boost}_{\text{VIP}} = +6$
  - Tin đăng đã được ban quản trị kiểm duyệt và xác thực địa chỉ thật: $\text{Boost}_{\text{Verified}} = +10$

Các tin đăng có tổng điểm $\text{RelevanceScore} \ge 2$ được sắp xếp theo thứ tự giảm dần của điểm số, đảm bảo những tin đăng chất lượng, khớp nhu cầu và có độ tin cậy cao nhất luôn tiếp cận người thuê trọ đầu tiên [7].

---

### 2.5.4. Mẫu thiết kế mở rộng tích hợp Trí tuệ nhân tạo (Mô hình Ngôn ngữ Lớn - LLM)
Để đảm bảo nguyên lý Mở - Đóng (Open-Closed Principle) trong kỹ thuật phần mềm: *Hệ thống phần mềm phải mở cho việc mở rộng tính năng mới nhưng đóng đối với việc chỉnh sửa mã nguồn cũ* [15], kiến trúc tìm kiếm được trừu tượng hóa bằng mẫu thiết kế Chiến lược (Strategy Pattern):
- Một hợp đồng giao diện trừu tượng được thiết lập đại diện cho bộ phân tích câu hỏi người dùng.
- Giai đoạn hiện tại sử dụng giải pháp Phân tích quy tắc (Rule-based NLP Parser) với ưu điểm tốc độ xử lý siêu nhanh ($< 2\text{ ms}$), không phụ thuộc mạng ngoài và chi phí vận hành bằng 0.
- Khi nền tảng mở rộng quy mô cần tích hợp các Mô hình Ngôn ngữ Lớn tiên tiến (như OpenAI GPT hoặc Google Gemini LLM), đội ngũ phát triển chỉ cần tạo thêm một lớp hiện thực mới dựa trên cùng giao diện đó mà toàn bộ đường ống lập chỉ mục, truy vấn cơ sở dữ liệu và kết xuất giao diện phía sau không phải thay đổi bất kỳ thành phần nào [15].

---

## 2.6. CƠ SỞ LÝ THUYẾT VỀ TÍNH TOÁN NGHIỆP VỤ TÀI CHÍNH VÀ TỰ ĐỘNG HÓA TÁC VỤ

### 2.6.1. Thuật toán bù trừ khấu hao gói dịch vụ theo thời gian thực (Prorated Billing Algorithm)
Trong các mô hình cung cấp dịch vụ phần mềm dạng thuê bao (SaaS - Software as a Service), bài toán nâng cấp gói dịch vụ hội viên đặt ra thách thức về công bằng tài chính: Chủ trọ đang sử dụng gói VIP Bạc (thời hạn 30 ngày) nhưng sau 10 ngày muốn nâng cấp ngay lên gói VIP Kim Cương để tăng tốc tìm khách thuê. Nếu hủy gói cũ mà không hoàn tiền thì gây bất công cho người dùng, còn nếu bắt người dùng đợi hết 20 ngày còn lại thì làm lỡ cơ hội kinh doanh của họ.

Hệ thống áp dụng **Thuật toán khấu hao bù trừ theo tỷ lệ thời gian sử dụng (Prorated Credit Algorithm)**:
1. **Xác định thời gian sử dụng còn lại chính xác**:
   $$\text{DaysRemaining} = \max\left(0, \frac{\text{ThờiĐiểmHếtHạn} - \text{ThờiĐiểmHiệnTại}}{86.400.000\text{ mili-giây}}\right)$$
2. **Tính đơn giá sử dụng mỗi ngày của gói dịch vụ hiện tại**:
   $$\text{DailyRate} = \frac{\text{GiáGóiHiệnTại}}{\text{TổngSốNgàyGóiHiệnTại}}$$
3. **Tính giá trị tín dụng hoàn bù còn lại (Prorated Credit)**:
   $$\text{ProratedCredit} = \left\lfloor \text{DaysRemaining} \times \text{DailyRate} \right\rfloor$$
4. **Tính số tiền thực tế chủ trọ cần thanh toán bổ sung để nâng cấp**:
   $$\text{SốTiềnCầnThanhToán} = \max\big(0, \text{GiáGóiMới} - \text{ProratedCredit}\big)$$

Thuật toán đảm bảo tính minh bạch tuyệt đối, tự động bảo lưu quyền lợi tài chính đã chi trả của khách hàng và kích thích tối đa nhu cầu sử dụng dịch vụ cao cấp trên nền tảng.

---

### 2.6.2. Cơ chế lập lịch tác vụ ngầm định kỳ (Task Scheduling với Cron Pattern)
Hệ thống sàn giao dịch hoạt động 24/7 đòi hỏi các tác vụ bảo trì dữ liệu phải diễn ra tự động hoàn toàn dưới nền mà không phụ thuộc vào thao tác kích hoạt của con người:
- **Chuẩn biểu thức thời gian UNIX Cron**: Sử dụng chuỗi định dạng 5 trường quy chuẩn để biểu diễn tần suất kích hoạt tác vụ tự động:
  $$\text{[Phút]} \quad \text{[Giờ]} \quad \text{[Ngày trong tháng]} \quad \text{[Tháng]} \quad \text{[Ngày trong tuần]}$$
- **Ứng dụng tự động hóa trong đề tài**:
  - *Quét đồng bộ trạng thái hết hạn*: Định kỳ rà soát các tin đăng và gói hội viên đã vượt quá mốc thời gian hiệu lực để tự động hạ bậc hiển thị về trạng thái tin thường.
  - *Tác vụ tự động đẩy bài (Auto-repost)*: Tự động kích hoạt mỗi 5 phút một lần để kiểm tra các tin đăng được chủ trọ cài đặt chế độ tự động làm mới, cập nhật lại mốc thời gian xuất bản mới nhất để duy trì bài đăng ở các vị trí đầu trang tìm kiếm.

---

## 2.7. TỔNG QUAN CÁC CÔNG NGHỆ VÀ CÔNG CỤ SỬ DỤNG TRONG ĐỀ TÀI

### 2.7.1. Nhóm công nghệ Giao diện người dùng (Frontend)
- **Next.js (App Router)** [20]: Framework React hiện đại hỗ trợ kiến trúc kết xuất hỗn hợp Server-Side Rendering (SSR) và React Server Components (RSC), tối ưu hóa tài nguyên tĩnh, định tuyến theo thư mục (File-system Based Routing) và tối ưu hóa SEO chuyên sâu.
- **React & TypeScript**: Nền tảng xây dựng giao diện người dùng theo mô hình hướng thành phần (Component-driven). Ngôn ngữ TypeScript bổ sung hệ thống kiểm tra kiểu tĩnh (Static Type Checking), giúp loại bỏ lỗi cú pháp ngay trong quá trình biên dịch và tăng cường khả năng tái cấu trúc mã nguồn an toàn.
- **Tailwind CSS**: Framework tạo kiểu giao diện dạng Utility-First thế hệ mới, tối ưu hóa kích thước gói mã nguồn CSS xuất xưởng, đảm bảo giao diện thích ứng linh hoạt (Responsive) trên mọi kích thước màn hình từ điện thoại thông minh, máy tính bảng đến máy tính để bàn.
- **Redux Toolkit & RTK Query**: Giải pháp quản lý trạng thái máy chủ (Server State) và trạng thái toàn cục (Client State) chuẩn mực, cung cấp cơ chế lưu trữ đệm thông minh (Caching), tự động làm mới dữ liệu thông qua cơ chế gắn nhãn (Tags Invalidation) và tối ưu hóa lưu lượng mạng.
- **MapLibre GL JS** [19]: Thư viện mã nguồn mở chuyên dụng kết xuất bản đồ số tương tác trên nền tảng WebGL 2.0 / GPU, hiển thị ghim giá tiền động, bán kính cách trường học và các lớp vector địa lý mượt mà.

---

### 2.7.2. Nhóm công nghệ Máy chủ và Cơ sở dữ liệu (Backend & Database)
- **NestJS** [18]: Nền tảng khung phát triển ứng dụng máy chủ cấp doanh nghiệp (Enterprise-grade) trên nền Node.js và TypeScript. Cung cấp kiến trúc module hóa chặt chẽ theo nguyên lý Clean Architecture, tích hợp sẵn hệ thống Tiêm phụ thuộc (Dependency Injection), các bộ lọc ngoại lệ (Exception Filters) và các lớp bảo vệ kiểm soát truy cập (Guards).
- **PostgreSQL** [2, 8]: Hệ quản trị cơ sở dữ liệu quan hệ đối tượng (ORDBMS) mã nguồn mở hàng đầu thế giới, nổi tiếng với sự tuân thủ nghiêm ngặt các tiêu chuẩn SQL, khả năng bảo toàn dữ liệu với giao dịch ACID, hỗ trợ lưu trữ số nguyên lớn `BigInt`, số tiền tệ chính xác cao `Decimal` và khả năng mở rộng không gian địa lý.
- **Prisma ORM** [22]: Công cụ quản lý quan hệ đối tượng thế hệ mới dành cho TypeScript, tự động sinh mã nguồn truy vấn bảo đảm an toàn kiểu dữ liệu từ lược đồ mô hình, hỗ trợ di chuyển cấu trúc dữ liệu tự động và thực thi các khối lệnh giao dịch tài chính nguyên tử.
- **Hệ thống thư viện bảo mật và điều phối**: Thư viện `bcrypt` mã hóa mật khẩu kèm muối ngẫu nhiên [14]; thư viện `Passport JWT` giải mã danh tính phân tán [13]; thư viện `Throttler` giới hạn tần suất truy cập bảo vệ cổng API; thư viện `Schedule` lập lịch các tiến trình ngầm tự động theo chu kỳ.

---

### 2.7.3. Nhóm dịch vụ bên thứ ba, Viễn thông và Cổng thanh toán
- **Cổng thanh toán PayOS** [21]: Cổng kết nối thanh toán tự động với hệ thống ngân hàng thương mại Việt Nam, cung cấp giao diện khởi tạo giao dịch nạp tiền, sinh mã VietQR và gửi thông báo biến động số dư qua Webhook có chữ ký bảo mật HMAC SHA-256 [12].
- **Hạ tầng viễn thông Firebase Phone Authentication** [23]: Dịch vụ của Google hỗ trợ gửi mã xác thực SMS OTP trực tiếp tới số điện thoại di động người dùng thật qua chuẩn E.164, tích hợp sẵn lớp phòng vệ chống tấn công tự động bằng Google reCAPTCHA.
- **Dịch vụ lưu trữ và phân phối đa phương tiện Cloudinary CDN**: Nền tảng đám mây tiếp nhận luồng dữ liệu hình ảnh, tự động nén tối ưu dung lượng định dạng thế hệ mới (WebP, AVIF) và phân phối nhanh chóng tới người dùng thông qua mạng lưới máy chủ biên toàn cầu (Content Delivery Network).

---

### 2.7.4. Nhóm công cụ hỗ trợ phát triển, kiểm thử và Vận hành (DevOps & Tools)
- **Docker & Docker Compose**: Công nghệ đóng gói môi trường phần mềm thành các bộ chứa (Containers) độc lập, cô lập dịch vụ cơ sở dữ liệu PostgreSQL, đảm bảo tính nhất quán tuyệt đối giữa môi trường phát triển thử nghiệm và môi trường máy chủ triển khai thực tế.
- **Hệ thống quản lý phiên bản Git & GitHub**: Quản lý lịch sử thay đổi mã nguồn phân tán, áp dụng quy trình phân nhánh tính năng (Git Feature Branch Workflow) và chuẩn hóa thông điệp cam kết phục vụ làm việc nhóm.
- **Swagger / OpenAPI Documentation**: Tự động sinh tài liệu giao tiếp API tương tác trực tiếp theo chuẩn quốc tế OpenAPI, hỗ trợ lập trình viên kiểm thử nhanh các điểm cuối (Endpoints) và cơ chế xác thực token một cách trực quan.
- **Bộ công cụ kiểm thử tự động Vitest & Playwright**:
  - *Vitest*: Khung kiểm thử đơn vị (Unit Testing) siêu tốc, kiểm thử tính đúng đắn của các hàm thuật toán (Haversine, Earcut, chuẩn hóa tiếng Việt, tính khấu hao).
  - *Playwright*: Khung kiểm thử tự động hóa đầu cuối (End-to-End Testing), giả lập hành vi người dùng thật trên trình duyệt để kiểm tra toàn bộ luồng đăng tin, nạp tiền và tìm kiếm.

---

### 2.7.5. Bảng ma trận đối sánh và luận giải lựa chọn giải pháp công nghệ

Nhằm làm sáng tỏ tính khoa học và thực tiễn trong việc lựa chọn các giải pháp công nghệ cho đề tài, bảng ma trận sau đây đối sánh các công nghệ được lựa chọn với các giải pháp công nghệ tương đương trên thị trường:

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

## TÀI LIỆU THAM KHẢO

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

# 🏠 Trọ Mate - Nền tảng Tìm kiếm & Quản lý Nhà trọ Thông minh

> **Tài liệu hướng dẫn phát triển, kiến trúc hệ thống và quy chuẩn kỹ thuật cho toàn bộ dự án Trọ Mate.**  
> *Lưu ý: Tài liệu này là Single Source of Truth (SSOT). Được thiết kế để một lập trình viên mới (kể cả Fresher/chưa biết gì về dự án) có thể đọc, hiểu bức tranh toàn cảnh, tự cài đặt và bắt đầu viết code được ngay.*

---

## 📑 Mục lục
1. [🌟 Giới thiệu dự án & Nghiệp vụ cốt lõi](#-1-giới-thiệu-dự-án--nghiệp-vụ-cốt-lõi)
2. [🏗️ Kiến trúc hệ thống & Luồng dữ liệu (Architecture & Data Flow)](#-2-kiến-trúc-hệ-thống--luồng-dữ-liệu-architecture--data-flow)
3. [🛠️ Công nghệ sử dụng & Vai trò](#-3-công-nghệ-sử-dụng--vai-trò)
4. [📁 Kiến trúc cây thư mục](#-4-kiến-trúc-cây-thư-mục)
5. [🗄️ Nền tảng Cơ sở dữ liệu (Database & Core ERD)](#-5-nền-tảng-cơ-sở-dữ-liệu-database--core-erd)
6. [🔐 Hệ thống Xác thực & Phân quyền (Authentication & Authorization)](#-6-hệ-thống-xác-thực--phân-quyền-authentication--authorization)
7. [🚀 Hướng dẫn cài đặt & Khởi chạy (Quickstart Guide)](#-7-hướng-dẫn-cài-đặt--khởi-chạy-quickstart-guide)
8. [🧪 Hướng dẫn kiểm thử (Testing) & Kiểm tra Code](#-8-hướng-dẫn-kiểm-thử-testing--kiểm-tra-code)
9. [📐 Quy chuẩn API & Luồng xử lý dữ liệu](#-9-quy-chuẩn-api--luồng-xử-lý-dữ-liệu)
10. [📖 Tài liệu API (Swagger UI)](#-10-tài-liệu-api-swagger-ui)
11. [🛠️ Hướng dẫn mở rộng & Thêm tính năng mới (Development Guide)](#-11-hướng-dẫn-mở-rộng--thêm-tính-năng-mới-development-guide)
12. [❓ Xử lý sự cố thường gặp (Troubleshooting & FAQ)](#-12-xử-lý-sự-cố-thường-gặp-troubleshooting--faq)
13. [🤝 Quy chuẩn làm việc nhóm & Git Workflow](#-13-quy-chuẩn-làm-việc-nhóm--git-workflow)
14. [📝 Nhật ký cập nhật kiến trúc (Changelog)](#-14-nhật-ký-cập-nhật-kiến-trúc-changelog)

---

## 🌟 1. Giới thiệu dự án & Nghiệp vụ cốt lõi

### 🎯 Bối cảnh & Mục tiêu
**Trọ Mate** là nền tảng số toàn diện kết nối **Người tìm trọ (sinh viên, người đi làm)** và **Chủ nhà trọ**. Dự án giải quyết các vấn nạn nhức nhối trong thị trường thuê trọ tại Việt Nam:
- **Tin giả, giá ảo, thông tin mập mờ**: Mọi số điện thoại và tin đăng đều được xác thực minh bạch qua hệ thống OTP và kiểm duyệt nghiêm ngặt.
- **Tìm kiếm khó khăn**: Tích hợp **bản đồ trực quan** theo bán kính xung quanh trường đại học/công ty và **trợ lý AI thông minh** gợi ý phòng theo nhu cầu thực tế (ngân sách, thói quen, khoảng cách).
- **Quản lý thủ công**: Cung cấp bộ công cụ số cho chủ trọ quản lý phòng, theo dõi lịch hẹn xem phòng của khách thuê và các gói dịch vụ đẩy tin VIP minh bạch.

---

### 👥 3 Nhóm đối tượng người dùng (User Personas & Roles)

| Nhóm người dùng | Vai trò (Role) | Chức năng chính trên hệ thống |
| :--- | :--- | :--- |
| **Người tìm trọ** (Renter) | `USER` | - Tìm kiếm, lọc phòng theo giá, khu vực, tiện ích, bản đồ và Trợ lý AI.<br>- Lưu tin yêu thích (`Favorite`), xem lịch sử đã lưu trên cả LocalStorage & Database.<br>- Tương tác trực tiếp chủ nhà: Gọi điện 1 chạm, Chat Zalo trực tiếp, hoặc Đặt lịch hẹn xem phòng (`ViewingAppointment`).<br>- Đánh giá, gửi báo cáo vi phạm phòng trọ sai sự thật (`Report`). |
| **Chủ nhà trọ** (Landlord) | `USER` *(đã xác thực SĐT)* | - **Quản lý bất động sản & phòng**: Quản lý dãy trọ (`Property`) và từng phòng trọ (`Room`) kèm thông tin người đại diện thuê.<br>- **Quản lý tin đăng (`Listing`)**: Đăng tin cho thuê, quản lý trạng thái, đo lường hiệu quả tin đăng.<br>- **Quản lý khách hàng tiềm năng (`LeadManager`)**: Thu thập và phân loại khách thuê từ nhiều nguồn (`WEBSITE_CALL`, `ZALO_CHAT`, `DIRECT_FORM`, `AI_ASSISTANT`), duyệt/xác nhận lịch hẹn xem phòng.<br>- **Quản lý hóa đơn & doanh thu (`InvoiceManager`)**: Lập hóa đơn thu tiền phòng tự động, tích hợp mã VietQR Napas 247 gạch nợ tự động, gửi hóa đơn & thông báo nhắc nợ Zalo ZNS đơn lẻ hoặc hàng loạt 1 chạm.<br>- **Ví & Dịch vụ**: Sở hữu Ví điện tử (`Wallet`) nạp tiền VietQR tự động, mua gói đẩy tin VIP theo ngày (`ListingPackage`) và gói hội viên (`MembershipPackage`). |
| **Quản trị viên** (Admin) | `ADMIN` | - Quản trị toàn bộ người dùng, duyệt/hạ tin đăng vi phạm.<br>- Xử lý khiếu nại, báo cáo từ người thuê.<br>- Cấu hình danh mục tiện ích (`Amenity`), quản lý bảng giá các gói dịch vụ.<br>- **Cổng Quản trị Admin chuyên biệt (`/admin`)**: Tách biệt hoàn toàn khỏi không gian người dùng thông thường, kiểm soát đa tầng bằng Next.js Edge Middleware & Client Synchronous Guard, điều hướng tức thì sau đăng nhập. |

---

### 💎 Quy chuẩn Nhận diện Tin đăng & Thiết kế Hệ thống (Design System & Listing Standards)

Hệ thống tuân thủ phong cách thiết kế hiện đại, sang trọng, tinh tế chuẩn các sàn BĐS hàng đầu (Batdongsan.com.vn):
1. **Quy tắc thứ tự hiển thị Huy hiệu (Badge Hierarchy)**:
   - **BẮT BUỘC hiển thị**: `[Xác thực] trước ➔ [Loại gói tin VIP] sau`.
   - Giữ giao diện tinh gọn, lịch sự; tuyệt đối không chèn text thừa thãi ("100%"), không lạm dụng shadow đậm, viền dày hoặc gradient lòe loẹt.
2. **Hệ thống Huy hiệu chuẩn hóa (`frontend/src/components/common/Badge.tsx`)**:
   - **Huy hiệu Xác thực (`VerifiedBadge`)**: Nền xanh ngọc lục bảo dịu mát (`bg-emerald-50 text-emerald-700 border border-emerald-200/70`) kèm icon `CheckCircle2`.
   - **Huy hiệu VIP Kim Cương (`VIP_DIAMOND`)**: Nền đỏ ánh trong suốt tinh tế (`bg-rose-500/15 text-rose-700 border border-rose-500/25`) kèm biểu tượng `Gem` đỏ đồng bộ.
   - **Huy hiệu VIP Vàng (`VIP_GOLD`)**: Nền vàng hổ phách dịu (`bg-amber-500/15 text-amber-800 border border-amber-500/25`) kèm icon `Crown`.
   - **Huy hiệu VIP Bạc (`VIP_SILVER`)**: Nền xám bạc kim loại (`bg-slate-100 text-slate-700 border border-slate-300/80`) kèm icon `Crown`.
3. **Nhận diện thương hiệu Zalo chuẩn mực (`frontend/src/components/common/ZaloIcon.tsx`)**:
   - Toàn bộ các điểm chạm kết nối Zalo (Nút Chat Zalo, Tab Zalo, Gửi nhắc nợ Zalo, Badge Zalo QR) đều sử dụng biểu tượng vector chính thức của Zalo (`#0068FF`), thay thế triệt để các biểu tượng đại diện tạm thời.

---

### 🗺️ Sơ đồ hành trình người dùng (User Journey)

```mermaid
flowchart TD
    Start([Truy cập Trọ Mate]) --> ChooseAction{Mục đích sử dụng?}

    %% Nhánh người tìm trọ
    ChooseAction -->|Tìm phòng| SearchMode[Tìm qua Bộ lọc / Bản đồ / AI Chat]
    SearchMode --> ViewDetail[Xem chi tiết phòng & Tiện ích]
    ViewDetail --> NeedAction{Hành động tiếp theo?}
    NeedAction -->|Lưu lại| SaveFavorite[Lưu vào Tin đã lưu]
    NeedAction -->|Muốn xem phòng| BookAppointment[Đặt lịch hẹn xem phòng]
    BookAppointment --> AuthCheck1{Đã đăng nhập?}
    AuthCheck1 -->|Chưa| LoginModal[Đăng nhập nhanh OTP / Google]
    AuthCheck1 -->|Đã có tài khoản| SubmitLead[Tạo lịch hẹn gửi Chủ trọ]

    %% Nhánh chủ trọ
    ChooseAction -->|Cho thuê phòng| LandlordZone[Vào mục Quản lý / Đăng tin]
    LandlordZone --> PhoneCheck{Đã xác thực SĐT?}
    PhoneCheck -->|Chưa| VerifyPhone[Bắt buộc xác thực OTP số điện thoại]
    PhoneCheck -->|Đã xác thực| CreateListing[Tạo Bất động sản -> Tạo Phòng -> Đăng tin]
    CreateListing --> BoostListing{Muốn tin nổi bật?}
    BoostListing -->|Có| BuyPackage[Nạp ví & Mua gói Đẩy tin VIP / Ghim tin]
    BoostListing -->|Không| WaitApproval[Tin hiển thị trên hệ thống]

    %% Điểm gặp nhau
    SubmitLead --> LandlordConfirm[Chủ trọ nhận thông báo & Xác nhận lịch]
    LandlordConfirm --> Completed([Hoàn tất giao dịch thuê trọ])
```

---

## 🏗️ 2. Kiến trúc hệ thống & Luồng dữ liệu (Architecture & Data Flow)

### 📐 Sơ đồ kiến trúc tổng thể Full-Stack

```mermaid
flowchart LR
    subgraph ClientLayer ["Client Layer (Trình duyệt người dùng)"]
        NextApp["Next.js 16 (App Router)<br>React 19 + Tailwind CSS"]
        RTKQuery["RTK Query (Server State Cache)"]
        ReduxStore["Redux Toolkit (Client State)"]
        NextApp <--> RTKQuery
        NextApp <--> ReduxStore
    end

    subgraph Gateway ["API Gateway / Backend (NestJS 11)"]
        NestApp["NestJS Server (Port 5000)"]
        Guards["Guards:<br>JwtAuthGuard (Global)<br>RolesGuard<br>PhoneVerificationGuard"]
        Pipes["Pipes:<br>ValidationPipe (class-validator)"]
        Controllers["Controllers:<br>/api/v1/auth<br>/api/v1/health<br>..."]
        Services["Services (Business Logic)"]
        PrismaService["Prisma ORM Client"]

        NestApp --> Guards --> Pipes --> Controllers --> Services --> PrismaService
    end

    subgraph DataLayer ["Data & External Services"]
        Postgres[(PostgreSQL 16<br>Docker Container)]
        Firebase["Firebase Phone Auth<br>(Xác thực SMS OTP)"]
        GoogleOAuth["Google Identity Services<br>(Google OAuth 2.0)"]
    end

    RTKQuery -- "REST API (Bearer JWT)" --> NestApp
    PrismaService <--> Postgres
    ClientLayer -- "Gửi mã SMS OTP" --> Firebase
    ClientLayer -- "One-Tap Login" --> GoogleOAuth
```

---

### 🧠 Triết lý Quản lý State trên Frontend (Dành cho Dev mới)

Một trong những câu hỏi phổ biến nhất của dev mới là: *"Tại sao trong `frontend/src/` vừa có Redux Toolkit, vừa có RTK Query, vừa có React Context? Khi nào thì dùng cái nào?"*

Quy tắc phân định chuẩn của dự án Trọ Mate:

```text
┌───────────────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND STATE MANAGEMENT RULES                        │
├───────────────────────┬───────────────────────────┬───────────────────────────────┤
│ Loại State            │ Nơi lưu trữ               │ Khi nào sử dụng?              │
├───────────────────────┼───────────────────────────┼───────────────────────────────┤
│ 1. Server State       │ RTK Query                 │ BẮT BUỘC cho toàn bộ dữ liệu  │
│    (Dữ liệu từ API)   │ (frontend/src/store/api/) │ lấy từ Backend: rooms, auth,  │
│                       │                           │ profile, appointments... Tự   │
│                       │                           │ động cache, refetch và sync.  │
├───────────────────────┼───────────────────────────┼───────────────────────────────┤
│ 2. Global App State   │ Redux Slice               │ Chỉ dùng cho state toàn cục   │
│    (Phiên làm việc)   │ (store/authSlice.ts)      │ của máy khách: token JWT,     │
│                       │                           │ user session, theme...        │
├───────────────────────┼───────────────────────────┼───────────────────────────────┤
│ 3. UI / Mockup State  │ React Context             │ Tạm thời lưu state mockup của │
│    (Giai đoạn dev)    │ (frontend/src/context/)   │ các trang chưa nối xong API   │
│                       │                           │ (ListingContext, Saved...). Sẽ│
│                       │                           │ chuyển dần sang RTK Query.    │
├───────────────────────┼───────────────────────────┼───────────────────────────────┤
│ 4. Local UI State     │ useState / useReducer     │ Dành riêng cho 1 component:   │
│                       │ (Bên trong Component)     │ đóng/mở modal, tab active...  │
└───────────────────────┴───────────────────────────┴───────────────────────────────┘
```

---

### ⚙️ Vòng đời một Request đi qua Backend (NestJS Request Lifecycle)

Khi một request từ Frontend được gửi đến Backend, nó lần lượt đi qua các lớp bảo vệ sau trước khi chạm vào Database:

```mermaid
sequenceDiagram
    autonumber
    actor Client as Frontend (RTK Query)
    participant Throttler as ThrottlerGuard (Chống Spam/DDoS)
    participant AuthGuard as JwtAuthGuard (Xác thực Bearer Token)
    participant PhoneGuard as PhoneVerificationGuard (Kiểm tra SĐT)
    participant Pipe as ValidationPipe (Kiểm tra DTO)
    participant Ctrl as Controller
    participant Svc as Service (Nghiệp vụ)
    participant DB as Prisma / PostgreSQL
    participant Interceptor as TransformInterceptor (Chuẩn hóa Response)

    Client->>Throttler: Gửi HTTP Request kèm Bearer Token
    Throttler->>AuthGuard: Thỏa mãn tần suất gọi
    AuthGuard->>PhoneGuard: Token hợp lệ (hoặc endpoint @Public)
    PhoneGuard->>Pipe: Đã xác thực SĐT (nếu có @RequirePhoneVerification)
    Pipe->>Ctrl: Dữ liệu body đúng định dạng DTO
    Ctrl->>Svc: Điều hướng nghiệp vụ
    Svc->>DB: Truy vấn dữ liệu qua Prisma
    DB-->>Svc: Dữ liệu thô từ Database
    Svc-->>Ctrl: Kết quả xử lý
    Ctrl-->>Interceptor: Trả về data
    Interceptor-->>Client: Trả về JSON { success: true, statusCode: 200, data: ... }
```

---

### 📸 2.4. Kiến trúc Tải ảnh Trì hoãn (Deferred Upload Pattern to Cloudinary)

Trong quy trình đăng tin phòng trọ (`/dang-tin`), hệ thống áp dụng triết lý **Deferred Upload (Trì hoãn tải ảnh lên mạng cho đến khi người dùng hoàn tất bài đăng)**:

```mermaid
flowchart TD
    subgraph Step3 ["Bước 3: Nội dung & Hình ảnh (Client-Side Preview)"]
        DropFiles[Người dùng chọn / kéo thả ảnh] --> CreateBlob[Tạo URL.createObjectURL trong RAM trình duyệt]
        CreateBlob --> InstantPreview[Hiển thị xem trước tức thì - 0ms Lag]
        InstantPreview --> EditMedia[Người dùng chọn ảnh bìa / Xóa ảnh không ưng]
        EditMedia -.->|KHÔNG gọi Cloudinary| NoNetwork[Không phát sinh request mạng & rác CDN]
    end

    subgraph Step4 ["Bước 4: Gói tin & Xuất bản (Atomic Batch Upload)"]
        ClickSubmit[Bấm Đăng tin ngay] --> BatchUpload[Gửi batch File objects lên /api/v1/upload/multiple]
        BatchUpload --> CloudinaryCDN[Backend ký signed upload lên Cloudinary CDN]
        CloudinaryCDN --> GetCdnUrls[Nhận về danh sách https://res.cloudinary.com/...]
        GetCdnUrls --> BackendGuard{Kiểm duyệt Backend}
        BackendGuard -->|Chứa blob: hoặc không phải HTTP| Reject[Từ chối HTTP 400]
        BackendGuard -->|100% Cloudinary CDN| SaveDB[(Lưu ListingImage vào PostgreSQL)]
    end

    Step3 --> Step4
```

- **Lợi ích kiến trúc**:
  1. **Tránh lãng phí tài nguyên (Zero Orphaned Assets)**: Người dùng chọn 10 ảnh rồi đóng tab/hủy form sẽ không để lại hàng trăm megabyte rác trên Cloudinary.
  2. **Trải nghiệm mượt mà (0ms UX)**: Kéo thả, đổi ảnh bìa, xóa ảnh diễn ra tức thì trong RAM trình duyệt.
  3. **Toàn vẹn dữ liệu (Data Integrity)**: Database chỉ lưu URL Cloudinary chính thức (`https://res.cloudinary.com/...`), tuyệt đối không cho phép URL tạm (`blob:`) tồn tại trong cơ sở dữ liệu.

---

### 🗺️ 2.5. Kiến trúc Bản đồ Số Thông minh & Tìm kiếm Không gian (Smart Map Discovery & Spatial Radius Engine)

> 📖 **Tài liệu Kỹ thuật & Nghiệp vụ Chi tiết**: [docs/chuc-nang-ban-do-so-tim-phong.md](docs/chuc-nang-ban-do-so-tim-phong.md)

Hệ thống bản đồ tương tác (`/ban-do`) được xây dựng theo chuẩn **WebGL 2.0 / GPU Accelerated** với **MapLibre GL JS v6** kết hợp hai nguồn bản đồ chất lượng cao (**Google Roadmap & Google Satellite Hybrid**) cùng cơ chế phân luồng **Dedicated Web Worker tĩnh**, đạt hiệu năng 60–120 FPS phần cứng mượt mà, độ phân giải sắc nét chuẩn Retina và tối ưu hóa 100% theo phong cách tinh tế của các sàn BĐS hàng đầu (Batdongsan.com.vn):

```mermaid
flowchart TD
    subgraph Client ["Frontend: Bộ điều hướng không gian (Client-Side Spatial Engine)"]
        subgraph Worker ["Web Worker (Background Thread)"]
            WorkerFile["/maplibre/maplibre-gl-worker.mjs"] --> GeoJsonParse[Parse & Index GeoJSON Data]
            GeoJsonParse --> EarcutTess[Thuật toán Earcut phân mảnh đa giác tam giác]
        end

        subgraph MainThread ["UI & GPU Render Pass (60-120 FPS)"]
            EarcutTess --> VertexVRAM[Đẩy Vertex Mesh vào GPU VRAM]
            VertexVRAM --> WebGLShading[Shading đồng bộ 100% cùng Raster Basemap Tiles]
            WebGLShading --> BoundaryFill[Lớp phủ ranh giới quốc gia màu xanh ngọc #008d7d]
            WebGLShading --> BoundaryLine[Đường viền biên giới #005a49 sắc nét]
            
            ZoomCheck{Mức độ Zoom?}
            ZoomCheck -->|Zoom < 8.5 (Toàn cảnh)| MacroView[Hiện lớp phủ VN, ẩn toàn bộ ghim chi tiết, hiện Toast chỉ dẫn]
            ZoomCheck -->|Zoom >= 8.5 (Khu vực)| MicroView[Lớp phủ mờ dần, hiện ghim giá nền tối nhám viền trắng]
            
            MarkerClick[Click vào ghim trên bản đồ] --> ElevatedPopup[Mở Popup Card z-index 9999 nổi bật trên cùng]
            ElevatedPopup --> MultiTabLink[Mở chi tiết phòng sang Tab mới target=_blank]
            CardClick[Click thẻ phòng ở danh sách bên trái] --> TwoWaySync[Đồng bộ 2 chiều: Highlight ghim + Mở chi tiết Tab mới]
        end
    end

    subgraph BasemapTiles ["Hạ tầng Gạch Bản đồ Số"]
        GoogleRoadmap[Google Roadmap Tiles việt hóa] -.-> WebGLShading
        GoogleSatellite[Google Satellite Hybrid] -.-> WebGLShading
    end
```

#### 💡 Các giải pháp kỹ thuật & Thuật toán cốt lõi đã áp dụng:

1. **Khử hoàn toàn độ trễ hiển thị (Zero CPU Projection Latency - GPU-Native Shading)**:
   - **Bài toán**: Khi dùng thẻ DOM `<svg>` đè lên canvas, mỗi khi người dùng kéo rê/zoom, JavaScript main thread phải duyệt qua hàng nghìn điểm tọa độ, gọi `map.project(coord)` liên tục và cập nhật React state. Quá trình này gây độ trễ 1–2 frame (bị khựng/delay trôi theo sau bản đồ).
   - **Giải pháp Senior**: Loại bỏ hoàn toàn SVG ngoài DOM. Tích hợp trực tiếp lớp dữ liệu đa giác **GADM 4.1 Cartography** (4,473 điểm tọa độ trên 45 polygon bao gồm đất liền hình chữ S, Phú Quốc, Côn Đảo, Cát Bà, Hoàng Sa, Trường Sa) vào sâu trong **MapLibre Style Pipeline** dưới dạng 2 layer WebGL (`vietnam-boundary-fill` và `vietnam-boundary-line`). GPU render cả mảnh bản đồ nền và lớp phủ màu xanh ngọc trong cùng 1 Render Pass duy nhất, tạo cảm giác hòa vào làm một siêu mượt (60–120 FPS).

2. **Cấu hình Dedicated Web Worker tĩnh cho MapLibre GL 6 trong Next.js**:
   - Trong môi trường Next.js/Webpack, MapLibre GL v6 không thể tự resolve đường dẫn blob worker do các chính sách đóng gói module.
   - Giải pháp: Đặt trực tiếp file `maplibre-gl-worker.mjs` và `maplibre-gl-shared.mjs` vào thư mục `public/maplibre/` và cấu hình qua `maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')`. Worker chạy ngầm song song, giải phóng hoàn toàn UI thread.

3. **Chuẩn hóa Topology GeoJSON (RFC 7946 Counter-Clockwise Winding Rule)**:
   - MapLibre GL và bộ giải thuật Earcut yêu cầu vòng ngoài (exterior ring) của đa giác phải quay ngược chiều kim đồng hồ (CCW).
   - Toàn bộ dữ liệu tọa độ quốc gia được chuẩn hóa chiều quay tọa độ hình học, giúp thuật toán tam giác hóa trên WebGL khởi tạo tức thì không sinh lỗi rỗng/đảo ngược lỗ thủng.

4. **Thuật toán phân tầng hiển thị theo Zoom (Level-of-Detail & Zoom Thresholding)**:
   - Phân định rõ 2 trạng thái trải nghiệm qua ngưỡng `ZOOM_MARKER_THRESHOLD = 8.5`:
     - **Góc nhìn toàn cảnh (`Zoom < 8.5`)**: Mặc định khởi tạo `zoom: 4.5`, tâm điểm `[108.0, 16.0]`, giới hạn `minZoom: 4.2` và `maxBounds: [[88.0, 0.0], [128.0, 30.0]]`. Bản đồ bao trọn dải đất Việt Nam và các nước láng giềng Đông Nam Á (khớp 100% Batdongsan), ẩn toàn bộ ghim tin đăng để chống rối mắt, hiển thị thanh hướng dẫn nổi dưới đáy.
     - **Góc nhìn chi tiết (`Zoom >= 8.5`)**: Lớp phủ quốc gia tự động mờ dần và ẩn đi (`maxzoom: 8.5`), nhường không gian cho các ghim giá phòng hiển thị rõ nét trên từng tuyến đường, ngõ ngách.

5. **Thuật toán Phân giải Tọa độ (`resolveCoordinates`) & Chống đè Ghim (Anti-Overlap Collision)**:
   - **Bảo toàn 100% GPS chính xác**: Nếu bài đăng đã có tọa độ thực tế hợp lệ trong phạm vi lãnh thổ Việt Nam (`lat: 8.0–24.0`, `lng: 102.0–110.0`), hệ thống giữ nguyên tọa độ gốc từ GPS mà không làm sai lệch vị trí của chủ trọ.
   - **Deterministic Centroid Jitter Fallback**: Chỉ khi bài đăng thiếu tọa độ GPS hoặc tọa độ (0, 0), hệ thống mới kích hoạt cơ chế fallback về tâm điểm Quận/Huyện hoặc Tỉnh/TP kết hợp hàm băm ID tin đăng sinh độ lệch vi mô ngẫu nhiên giả lập (200m–600m), đảm bảo các phòng cùng tòa nhà/cùng phường không bao giờ bị đè chồng khít lên một điểm duy nhất.
   - **Chống đè chữ màn hình**: Quét Bounding Box trên màn hình (`MIN_DISTANCE_X: 70px`, `MIN_DISTANCE_Y: 26px`) ưu tiên hiển thị ghim theo thứ hạng VIP (Kim Cương ➔ Vàng ➔ Bạc ➔ Xác thực ➔ Thường), tự động phân tách cánh hoa khi zoom sâu (zoom >= 15).

6. **Kiến trúc Thẻ Tin Đăng Nổi (Elevated Popup Card & Multi-Tab UX)**:
   - Thẻ popup xuất hiện ngay trên đầu ghim khi click với `z-index: 9999` (nổi trên mọi layer bản đồ), hiển thị đầy đủ ảnh phòng, badge VIP chuẩn màu (Kim Cương đỏ, Vàng hổ phách), giá thuê, diện tích và Quận.
   - **Trải nghiệm Multi-Tab chuẩn sàn BĐS lớn**: Tất cả các liên kết xem chi tiết (từ danh sách thẻ bên trái, ảnh popup hay nút `"Chi tiết ↗"`) đều được cấu hình mở trong **Tab trình duyệt mới** (`target="_blank" rel="noopener noreferrer"`). Người dùng có thể thoải mái xem thông tin chi tiết nhiều phòng mà **không bao giờ bị mất vị trí bản đồ hay các bộ lọc đang quét**.
   - **Bảo mật XSS & Chống gãy DOM**: Tự động escape toàn bộ các ký tự đặc biệt (`&`, `<`, `>`, `"`, `'`) của tiêu đề, slug và hình ảnh trước khi đưa vào template HTML popup.
   - **Cách ly sự kiện**: Cách ly hoàn toàn sự kiện cuộn chuột (`container.addEventListener("wheel", e => e.stopPropagation())`) giúp người dùng lăn chuột đọc thông số phòng mà không gây nhảy zoom bản đồ bên dưới.

7. **Thiết kế tập trung không gian bản đồ (Distraction-Free UI)**:
   - Tự động ẩn icon AI Chatbot trôi nổi (`AIChatPopup`) khi người dùng truy cập route `/ban-do`. Góc dưới bên phải bản đồ hoàn toàn thoáng đãng, người dùng vẫn có thể truy cập Trợ lý AI bất cứ lúc nào qua thanh Header trên cùng.

8. **Tối ưu Vòng đời & Triệt tiêu Render Thrashing (Lifecycle & Event Throttling)**:
   - Chuyển đổi bộ lắng nghe sự kiện `zoom` liên tục sang `zoomend` / `moveend`, ngăn chặn hàng chục lượt re-render React thừa thãi trong quá trình người dùng lăn chuột thu phóng.
   - Dọn dẹp bộ nhớ triệt để (`markersRef.current.forEach(m => m.remove())` và giải phóng `popupRef`, `landmarkMarkerRef`) ngay trong hook dọn dẹp khi unmount, bảo đảm không rò rỉ detached DOM nodes.


---

### 🧭 2.6. Cơ Chế Nhận Diện Vai Trò Kép & Điều Hướng Thông Minh (Smart Dual-Role & Context-Preserved Navigation)

> 📖 **Tài liệu Kỹ thuật & Nghiệp vụ Chi tiết**: [docs/co-che-phan-quyen-va-dieu-huong-thong-minh.md](docs/co-che-phan-quyen-va-dieu-huong-thong-minh.md)

Hệ thống định danh nhị phân tự động phân biệt giữa **Chủ trọ / Doanh nghiệp** và **Người thuê / Người nhượng phòng** tại thời điểm đăng nhập bằng thuật toán Deterministic Persona Classification (< 1.5ms, không scoring, không write amplification), kết hợp cơ chế bảo toàn tuyệt đối 100% ngữ cảnh tìm kiếm của người dùng và bộ chuyển đổi vai trò thông minh (Dual-Role Switcher) trên Header.

---

### 💳 2.7. Luồng Nạp Tiền Ví Tự Động Qua Cổng Thanh Toán PayOS & VietQR (Automated Wallet Deposit Engine)

> 📖 **Tài liệu Kỹ thuật & Nghiệp vụ Chi tiết**: [docs/luong-nap-tien-vi-payos.md](docs/luong-nap-tien-vi-payos.md)

Hệ thống thanh toán ví điện tử tự động kết hợp chuẩn Open Banking VietQR và cổng thanh toán PayOS:
- **Kiến trúc Chế độ kép (Dual Mode)**: Tự động chuyển đổi mượt mà giữa chế độ Sandbox/Mock (hỗ trợ nút 1-click giả lập nạp tiền không tốn chi phí cho local dev) và Live Mode kết nối Napas 24/7.
- **Xác nhận Kênh đôi (Dual-Channel Confirmation)**: Kết hợp Webhook bảo mật bằng chữ ký số HMAC SHA256 với cơ chế Polling chủ động truy vấn PayOS API (Proactive Polling) giúp giao dịch tự động hoàn tất ngay cả trên môi trường localhost không có domain công khai hay ngrok tunnel.
- **Bảo toàn Toàn vẹn Tài chính (Idempotency Guard)**: Khóa trạng thái giao dịch ở tầng PostgreSQL (`Transaction.orderCode` BigInt) kết hợp `prisma.$transaction` đảm bảo tuyệt đối không phát sinh lỗi cộng tiền 2 lần.

---

### ⚡ 2.6. Kiến trúc Giao tiếp Thời gian thực Socket.IO (Event-Driven Realtime Layer)

Hệ thống bổ sung tầng giao tiếp thời gian thực 2 chiều (Bidirectional Realtime Communication) dựa trên **Socket.IO** (v4.8.1) giúp đồng bộ số liệu và thông báo giữa khách thuê và chủ trọ mà không cần F5:

```mermaid
sequenceDiagram
    autonumber
    actor Tenant as Khách thuê (Tenant)
    participant Client as Next.js (Socket.IO Client)
    participant Gateway as NestJS (RealtimeGateway /realtime)
    participant Service as Business Service (Leads/Listings)
    participant DB as PostgreSQL
    actor Landlord as Chủ trọ (Landlord CRM)

    Note over Landlord,Gateway: Landlord đăng nhập -> Socket gia nhập room: user_{posterId}
    Tenant->>Client: Bấm Đặt lịch hẹn xem phòng / Đổi giờ hẹn
    Client->>Service: POST /api/v1/appointments
    Service->>DB: Lưu ViewingAppointment & cập nhật trạng thái Lead
    Service->>Gateway: notifyAppointmentCreated / notifyAppointmentUpdated
    Gateway-->>Landlord: Emit sự kiện appointment:created / appointment:updated
    Note over Landlord: SocketContext nhận sự kiện -> RTK Query invalidateTags(['Lead', 'Appointment']) -> Toast Success
```

* **Cơ chế hoạt động**:
  1. **Khởi tạo kết nối & Xác thực**: `SocketContext.tsx` kết nối tới namespace `/realtime` với transport `["polling", "websocket"]`. `RealtimeGateway.ts` giải mã JWT Bearer token và cho socket gia nhập phòng riêng: `client.join("user_" + userId)`.
  2. **Nhảy số Lượt xem (`listing:viewed`)**: Khi khách xem chi tiết bài đăng, `ListingsService.findOne()` tự động tăng `viewCount` và bắn tín hiệu về phòng của chủ trọ.
  3. **Khách bấm Zalo / SĐT (`lead:created`)**: Kích hoạt cơ chế *Silent Cache Invalidation*, danh sách khách hàng và các số liệu thống kê tự động cập nhật ngầm mà không hiển thị toast làm phiền.
  4. **Lịch hẹn xem phòng (`appointment:created` & `appointment:updated`)**:
     - *Đặt lịch mới*: Bắn thông báo `toast.success("Khách hàng [Tên] vừa đặt lịch hẹn xem [Tin]")`.
     - *Thay đổi lịch hẹn*: Bắn thông báo `toast.success("Khách hàng [Tên] vừa thay đổi lịch hẹn xem [Tin]")`.

---

### 💳 2.7. Quy trình Rút tiền Tự động PayOS Payout & Tra cứu Tài khoản VietQR NAPAS

Hệ thống hỗ trợ Chủ trọ thanh khoản số dư doanh thu trực tiếp về tài khoản ngân hàng cá nhân qua cổng **PayOS Payout**:

```mermaid
flowchart TD
    Start([Chủ trọ yêu cầu Rút tiền]) --> SelectBank[Chọn Ngân hàng & Nhập Số tài khoản]
    SelectBank --> LookupQR[API POST /api/v1/bank-account/lookup]
    LookupQR --> VietQRCheck[Tra cứu tên chủ tài khoản tự động qua VietQR NAPAS]
    VietQRCheck --> ConfirmName{Đúng tên chủ tài khoản?}
    ConfirmName -->|Sai / Không khớp| ReEnter[Yêu cầu nhập lại]
    ConfirmName -->|Chính xác| InputAmount[Nhập số tiền cần rút tối thiểu 50.000đ]
    InputAmount --> CheckBalance{Số dư khả dụng đủ?}
    CheckBalance -->|Không đủ| AlertBalance[Báo lỗi không đủ số dư]
    CheckBalance -->|Đủ| CreatePayout[POST /api/v1/wallet/withdraw]
    CreatePayout --> PendingTx[Tạo giao dịch PENDING & Ký mã HMAC SHA256]
    PendingTx --> CallPayOS[Gọi PayOS Payout API]
    CallPayOS --> PayOSCallback{PayOS Webhook kết quả}
    PayOSCallback -->|Thành công| DeductBalance[Trừ số dư Ví & Phát socket wallet:updated]
    PayOSCallback -->|Thất bại| Rollback[Hủy giao dịch & Giữ nguyên số dư]
```

---

### 🤖 2.8. Kiến trúc Module Trí Tuệ Nhân Tạo (AI Copilot & Smart Listing Generation)

> 📖 **Tài liệu Kỹ thuật & Nghiệp vụ Chi tiết**: [docs/kien-truc-module-ai-tro-mate.md](docs/kien-truc-module-ai-tro-mate.md)

Hệ thống tích hợp Module AI đa phương thức cấp doanh nghiệp dựa trên **Google Gemini SDK** kết hợp mô hình phòng thủ nhiều lớp và kiến trúc Senior Clean Architecture:
- **Adapter Pattern (`ILlmProvider`)**: Độc lập hóa hoàn toàn nhà cung cấp mô hình (Gemini, OpenAI, Mock Sandbox) giúp chống Vendor Lock-in và hỗ trợ phát triển offline 100% không tốn token.
- **Circuit Breaker Service & Timer Leak Cleanup**: Ngắt mạch tự động sau 3 lần lỗi liên tiếp để bảo vệ backend, chuyển sang Fallback mẫu thông minh. Khử hoàn toàn rò rỉ Event Loop bằng cách hủy chủ động timer `clearTimeout` trong `Promise.race`.
- **Semantic Query Parser & Tiếng Lóng Sinh Viên**: Bóc tách tự nhiên ngữ nghĩa, phủ định ("không chung chủ", "không gác"), tiếng lóng ngân sách ("2 củ rưỡi" ➔ 2.500.000đ), tên viết tắt trường ĐH và tiện ích khép kín.
- **Multi-Province Regional Isolation**: Bóc tách cấp độ tỉnh thành (Hà Nội, TP.HCM, Đà Nẵng, Bình Dương,...) và áp dụng bộ lọc cách ly địa phương nghiêm ngặt. Tuyệt đối không để rò rỉ tin đăng TP.HCM khi người dùng tìm kiếm tại Hà Nội; phản hồi trung thực khi một khu vực chưa có tin đăng.
- **Two-Tier Platform Knowledge Engine & Deterministic Security Guardrails**: Nắm rõ 100% tính năng Trọ Mate (Nạp ví PayOS, gói đẩy tin VIP, chốt hóa đơn & nhắc nợ Zalo ZNS, đặt lịch xem phòng, đo cự ly bản đồ MapLibre). Chặn đứng tuyệt đối 100% nỗ lực khai thác biến môi trường `.env`, Database Credentials, JWT Secrets hay kỹ thuật Prompt Injection/Jailbreak.
- **Trợ lý Tạo Tin Đăng Thông Minh 3 Phong Cách (`AITitleDescModal.tsx` & `AiListingGeneratorService`)**: Hỗ trợ đầy đủ 3 phong cách (Lịch sự & Chuyên nghiệp, Trẻ trung & Sinh viên, Ngắn gọn & Súc tích) kèm định dạng tiền tệ chuyên nghiệp, đồng bộ 100% giữa Frontend UI và Backend API.
- **Two-Stage RAG & Business-Aware Ranking**: Khi tìm phòng qua Chatbot (`/tro-mate-ai`), hệ thống truy vấn trực tiếp từ PostgreSQL với Lean Projection (3-5ms), kết hợp hệ số tăng điểm ưu tiên cho tin VIP Diamond/Gold, bảo toàn quyền lợi của chủ trọ.
- **Bộ Kiểm Thử Tự Động Hóa Toàn Diện (`backend/scripts/ai-eval/test-ai-automation.js`)**: 24/24 kịch bản kiểm thử (Smoke, Functional, Edge Case, RAG, Slang NLP, Geo-Fencing, Security Guardrail, SLA Latency) đạt tỷ lệ vượt qua **100% PASS** với độ trễ trung bình ~1120ms (đáp ứng xuất sắc SLA < 3000ms).

---

## 🛠️ 3. Công nghệ sử dụng & Vai trò

### 🎨 Frontend
| Công nghệ | Phiên bản | Vai trò & Lý do sử dụng |
| :--- | :--- | :--- |
| **Next.js** (App Router) | `16.x` | Framework React hỗ trợ Server-Side Rendering (SSR) & Server Components tối ưu SEO cho việc tìm kiếm phòng trọ. |
| **React** | `19.x` | Thư viện UI cốt lõi. |
| **TypeScript** | `5.x` | Đảm bảo an toàn kiểu dữ liệu (Type Safety) từ compile-time. |
| **Tailwind CSS** | `4.x` | Thiết kế giao diện nhanh chóng, linh hoạt và đồng bộ Design System. |
| **shadcn/ui** | - | Bộ component UI nguyên tử chất lượng cao, dễ tùy biến và chuẩn accessibility. |
| **Redux Toolkit** | `2.x` | Quản lý state toàn cục dự đoán được (Client State). |
| **RTK Query** | `2.x` | Quản lý Server State, caching, tự động refetch theo tag và đồng bộ dữ liệu với Backend. |
| **Playwright** | `1.50.x`| Kiểm thử E2E (End-to-End) mô phỏng hành vi người dùng trên trình duyệt thật. |
| **Vitest** | `3.x` | Kiểm thử Unit Test các hàm tiện ích và logic giao diện với tốc độ cực nhanh. |
| **VietQR (Napas 247)** | `vietqr.io` | Chuẩn mã QR thanh toán ngân hàng tự động kèm STK, số tiền và nội dung gạch nợ. |
| **Zalo Official Vector** | SVG | Chuẩn nhận diện biểu tượng vector chính thức của Zalo tích hợp linh hoạt trong giao diện. |
| **MapLibre GL JS** | `5.x` | Thư viện bản đồ số mã nguồn mở kết xuất WebGL 2.0 / GPU, vector tiles OpenFreeMap, hiển thị pin động và vùng bán kính GeoJSON. |
| **Socket.IO Client** | `4.8.x` | Thư viện kết nối thời gian thực 2 chiều từ client, tự động quản lý room, heartbeat và fallback polling. |

### ⚙️ Backend
| Công nghệ | Phiên bản | Vai trò & Lý do sử dụng |
| :--- | :--- | :--- |
| **NestJS** | `11.x` | Framework Backend Enterprise theo mô hình Dependency Injection, Modular và Controller-Service-Repository chuẩn chỉ. |
| **Google Generative AI SDK** | `0.24.x` | Tích hợp mô hình Google Gemini 2.0 Flash phục vụ viết tin đăng và trợ lý AI tìm phòng thông minh. |
| **Socket.IO & IoAdapter** | `4.8.x` / `11.x` | Hạ tầng thời gian thực hướng sự kiện của NestJS (`@nestjs/platform-socket.io`), namespace `/realtime` và room isolation. |
| **PayOS Payout API** | REST / HMAC | Cổng chi hộ giải ngân tự động về tài khoản ngân hàng chủ trọ với chữ ký số bảo mật HMAC SHA256. |
| **TypeScript** | `5.x` | Đảm bảo tính nhất quán type giữa Backend và Frontend. |
| **Prisma ORM** | `6.x` | ORM thế hệ mới cho Node.js/TypeScript, tự sinh kiểu dữ liệu chính xác và quản lý database migrations an toàn. |
| **PostgreSQL** | `16.x` | Hệ quản trị cơ sở dữ liệu quan hệ mạnh mẽ, hỗ trợ mở rộng không gian địa lý (PostGIS sau này cho bản đồ phòng trọ). |
| **JWT & Passport** | `11.x` / `0.7.x` | Xác thực người dùng phi trạng thái (Stateless Authentication) với cặp Access Token & Refresh Token bảo mật. |
| **bcrypt** | `5.x` | Băm mật khẩu an toàn với Salt Rounds trước khi lưu vào `AuthIdentity.passwordHash`. |
| **@nestjs/throttler** | `6.x` | Giới hạn tần suất gọi API (Rate Limiting) phòng chống tấn công brute-force và spam OTP. |
| **Swagger / OpenAPI** | `11.x` | Tự động tạo tài liệu API tương tác trực tiếp (`/api/docs`), hỗ trợ JWT Authorize. |
| **Class Validator & Transformer** | `0.14.x` | Tự động xác thực và biến đổi dữ liệu request body (DTO). |
| **Helmet** | `8.x` | Tự động thiết lập các HTTP headers bảo mật ngăn chặn tấn công XSS, Clickjacking... |
| **Vitest + SWC** | `3.x` | Test runner thay thế Jest với trình biên dịch SWC hỗ trợ decorator siêu tốc. |

### 🐳 Hạ tầng (Infrastructure & DevOps)
| Công nghệ | Vai trò & Lý do sử dụng |
| :--- | :--- |
| **Docker & Docker Compose** | Đóng gói môi trường cơ sở dữ liệu PostgreSQL chuẩn hóa, nhất quán trên mọi máy tính lập trình viên. |
| **GitHub Actions** | Tự động chạy CI (Continuous Integration): Linting, Type checking, Testing và Build khi tạo PR / Push code. |

---

## 📁 4. Kiến trúc cây thư mục

```text
tro-mate/
├── .github/
│   └── workflows/
│       └── ci.yml                     # Pipeline CI tự động (Lint, Typecheck, Test, Build)
├── backend/                           # DỰ ÁN BACKEND (NestJS + Prisma)
│   ├── prisma/
│   │   ├── migrations/
│   │   │   └── 20260910000000_init/
│   │   │       └── migration.sql      # File DDL SQL migration khởi tạo toàn bộ bảng
│   │   ├── schema.prisma              # Định nghĩa 24 Enums & 26 Models domain chuẩn
│   │   └── seed.ts                    # Script nạp dữ liệu mẫu (Admin, Tiện ích, Gói thành viên, Phòng)
│   ├── src/
│   │   ├── ai/                        # Module Trí Tuệ Nhân Tạo (Gemini 2.0 Flash + RAG)
│   │   │   ├── core/                  # Hạ tầng Adapter ILlmProvider & CircuitBreakerService
│   │   │   ├── dto/                   # DTO bóc tách dữ liệu chat & sinh bài đăng
│   │   │   ├── services/              # AiCopilotService (RAG tìm phòng), AiListingGeneratorService
│   │   │   ├── ai.controller.ts       # REST & Streaming endpoints (/api/v1/ai)
│   │   │   └── ai.module.ts           # Module NestJS AI độc lập
│   │   ├── auth/                      # Module Xác thực & Phân quyền (Authentication & Authorization)
│   │   │   ├── decorators/            # @Public, @CurrentUser, @Roles, @RequirePhoneVerification
│   │   │   ├── dto/                   # RegisterDto, LoginDto, GoogleLoginDto, VerifyPhoneDto...
│   │   │   ├── guards/                # JwtAuthGuard (Global), RolesGuard, PhoneVerificationGuard
│   │   │   ├── interfaces/            # JwtPayload ({ sub, role }), AuthResponse, IOtpService
│   │   │   ├── services/
│   │   │   │   ├── firebase-admin.service.ts # Xác thực Token từ Firebase Phone Auth
│   │   │   │   └── notification-otp.service.ts # In-memory OTP service (môi trường dev/test)
│   │   │   ├── strategies/            # JwtStrategy (Passport validate JWT payload)
│   │   │   ├── auth.controller.ts     # REST API endpoints cho xác thực & SĐT
│   │   │   ├── auth.service.ts        # Nghiệp vụ: băm mật khẩu, cấp token, Google OAuth, SĐT
│   │   │   └── auth.module.ts         # Module cấu hình JwtModule, Passport, Throttler
│   │   ├── common/                    # Các thành phần tái sử dụng toàn Backend
│   │   │   ├── filters/
│   │   │   │   └── http-exception.filter.ts    # Chuẩn hóa định dạng lỗi API trả về
│   │   │   ├── interceptors/
│   │   │   │   └── transform.interceptor.ts    # Chuẩn hóa format dữ liệu thành công { success: true, data: ... }
│   │   │   └── pipes/                 # Custom validation pipes
│   │   ├── config/                    # Cấu hình hệ thống & validate biến môi trường
│   │   │   ├── app.config.ts          # Định nghĩa object cấu hình chuẩn
│   │   │   └── env.validation.ts      # Class-validator kiểm tra file .env khi khởi động
│   │   ├── health/                    # Module kiểm tra tình trạng server & database
│   │   │   ├── health.controller.ts   # GET /api/v1/health (Swagger docs)
│   │   │   ├── health.controller.spec.ts
│   │   │   ├── health.module.ts
│   │   │   └── health.service.ts
│   │   ├── prisma/                    # Module tích hợp Prisma
│   │   │   ├── prisma.service.ts      # Quản lý kết nối an toàn & ngắt kết nối PostgreSQL
│   │   │   └── prisma.module.ts       # Global module cung cấp PrismaService
│   │   ├── app.module.ts              # Root Module kết nối toàn bộ hệ thống
│   │   └── main.ts                    # Entry point: Swagger, Helmet, CORS, Global Pipes
│   ├── test/                          # Thư mục E2E/Integration tests
│   ├── vitest.config.ts               # Cấu hình test runner Vitest + SWC
│   ├── tsconfig.json
│   ├── tsconfig.build.json
│   ├── nest-cli.json
│   ├── eslint.config.mjs
│   ├── .env.example                   # Mẫu cấu hình môi trường Backend
│   └── package.json
├── frontend/                          # DỰ ÁN FRONTEND (Next.js App Router + RTK Query)
│   ├── e2e/
│   │   └── home.spec.ts               # Test E2E giao diện thực tế với Playwright
│   ├── public/
│   │   ├── images/
│   │   │   └── zalo.svg               # Biểu tượng vector SVG Zalo chính thức
│   │   └── logo.jpg
│   ├── src/
│   │   ├── middleware.ts              # Next.js Edge Middleware bảo vệ /admin, chặn truy cập trái phép
│   │   ├── app/                       # Next.js App Router (Layouts, Pages, Routes)
│   │   │   ├── admin/                 # Cổng Quản trị Toàn sàn (Admin Portal - Phân quyền độc lập)
│   │   │   │   ├── cau-hinh/          # Cấu hình danh mục tiện ích & hệ thống
│   │   │   │   ├── khieu-nai/         # Xử lý khiếu nại & báo cáo vi phạm phòng trọ
│   │   │   │   ├── nguoi-dung/        # Quản trị người dùng, phân quyền & khóa/mở tài khoản
│   │   │   │   ├── tai-chinh/         # Quản trị doanh thu & dòng tiền nạp/rút PayOS toàn sàn
│   │   │   │   ├── tin-dang/          # Quản lý, kiểm duyệt & cấp huy hiệu xác thực tin đăng
│   │   │   │   ├── layout.tsx         # Layout Guard đồng bộ: chặn FOUC, return null tức thì nếu sai quyền
│   │   │   │   └── page.tsx           # Dashboard Quản trị điều hành, KPI & biểu đồ tăng trưởng
│   │   │   ├── ban-do/                # Trang bản đồ tìm phòng trọ
│   │   │   ├── bang-gia/              # Trang bảng giá gói dịch vụ & VIP
│   │   │   ├── dang-tin/              # Trang đăng tin cho thuê (Quy trình 4 bước)
│   │   │   ├── phong-tro/             # Trang danh sách & lọc phòng trọ
│   │   │   │   └── [slug]/page.tsx    # Chi tiết phòng trọ (Ảnh, Tiện ích, Chủ nhà, Nút Chat Zalo)
│   │   │   ├── quan-ly/               # Trang quản trị dành cho chủ trọ (Dashboard CRM)
│   │   │   │   ├── day-tro/           # Quản lý bất động sản, dãy trọ & từng phòng
│   │   │   │   ├── doanh-thu-hoa-don/ # Quản lý thu chi, hóa đơn, tạo VietQR & gửi nhắc Zalo
│   │   │   │   ├── goi-dich-vu/       # Quản lý gói hội viên & nâng cấp VIP
│   │   │   │   ├── khach-hang/        # Quản lý khách hàng tiềm năng (Leads) & Lịch hẹn xem phòng
│   │   │   │   ├── tai-khoan/         # Cài đặt tài khoản & cấu hình tài khoản ngân hàng VietQR
│   │   │   │   └── tin-dang/          # Quản lý danh sách tin đăng & hiệu quả hiển thị
│   │   │   ├── thong-bao/             # Trung tâm thông báo hệ thống
│   │   │   ├── tin-da-luu/            # Trang tin đã lưu (Favorites)
│   │   │   ├── tro-mate-ai/           # Trang AI tìm trọ thông minh
│   │   │   ├── layout.tsx             # Root Layout bọc <Providers> & <Header>/<Footer>
│   │   │   ├── providers.tsx          # Client Component bọc Redux Provider & AuthContext
│   │   │   ├── page.tsx               # Trang chủ (Homepage)
│   │   │   └── globals.css            # Global styles (Tailwind CSS v4)
│   │   ├── components/                # UI Components phân theo domain/feature
│   │   │   ├── admin/                 # Components Cổng Quản trị Admin (AdminSidebar, AdminTopbar)
│   │   │   ├── auth/
│   │   │   │   ├── AuthModal.tsx      # Modal đăng nhập / đăng ký & điều hướng thông minh theo role
│   │   │   │   ├── OTPModal.tsx       # Modal nhập mã OTP 6 chữ số (Firebase Phone Auth)
│   │   │   │   └── PhoneVerifiedBanner.tsx  # Banner yêu cầu xác thực SĐT (cho user Google)
│   │   │   ├── ai/                    # Components AI tìm trọ thông minh
│   │   │   ├── common/                # Components dùng chung toàn hệ thống
│   │   │   │   ├── Badge.tsx          # Hệ thống huy hiệu chuẩn: Badge, VerifiedBadge, VipBadge, ListingStatusBadge
│   │   │   │   ├── ZaloIcon.tsx       # Component vector biểu tượng Zalo chính thức
│   │   │   │   ├── Header.tsx         # Thanh điều hướng Edge-to-Edge chuẩn BĐS (bắt lỗi ?unauthorized=1)
│   │   │   │   ├── Footer.tsx         # Chân trang thông tin & liên hệ
│   │   │   │   ├── NotificationDropdown.tsx # Dropdown thông báo thời gian thực
│   │   │   │   └── SavedDropdown.tsx  # Xem nhanh tin đã lưu
│   │   │   ├── home/                  # Components trang chủ
│   │   │   │   ├── BestChoiceSection.tsx # Section Phòng trọ tốt nhất theo danh mục & vị trí
│   │   │   │   ├── FeaturedListings.tsx # Danh sách tin đăng nổi bật
│   │   │   │   ├── HeroSearch.tsx     # Thanh tìm kiếm lớn trang chủ
│   │   │   │   └── LocationSection.tsx # Khám phá trọ theo khu vực
│   │   │   ├── listing/               # Components tin đăng & chi tiết phòng
│   │   │   │   ├── ListingCard.tsx    # Thẻ phòng trọ chuẩn hóa: [Xác thực] trước, [VIP] sau
│   │   │   │   ├── ContactLandlordModal.tsx # Modal liên hệ: Gọi điện, Chat Zalo xịn, Đặt lịch hẹn
│   │   │   │   ├── ListingFilters.tsx # Bộ lọc danh sách phòng
│   │   │   │   └── ReportModal.tsx    # Báo cáo tin đăng vi phạm
│   │   │   ├── dashboard/             # Bộ công cụ quản lý toàn diện cho Chủ trọ
│   │   │   │   ├── LeadManager.tsx    # Quản lý khách hàng tiềm năng, lịch hẹn & nút nhắn Zalo
│   │   │   │   ├── InvoiceManager.tsx # Lập hóa đơn, tự tạo VietQR Napas 247, gửi nhắc Zalo đơn/hàng loạt
│   │   │   │   ├── PropertyManager.tsx # Quản lý cơ sở nhà trọ, danh sách phòng & khách đại diện
│   │   │   │   ├── ListingManager.tsx # Quản lý tin đăng, đo lường hiệu quả hiển thị VIP
│   │   │   │   ├── DashboardSidebar.tsx # Sidebar menu điều hướng, số dư ví & badge Zalo QR
│   │   │   │   ├── UpgradeVipModal.tsx # Modal nâng cấp tin lên VIP Kim Cương/Vàng/Bạc theo ngày
│   │   │   │   ├── PushListingModal.tsx # Modal đẩy tin làm mới lượt hiển thị
│   │   │   │   └── VerifyListingModal.tsx # Hướng dẫn & gửi hồ sơ kiểm duyệt tin xác thực
│   │   │   ├── map/                   # Components bản đồ tương tác tìm phòng
│   │   │   └── ui/                    # Primitive UI components (Button, Input, Modal, Dropdown...)
│   │   ├── context/                   # React Context (UI State & Adapters)
│   │   │   ├── AuthContext.tsx        # Adapter đồng bộ phiên đăng nhập giữa Redux và UI
│   │   │   ├── InvoiceContext.tsx     # Quản lý hóa đơn & trigger gửi Zalo ZNS
│   │   │   ├── LeadContext.tsx        # Quản lý danh sách khách tiềm năng & lịch hẹn
│   │   │   ├── ListingContext.tsx     # Adapter dữ liệu tin đăng
│   │   │   ├── PropertyContext.tsx    # Adapter dữ liệu bất động sản & phòng
│   │   │   └── SavedContext.tsx       # Quản lý tin đã lưu (Đồng bộ Hybrid: LocalStorage & Backend API)
│   │   ├── data/                      # Dữ liệu tĩnh / mock data
│   │   ├── lib/
│   │   │   ├── constants.ts           # Hằng số toàn ứng dụng
│   │   │   ├── firebase.ts            # Khởi tạo Firebase SDK & hàm gửi/xác thực OTP
│   │   │   ├── utils.ts               # Hàm tiện ích (cn, format tiền VND, format ngày...)
│   │   │   └── utils.test.ts          # Unit test cho hàm utils (Vitest)
│   │   ├── store/                     # Quản lý State tập trung (Redux Toolkit + RTK Query)
│   │   │   ├── api/
│   │   │   │   ├── baseApi.ts         # Base RTK Query: base URL, tự đính kèm Authorization header, Cache tags
│   │   │   │   ├── aiApi.ts           # Endpoints AI: sinh tin đăng, chat trợ lý ảo
│   │   │   │   └── authApi.ts         # Endpoints: login, register, google, send OTP, verify phone...
│   │   │   ├── authSlice.ts           # Redux slice lưu token, profile & đồng bộ cookie tromate_role
│   │   │   ├── authSlice.spec.ts      # Unit test authSlice (Vitest)
│   │   │   ├── login-navigation-quick.test.ts # Test ma trận điều hướng phân quyền (Admin / Chủ trọ / Khách)
│   │   │   ├── hooks.ts               # useAppDispatch, useAppSelector chuẩn TypeScript
│   │   │   └── index.ts               # Khởi tạo Redux Store tương thích Next.js SSR
│   │   └── types/                     # Định nghĩa kiểu dữ liệu TypeScript toàn Frontend
│   │       └── google.d.ts            # Type declaration cho Google Identity Services
│   ├── playwright.config.ts
│   ├── vitest.config.ts
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── eslint.config.mjs
│   ├── .env.example                   # Mẫu cấu hình: API URL, Firebase credentials
│   └── package.json
├── docker-compose.yml                 # Khởi chạy PostgreSQL 16 qua Docker
├── .env.example                       # Mẫu cấu hình gốc
├── .gitignore
├── package.json                       # Script điều khiển chung từ thư mục gốc
└── README.md                          # Tài liệu hướng dẫn chính (SSOT)
```

### Cấu trúc feature backend hiện tại

Backend được chia theo **nghiệp vụ/aggregate**, không chia máy móc mỗi Prisma model thành một NestJS module:

```text
backend/src/
├── accounts/
│   ├── users/                 # Quản trị người dùng dành cho ADMIN
│   └── billing/               # Wallet, Transaction, Subscription, lịch sử mua gói
├── auth/                      # Đăng ký, đăng nhập, JWT, OTP và xác thực số điện thoại
├── catalog/                   # Amenity, MembershipPackage, ListingPackage
├── discovery/                 # SearchQuery, SearchCriteria và Recommendation
├── engagement/
│   ├── favorites/             # Tin đã lưu
│   ├── interactions/          # Lịch sử tương tác với tin đăng
│   ├── leads/                 # Lead và ViewingAppointment
│   ├── notifications/         # Thông báo của người dùng
│   ├── preferences/           # UserPreference
│   └── reports/               # Báo cáo vi phạm và xử lý của admin
├── listings/                  # Listing và ListingImage
├── properties/                # Property và Room
├── common/                    # Pagination DTO, response, filter và Prisma error mapping
├── health/                    # Public health check
└── prisma/                    # PrismaService dùng chung toàn backend
```

Controller chỉ đảm nhận HTTP routing, validation, authentication/authorization và chuyển dữ liệu sang service. Truy vấn Prisma, transaction, ownership check và quy tắc nghiệp vụ phải nằm trong service.

---

## 🗄️ 5. Nền tảng Cơ sở dữ liệu (Database & Core ERD)

### 📊 Sơ đồ quan hệ thực thể cốt lõi (Core Domain ERD)

Hệ thống sở hữu **26 Models** và **25 Enums** trong Prisma (bao gồm enum `ListingPackageTier`). Dưới đây là sơ đồ quan hệ giữa các thực thể trung tâm:

```mermaid
erDiagram
    User ||--o| PhoneNumber : "có duy nhất (1 - 0..1)"
    User ||--o{ AuthIdentity : "định danh đăng nhập (PHONE / GOOGLE)"
    User ||--|| Wallet : "sở hữu ví cá nhân"
    User ||--o{ Property : "sở hữu nhà trọ (Chủ trọ)"
    User ||--o{ Listing : "đăng tin cho thuê"
    User ||--o{ Favorite : "lưu tin yêu thích"
    User ||--o{ Lead : "thể hiện sự quan tâm"
    User ||--o{ Subscription : "mua gói thành viên"

    Property ||--|{ Room : "chứa nhiều phòng trọ"
    Room ||--o{ Listing : "tạo tin đăng cho thuê"
    Listing ||--|{ ListingImage : "chứa nhiều ảnh"
    Listing ||--o{ Lead : "phát sinh khách tiềm năng"
    Listing ||--o{ ListingPackagePurchase : "nâng cấp gói tin VIP"

    Lead ||--o{ ViewingAppointment : "phát sinh lịch hẹn xem phòng"
    Wallet ||--o{ Transaction : "ghi nhận biến động số dư"

    MembershipPackage ||--|{ MembershipBenefit : "chứa quyền lợi (Voucher, Đăng tin)"
    MembershipPackage ||--o{ Subscription : "được đăng ký"
    ListingPackage ||--o{ ListingPackagePurchase : "được kích hoạt cho tin"
```

---

### 🔹 Danh mục 26 Domain Models trong Hệ thống:
1. `User`: Tài khoản người dùng (vai trò: `USER`, `ADMIN`).
2. `AuthIdentity`: Định danh đăng nhập (hỗ trợ `PHONE`, `GOOGLE`; lưu `passwordHash: String?` băm mật khẩu bcrypt).
3. `PhoneNumber`: Số điện thoại duy nhất đã xác thực của người dùng (Quan hệ 1 - 0..1 với `User`; `userId @unique`, `number @unique`).
4. `Property`: Bất động sản / Nhà trọ (`ownerId` là User chủ nhà, lưu tọa độ `latitude`, `longitude`).
5. `Room`: Phòng trọ cụ thể trong nhà trọ (Composition từ `Property`).
6. `Amenity`: Danh mục tiện ích (Wifi, Điều hòa, Thang máy...).
7. `Listing`: Tin đăng cho thuê phòng (`posterId` là User đăng bài, có thể khác chủ nhà; theo dõi lượt xem thực tế `viewCount: Int @default(0)`; hỗ trợ phân tầng ưu tiên `priorityLevel: Int (3: Kim Cương, 2: Vàng, 1: Bạc, 0: Thường)`, `vipTier: ListingPackageTier`, `packageExpiredAt: DateTime?`, cờ xác thực uy tín `isVerified: Boolean` và `verifiedAt: DateTime?`; đánh PostgreSQL Composite Index `(status, priorityLevel DESC, isVerified DESC, publishedAt DESC)` phục vụ phân trang tốc độ cao).
8. `ListingImage`: Hình ảnh của tin đăng (Composition từ `Listing`).
9. `Favorite`: Tin đã lưu của người dùng (quan hệ nhiều-nhiều giữa `User` và `Listing`).
10. `Lead`: Khách hàng tiềm năng thể hiện sự quan tâm đến tin đăng (`UNIQUE(userId, listingId)`).
11. `ViewingAppointment`: Lịch hẹn xem phòng (Composition từ `Lead`, gồm trạng thái: `PENDING`, `CONFIRMED`, `REJECTED`, `CANCELLED`, `COMPLETED`).
12. `ListingInteraction`: Lịch sử tương tác của người dùng (`VIEW`, `MAP_VIEW`, `SAVE`, `CONTACT`, `SHARE`).
13. `Recommendation`: Điểm số và lý do gợi ý phòng trọ từ thuật toán AI.
14. `Notification`: Thông báo đẩy qua ứng dụng (`IN_APP`) hoặc ZNS (`ZNS`).
15. `SearchQuery`: Lịch sử từ khóa và phiên tìm kiếm của người dùng.
16. `SearchCriteria`: Bộ lọc chi tiết của phiên tìm kiếm (1-1 với `SearchQuery`, kết nối `Amenity[]`).
17. `UserPreference`: Tiêu chuẩn tìm trọ mong muốn của cá nhân (1-1 với `User`).
18. `MembershipPackage`: Các gói thành viên / hội viên dành cho chủ trọ.
19. `MembershipBenefit`: Quyền lợi chi tiết gắn với gói thành viên (Composition từ `MembershipPackage`: `FREE_LISTING`, `LISTING_DISCOUNT`, `VOUCHER`).
20. `Subscription`: Lịch sử đăng ký và thời hạn kích hoạt gói thành viên của người dùng (`PurchaseStatus`).
21. `ListingPackage`: Danh mục gói dịch vụ cho từng tin đăng (enum `tier: ListingPackageTier` gồm `NORMAL`, `VIP_SILVER`, `VIP_GOLD`, `VIP_DIAMOND`; đơn giá tính linh hoạt theo ngày `dailyPrice: Decimal`).
22. `ListingPackagePurchase`: Lịch sử giao dịch mua gói nâng cấp cho tin đăng cụ thể (`PurchaseStatus`, hỗ trợ số ngày mua linh hoạt `daysCount: Int >= 1`).
23. `MembershipVoucher`: Voucher ưu đãi hội viên theo từng người dùng (đơn dùng 1 lần, gắn với subscription, dùng cho dịch vụ tin VIP/đăng tin).
24. `Transaction`: Giao dịch tài chính (`DEPOSIT`, `MEMBERSHIP_PAYMENT`, `LISTING_PACKAGE_PAYMENT`, `REFUND`).
25. `Wallet`: Ví số dư cá nhân của người dùng (1-1 với `User`, `onDelete: Restrict`).
26. `Report`: Báo cáo vi phạm tin trọ kèm lý do (`ReportReason`) và ghi chú giải quyết.

### 🛡️ Nguyên tắc an toàn dữ liệu:
- **Bảo toàn lịch sử tài chính**: `Transaction` **không bao giờ** bị xóa liên đới (`onDelete: Restrict` trên Wallet, `onDelete: SetNull` trên Subscription / ListingPackagePurchase).
- **Chính xác tiền tệ**: Toàn bộ giá trị tiền tệ dùng `@db.Decimal(14, 2)` tránh sai số làm tròn số thực (Floating point).
- **Ngày tháng chuẩn**: `availableFrom` lưu dạng `@db.Date`.

---

## 🔐 6. Hệ thống Xác thực & Phân quyền (Authentication & Authorization)

Hệ thống xác thực và phân quyền của Trọ Mate được thiết kế theo chuẩn Enterprise, bảo mật cao:

### 🎯 1. Nguyên tắc thiết kế cốt lõi
- **Mô hình dữ liệu bất biến**:
  - `User 1 ──── 0..1 PhoneNumber`: Một người dùng chỉ có **tối đa một** số điện thoại duy nhất (`userId @unique`, `number @unique`).
  - `AuthIdentity.passwordHash: String?`: Lưu hash mật khẩu bằng `bcrypt` (10 salt rounds) cho phương thức `PHONE`. Người dùng đăng nhập `GOOGLE` có `passwordHash = null`.
  - **Chứng chỉ xác thực số điện thoại**: Hệ thống **không** dùng cờ boolean ảo. Việc tồn tại bản ghi trong bảng `PhoneNumber` (`user.phoneNumber != null`) là bằng chứng duy nhất khẳng định số điện thoại đã được xác thực qua OTP.
- **JWT Payload tinh gọn & bất biến (Minimal & Immutable Claims)**:
  ```typescript
  interface JwtPayload {
    sub: string;      // User UUID
    role: UserRole;   // USER | ADMIN
  }
  ```
  *Lưu ý bảo mật*: Tuyệt đối không đưa `email` (dữ liệu có thể thay đổi) hay trạng thái số điện thoại vào JWT payload.
- **Kiểm tra trạng thái động (Dynamic Enforcement)**: Các hành động quan trọng (đăng tin, nạp tiền ví, đặt lịch xem...) được bảo vệ bằng `@RequirePhoneVerification()`. Guard sẽ truy vấn cơ sở dữ liệu để kiểm tra sự tồn tại của `PhoneNumber` tại thời điểm gọi API thực tế.

---

### 🛡️ 2. Hệ thống Guards & Decorators
| Thành phần | Loại | Mô tả chức năng |
| :--- | :--- | :--- |
| `JwtAuthGuard` | Global Guard (`APP_GUARD`) | Mặc định khóa toàn bộ API trong hệ thống, bắt buộc gửi `Bearer <accessToken>`. |
| `@Public()` | Metadata Decorator | Đánh dấu endpoint công khai, bỏ qua kiểm tra JWT (đăng ký, đăng nhập, refresh token...). |
| `RolesGuard` | Guard | Phân quyền truy cập dựa trên vai trò người dùng (Role-Based Access Control). |
| `@Roles(UserRole.ADMIN)` | Metadata Decorator | Chỉ định vai trò được phép truy cập endpoint (USER hoặc ADMIN). |
| `PhoneVerificationGuard` | Guard | Kiểm tra người dùng đã xác thực số điện thoại trong DB chưa (`user.phoneNumber != null`). Nếu hợp lệ, tự động gán `req.userPhone` vào request context. |
| `@RequirePhoneVerification()` | Metadata Decorator | Kích hoạt `PhoneVerificationGuard` cho endpoint cụ thể. |
| `@CurrentUser()` | Parameter Decorator | Tiện ích trích xuất nhanh thông tin user từ `req.user` (`sub`, `role`) trong Controller method. |

---

### 🔄 3. Các luồng nghiệp vụ Xác thực chính

#### 🅰️ Đăng ký bằng Số điện thoại & Mật khẩu
```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Server as AuthController / AuthService
    participant OTP as Firebase Phone Auth / MockOtpService
    participant DB as PostgreSQL (Prisma)

    Client->>OTP: Gửi yêu cầu OTP qua SMS
    OTP-->>Client: Trả về mã OTP (hoặc in console trong dev)
    Client->>Server: POST /auth/register { phone, otp, firebaseIdToken, password, name }
    Server->>OTP: Xác minh tính hợp lệ của OTP / Token
    Server->>Server: Hash password bằng bcrypt (10 rounds)
    Server->>DB: Transaction: Tạo User + AuthIdentity(PHONE) + PhoneNumber
    DB-->>Server: User Created
    Server-->>Client: Trả về Access Token, Refresh Token & User Profile
```

#### 🅱️ Đăng nhập (Phone / Email + Mật khẩu)
- Hỗ trợ gửi định danh `identifier` là số điện thoại hoặc địa chỉ email.
- Kiểm tra tài khoản có bị khóa không (`status !== BANNED`).
- So khớp mật khẩu với `AuthIdentity.passwordHash` qua `bcrypt.compare()`.
- Cấp cặp Access Token (hạn 15 phút) & Refresh Token (hạn 7 ngày).

#### 🅲 Đăng nhập bằng Google (Google OAuth)
- Tiếp nhận Google ID Token từ Frontend qua Google Identity Services.
- Tự động tìm `AuthIdentity` tương ứng hoặc tạo mới `User` và liên kết `AuthIdentity(provider: GOOGLE)`.
- *Lưu ý*: Tài khoản Google mới tạo chưa có số điện thoại. Người dùng vẫn lướt xem bình thường, nhưng khi bấm "Đăng tin" sẽ xuất hiện `PhoneVerifiedBanner` hướng dẫn xác thực SĐT.

---

### 📋 4. Danh sách 11 API Endpoints (`/api/v1/auth/*`)

| Phương thức | Endpoint | Mô tả | Yêu cầu xác thực |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register/send-otp` | Gửi mã OTP xác thực SĐT để chuẩn bị đăng ký | `@Public()`, Rate Limited |
| `POST` | `/api/v1/auth/register` | Hoàn tất đăng ký tài khoản mới kèm OTP | `@Public()` |
| `POST` | `/api/v1/auth/login` | Đăng nhập bằng SĐT/Email và mật khẩu | `@Public()` |
| `POST` | `/api/v1/auth/google` | Đăng nhập / Đăng ký nhanh qua Google OAuth | `@Public()` |
| `POST` | `/api/v1/auth/refresh` | Cấp mới Access Token bằng Refresh Token | `@Public()` |
| `POST` | `/api/v1/auth/phone/send-otp` | Gửi OTP để liên kết SĐT (cho user Google) | `Bearer JWT` |
| `POST` | `/api/v1/auth/phone/verify` | Xác minh OTP và tạo bản ghi SĐT đã xác thực | `Bearer JWT` |
| `POST` | `/api/v1/auth/phone/change/send-otp`| Gửi OTP xác nhận đổi sang SĐT mới | `Bearer JWT` |
| `POST` | `/api/v1/auth/phone/change` | Xác nhận mật khẩu & OTP để hoàn tất đổi SĐT | `Bearer JWT` |
| `POST` | `/api/v1/auth/logout` | Đăng xuất người dùng | `Bearer JWT` |
| `GET` | `/api/v1/auth/me` | Lấy thông tin tài khoản hiện tại kèm trạng thái SĐT | `Bearer JWT` |
| `POST` | `/api/v1/auth/password/change` | Đổi mật khẩu, kiểm tra mật khẩu hiện tại và lưu hash bcrypt mới | `Bearer JWT` |

---

### 🔑 5. Tài khoản mẫu có sẵn trong Database (Seeded Users)
Sau khi chạy `npm run prisma:seed`, hệ thống có sẵn các tài khoản sau để kiểm thử:
| Vai trò (Role) | Email | Số điện thoại | Mật khẩu mặc định | Đã xác thực SĐT? |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@tromate.vn` | `0901234567` | `Admin@123456` | ✅ Có (`PhoneNumber` tồn tại) |
| `USER` (Chủ trọ) | `chutro.nguyen@tromate.vn` | `0912345678` | `User@123456` | ✅ Có (`PhoneNumber` tồn tại) |
| `USER` (Người thuê) | `nguoithue.tran@tromate.vn` | `0923456789` | `User@123456` | ✅ Có (`PhoneNumber` tồn tại) |

Seed có tính idempotent và cung cấp dữ liệu liên kết để test Swagger ngay: 18 tiện ích, 3 gói thành viên kèm benefit, 4 gói tin đăng theo ngày (`STANDARD_FREE`, `VIP_SILVER`, `VIP_GOLD`, `VIP_DIAMOND`), 2 promotion, 36 property / 126 room / 120 listing (với ~75% tin đăng đã được cấp huy hiệu xác thực `isVerified`), 210 favorite, 13 lead, 766 interaction, 37 recommendation, notification, search criteria, preference, subscription, listing-package purchase, transaction và report.

> 💡 **Mẹo cho người mới**: Khi mở trang web trên trình duyệt, bạn có thể click vào nút **"Đăng nhập"** trên Header, modal sẽ có sẵn mục **"Tài khoản mẫu (1-Click Demo)"** để đăng nhập ngay lập tức mà không cần gõ mật khẩu!

---

### 🛡️ 6. Kiến trúc Phân tách Tuyệt đối Quyền Cổng Quản trị Admin & Người dùng (Strict Multi-tier Admin Separation & RBAC Routing)

Nhằm đảm bảo an toàn dữ liệu điều hành và mang lại trải nghiệm phân định rõ ràng giữa Quản trị viên (Admin) và Người dùng sàn (Chủ trọ / Khách thuê), hệ thống triển khai kiến trúc phòng thủ **5 tầng độc lập (Defense-in-Depth)**:

```mermaid
flowchart TD
    Req[Người dùng truy cập /admin/* hoặc Đăng nhập] --> MW{Tầng 1: Next.js Edge Middleware<br>Kiểm tra Cookie tromate_role}
    
    MW -->|Không phải ADMIN / Chưa login| MWBlock[Redirect 307 về /?unauthorized=1]
    MWBlock --> HeaderToast[Header bắt query param<br>Toast lỗi: 'Tài khoản không có quyền!']
    
    MW -->|Role == ADMIN| ClientLayout{Tầng 2: Client Synchronous Guard<br>admin/layout.tsx}
    
    ClientLayout -->|localStorage.role != ADMIN| LayoutBlock[return null tức thì<br>Toast lỗi & router.replace('/')]
    ClientLayout -->|Hợp lệ ADMIN| RenderAdmin[Hiển thị Cổng Quản trị Admin Toàn sàn]

    subgraph AuthRouting ["Tầng 3: Điều hướng Đăng nhập (AuthModal)"]
        LoginSuccess[Đăng nhập thành công] --> CheckRole{user.role == 'ADMIN'?}
        CheckRole -->|Đúng| ToAdmin[Chuyển hướng tức thì sang /admin]
        CheckRole -->|Sai (Chủ trọ / Khách)| StayHome[Ở lại Trang chủ / Giữ nguyên ngữ cảnh<br>Nếu đang ở /admin -> Đẩy về /]
    end

    subgraph CookieSync ["Tầng 4: Đồng bộ Cookie (authSlice)"]
        StoreAction[Đăng nhập / Cập nhật Profile / Đăng xuất] --> UpdateCookie[Tự động ghi / xóa cookie tromate_role<br>Max-age 7 ngày hoặc 0 khi logout]
    end
```

#### Chi tiết 5 tầng bảo vệ:
1. **Tầng 1 - Next.js Edge / Server Middleware (`frontend/src/middleware.ts`)**:
   - Chặn đứng mọi request hướng tới `/admin` và `/admin/:path*` ngay tại tầng Edge Server trước khi client tải bất kỳ mã HTML hay JavaScript nào.
   - Kiểm tra cookie bảo mật `tromate_role`. Nếu giá trị khác `ADMIN`, Next.js trả về HTTP 307 Redirect đưa người dùng về Trang chủ (`/`) kèm query param `?unauthorized=1`.
2. **Tầng 2 - Client Synchronous Layout Guard (`frontend/src/app/admin/layout.tsx`)**:
   - Kiểm tra tức thời (Fast Synchronous Check) trực tiếp từ `localStorage` (`tromate_user.role`) ngay tại chu kỳ render đầu tiên của component, ngăn chặn hoàn toàn hiện tượng chớp nháy giao diện (FOUC).
   - Áp dụng nguyên tắc **Zero Layout Leak**: Tuyệt đối không hiển thị khung layout quản trị, sidebar hay spinner loading trung gian nếu quyền chưa thỏa mãn (`return null` tức thời), sau đó kích hoạt Toast `"Tài khoản không có quyền!"` và chuyển hướng an toàn về `/`.
3. **Tầng 3 - Thuật toán Điều hướng Thông minh theo Định danh (`handleRoleBasedNavigation` trong `AuthModal.tsx`)**:
   - **Tài khoản Admin (`role: 'ADMIN'`)**: Tự động nhận diện sau khi đăng nhập thành công và chuyển hướng thẳng sang `/admin` kèm Toast thông báo chào mừng Quản trị viên.
   - **Người dùng thông thường (Chủ trọ / Khách thuê)**: Luôn ở lại Trang chủ (`/`) hoặc trang đang xem dở để bảo toàn mạch trải nghiệm tìm trọ; nếu người dùng vô tình đang đứng ở URL `/admin`, hệ thống lập tức đưa về Trang chủ.
4. **Tầng 4 - Đồng bộ Cookie Phiên làm việc (`frontend/src/store/authSlice.ts`)**:
   - Tự động duy trì cookie `tromate_role` đồng bộ với trạng thái đăng nhập của Redux: khởi tạo từ `localStorage`, đăng nhập mới (`setCredentials`), cập nhật thông tin (`updateUser`), và xóa sạch cookie (`max-age=0`) ngay khi đăng xuất (`logout`).
5. **Tầng 5 - Cô lập Giao diện & Trải nghiệm Người dùng (UI Isolation)**:
   - **Không gian Người dùng**: Header và Dropdown Avatar của người dùng thông thường không còn chứa nút "Cổng Quản trị Admin". Header tự động bắt query param `?unauthorized=1` để hiển thị Toast thông báo lỗi `"Tài khoản không có quyền!"` với toast ID duy nhất chống lặp.
   - **Không gian Quản trị**: `AdminSidebar` gỡ bỏ liên kết chuyển sang CRM cá nhân (`/quan-ly`) nhằm phân định rành mạch giữa vai trò vận hành toàn sàn và chủ kinh doanh trọ cá nhân; đồng bộ hóa chức năng Đăng xuất an toàn.

---

## 🚀 7. Hướng dẫn cài đặt & Khởi chạy (Quickstart Guide)

### 📋 Yêu cầu tiên quyết (Prerequisites)
Trước khi bắt đầu, hãy đảm bảo máy tính của bạn đã cài đặt:
- **Node.js**: Phiên bản `>= 20.x` (Kiểm tra bằng: `node -v`)
- **npm**: Phiên bản `>= 10.x` (Kiểm tra bằng: `npm -v`)
- **Docker Desktop**: Đã cài đặt và **đang bật** (Kiểm tra bằng: `docker --version`)

---

### 📝 Lưu ý quan trọng về Biến môi trường (.env)
> [!NOTE]  
> Toàn bộ các file `.env.example` trong dự án đã được điền sẵn giá trị mặc định cho môi trường phát triển cục bộ (Local Development) kết hợp Docker. Bạn **chỉ cần copy sang file `.env` là có thể chạy được ngay 100%** mà không cần đăng ký tài khoản Firebase hay Google nếu chỉ dev tính năng thông thường.

Bảng giải thích các biến môi trường chính:
| Tên biến | Thư mục | Ý nghĩa & Giá trị mặc định |
| :--- | :--- | :--- |
| `PORT` | `backend/.env` | Cổng chạy server Backend (`5000`). |
| `DATABASE_URL` | `backend/.env` | Chuỗi kết nối PostgreSQL Docker: `postgresql://postgres:postgres@localhost:5432/tromate_db?schema=public` |
| `JWT_ACCESS_SECRET` | `backend/.env` | Mã khóa bí mật ký Access Token (`tromate_secret_key...`). |
| `PAYOS_CLIENT_ID` | `backend/.env` | Client ID từ cổng thanh toán PayOS (để trống khi dùng Mock Mode). |
| `PAYOS_API_KEY` | `backend/.env` | API Key từ cổng thanh toán PayOS (để trống khi dùng Mock Mode). |
| `PAYOS_CHECKSUM_KEY` | `backend/.env` | Checksum Key xác thực Webhook PayOS (để trống khi dùng Mock Mode). |
| `PAYOS_MOCK_MODE` | `backend/.env` | Bật/tắt chế độ giả lập nạp tiền VietQR (`true` / `false`). Mặc định tự bật khi thiếu API Key. |
| `PAYOS_PAYOUT_MOCK` | `backend/.env` | Bật/tắt chế độ giả lập giải ngân rút tiền ví PayOS Payout (`true` / `false`). Mặc định tự kích hoạt khi thiếu API Key Payout hoặc khi IP máy chưa được cấp quyền trên PayOS. |
| `NEXT_PUBLIC_API_URL` | `frontend/.env.local` | Địa chỉ Backend mà Frontend gọi tới: `http://localhost:5000/api/v1` |

---

### 🏃 Các bước khởi chạy chi tiết:

#### Bước 1: Khởi tạo biến môi trường (.env)
Mở PowerShell tại thư mục gốc của dự án `f:\Tro_Mate_Project`:
```powershell
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env.local
```

#### Bước 2: Bật Database (PostgreSQL qua Docker)
```powershell
# Chạy container ngầm
docker compose up -d

# Kiểm tra container đã bật và ở trạng thái Healthy (Up)
docker compose ps
```

#### Bước 3: Cài đặt, Migration & Nạp dữ liệu Backend
Mở Terminal tại thư mục `backend/`:
```powershell
cd backend
npm install

# 1. Sinh mã TypeScript Client cho Prisma
npx prisma generate

# 2. Chạy Migration tạo 28 bảng vào PostgreSQL
npx prisma migrate dev

# 3. Nạp dữ liệu mẫu ban đầu (Admin, Tiện ích, Gói dịch vụ, Phòng mẫu)
npm run prisma:seed

# 4. Khởi chạy Backend ở chế độ Development (Hot Reload)
npm run start:dev
```
*Các địa chỉ quan trọng của Backend:*
- 🟢 **REST API Base URL**: `http://localhost:5000/api/v1`
- 📘 **Tài liệu Swagger UI**: `http://localhost:5000/api/docs`
- 💓 **Health Check**: `http://localhost:5000/api/v1/health`
- 🗄️ **Giao diện quản lý Prisma Studio**: `npx prisma studio` (truy cập `http://localhost:5555`)

#### Bước 4: Cài đặt và Khởi chạy Frontend
Mở một cửa sổ Terminal mới tại thư mục `frontend/`:
```powershell
cd frontend
npm install

# Khởi chạy Frontend Next.js
npm run dev
```
*Địa chỉ trang web:*
- 🌐 **Website**: `http://localhost:3000`

---

## 🧪 8. Hướng dẫn kiểm thử (Testing) & Kiểm tra Code

> [!TIP]
> **Tình trạng Kiểm thử Tự động & Đảm bảo Chất lượng Hiện tại (100% Passed)**:
> - **Backend Vitest**: **93/93 unit tests passed** (Bao phủ Controller, Service, Guards, Entitlements, PayOS Billing, Leads, Reports, Health).
> - **Frontend Vitest**: **15/15 unit tests passed** (Bao gồm 7 kịch bản kiểm thử ma trận điều hướng phân quyền thông minh `login-navigation-quick.test.ts`, Redux `authSlice.spec.ts`, và `utils.test.ts`).
> - **TypeScript Compile**: Cả Backend và Frontend biên dịch sạch **0 lỗi** (`tsc --noEmit`).

### 🅰️ Kiểm tra Backend
Tại thư mục `backend/`:
```powershell
# 1. Kiểm tra tính hợp lệ của Prisma Schema
npx prisma validate

# 2. Chạy Unit Test (Vitest)
npm run test

# 3. Chạy Unit Test chế độ Watch (tự chạy lại khi sửa code)
npm run test:watch

# 4. Kiểm tra độ bao phủ mã nguồn (Coverage)
npm run test:cov

# 5. Kiểm tra lỗi kiểu dữ liệu (TypeScript)
npm run type-check

# 6. Kiểm tra quy chuẩn mã nguồn (ESLint)
npm run lint

# 7. Build thử nghiệm Production
npm run build

# 8. Kiểm thử tích hợp trên PostgreSQL thật (bất biến về tiền & vòng đời tin đăng khi có yêu cầu đồng thời)
#    Cần một cơ sở dữ liệu RIÊNG có tên kết thúc bằng "_test" (bộ kiểm thử từ chối chạy trên DB khác):
#      docker exec tro_mate_postgres psql -U postgres -c "CREATE DATABASE tro_mate_test"
#      $env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/tro_mate_test?schema=public"; npx prisma migrate deploy
$env:TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/tro_mate_test?schema=public"; npm run test:integration
```

---

### 🅱️ Kiểm tra Frontend
Tại thư mục `frontend/`:
```powershell
# 1. Chạy Unit Test (Vitest)
npm run test

# 2. Chạy E2E Test trên trình duyệt (Playwright)
npm run test:e2e 
# Lưu ý: Nếu máy mới chưa cài Playwright browsers, chạy trước: npx playwright install

# 3. Kiểm tra kiểu dữ liệu (TypeScript)
npm run type-check

# 4. Kiểm tra Lint (ESLint)
npm run lint

# 5. Build thử nghiệm Next.js Production
npm run build
```

---

### 🅲 Chạy lệnh nhanh từ thư mục gốc
Tại thư mục gốc `f:\Tro_Mate_Project`:
```powershell
npm run dev:frontend      # Chạy frontend
npm run dev:backend       # Chạy backend
npm run test:frontend     # Test frontend
npm run test:backend      # Test backend
npm run build:frontend    # Build frontend
npm run build:backend     # Build backend
```

---

## 📐 9. Quy chuẩn API & Luồng xử lý dữ liệu

Mọi endpoint API trong hệ thống đều tuân thủ các quy chuẩn nghiêm ngặt sau:

### 1. Tiền tố định tuyến (Global Prefix)
Tất cả các API đều bắt đầu bằng `/api/v1/...`.

### 2. Định dạng Response thành công (Chuẩn hóa qua `TransformInterceptor`)
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "status": "ok",
    "uptime": 12.34
  },
  "timestamp": "2026-09-10T00:00:00.000Z"
}
```

### 3. Định dạng Response lỗi (Chuẩn hóa qua `AllExceptionsFilter`)
```json
{
  "success": false,
  "statusCode": 404,
  "timestamp": "2026-09-10T00:00:00.000Z",
  "path": "/api/v1/rooms/999",
  "message": "Room with ID 999 not found",
  "error": "Not Found"
}
```

### 4. Xác thực dữ liệu đầu vào (Validation Pipeline)
DTO sử dụng `class-validator` với tùy chọn:
- `whitelist: true`: Tự động lọc bỏ các thuộc tính không được khai báo trong DTO (ngăn chặn Parameter Tampering).
- `transform: true`: Tự động ép kiểu chuỗi sang số/boolean tương ứng với định nghĩa kiểu.

---

## 📖 10. Tài liệu API (Swagger UI)

Swagger UI được tích hợp sẵn tại: **`http://localhost:5000/api/docs`**

- Cấu hình tại: `backend/src/main.ts`.
- Hỗ trợ nút **Authorize (JWT-auth)**: dán riêng giá trị `accessToken`; Swagger tự thêm tiền tố `Bearer`.
- Tự động hiển thị schema DTO, các mã phản hồi HTTP (200, 400, 401, 404, 500) và dữ liệu mẫu.

### Quy trình test nhanh trên Swagger

1. Kiểm tra server bằng `GET /api/v1/health` (không cần token).
2. Gọi `POST /api/v1/auth/login` bằng một trong các tài khoản seed phía trên.
3. Copy `data.accessToken`, bấm **Authorize**, dán token và xác nhận.
4. Gọi các API danh sách trước để lấy UUID thật, ví dụ `GET /listings`, `GET /properties/mine`, `GET /leads`.
5. Dùng UUID vừa nhận cho các endpoint create/update/delete. Với query phân trang, nhập `page=1`, `limit=20`; không nhập JSON vào hai ô này.

Các nhóm API hiện có:

| Nhóm Swagger | Endpoint tiêu biểu | Quyền |
| :--- | :--- | :--- |
| System | `GET /health` | Public |
| Auth | `/auth/*` | Public/JWT tùy endpoint |
| Listings | `GET /listings`, `POST /listings`, `PATCH /listings/{id}` | Public read; mọi thao tác ghi cần JWT + xác thực SĐT + ownership |
| Properties | `GET /properties`, `/properties/mine`, `/properties/{id}/rooms` | Public read; mọi thao tác ghi cần JWT + xác thực SĐT + ownership |
| Favorites | `GET/POST /favorites`, `DELETE /favorites/{listingId}` | JWT |
| Leads & Appointments | `/leads`, `/appointments` | JWT; tạo lịch cần xác thực SĐT |
| Preferences & Notifications | `/preferences/me`, `/notifications` | JWT |
| Reports | `GET/POST /reports`, `PATCH /reports/{id}/resolve` | JWT; resolve cần ADMIN |
| Discovery | `/searches`, `/recommendations` | JWT |
| Billing | `/wallet/me`, `/wallet/deposit`, `/billing/webhook`, `/billing/transactions/:orderCode/status`, `/transactions/me`, `POST /subscriptions`, `POST /subscriptions/upgrade`, `/subscriptions/me`, `/entitlements/vouchers` | JWT cho giao dịch người dùng, Public cho Webhook PayOS |
| Catalog | `/catalog/amenities`, `/catalog/*-packages` | Public read; write cần ADMIN |
| Admin Users | `/users`, `/users/{id}/status` | ADMIN |

> Nếu Swagger quay loading liên tục nhưng terminal backend không có request, hãy bấm **Cancel**, reload cứng bằng `Ctrl + Shift + R` rồi thử lại. `page` và `limit` phải hiển thị là input kiểu số, không phải textarea kiểu object.

---

## 🛠️ 11. Hướng dẫn mở rộng & Thêm tính năng mới (Development Guide)

Khi cần phát triển thêm một tính năng mới (ví dụ: Quản lý phòng trọ `rooms`), hãy thực hiện lần lượt theo quy trình chuẩn từ Database lên giao diện:

### Bước 1: Khai báo trong Prisma Schema (Database)
Mở [backend/prisma/schema.prisma](file:///f:/Tro_Mate_Project/backend/prisma/schema.prisma), định nghĩa hoặc chỉnh sửa Model, sau đó chạy:
```powershell
npx prisma migrate dev --name add_room_feature
```

### Bước 2: Tạo Module mới trong Backend (NestJS)
```powershell
cd backend
nest g module rooms
nest g controller rooms
nest g service rooms
```
- Khai báo DTO trong `backend/src/rooms/dto/create-room.dto.ts` kèm `@IsString()`, `@IsNumber()`, `@ApiProperty()`.
- Inject `PrismaService` vào Service để thực hiện truy vấn DB.
- Sử dụng `@CurrentUser()` hoặc `@RequirePhoneVerification()` nếu endpoint yêu cầu quyền.

### Bước 3: Tạo Endpoint trong Frontend qua RTK Query
Mở `frontend/src/store/api/` và inject endpoints mới vào `baseApi`:
```typescript
// frontend/src/store/api/roomApi.ts
import { baseApi } from './baseApi';
import { Room } from '@/types/room';

export const roomApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRooms: builder.query<Room[], void>({
      query: () => '/rooms',
      providesTags: ['Room'], // Tự động cache
    }),
    createRoom: builder.mutation<Room, Partial<Room>>({
      query: (body) => ({
        url: '/rooms',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Room'], // Tự động refetch lại danh sách khi tạo mới
    }),
  }),
});

export const { useGetRoomsQuery, useCreateRoomMutation } = roomApi;
```

### Bước 4: Gọi Hook trong React Component
```tsx
// frontend/src/components/rooms/RoomList.tsx
'use client';
import { useGetRoomsQuery } from '@/store/api/roomApi';

export function RoomList() {
  const { data: rooms, isLoading, isError } = useGetRoomsQuery();

  if (isLoading) return <div>Đang tải dữ liệu...</div>;
  if (isError) return <div>Đã xảy ra lỗi!</div>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {rooms?.map((room) => (
        <div key={room.id}>{room.name}</div>
      ))}
    </div>
  );
}
```

---

## ❓ 12. Xử lý sự cố thường gặp (Troubleshooting & FAQ)

Dành riêng cho lập trình viên mới khi gặp lỗi trong quá trình khởi chạy hoặc lập trình:

#### 1. Lỗi cổng bị chiếm dụng (`EADDRINUSE: address already in use :::5000` hoặc `:::3000`)
- **Nguyên nhân**: Đang có một tiến trình Node.js cũ chạy ngầm chiếm cổng 5000 (Backend) hoặc 3000 (Frontend).
- **Cách xử lý trên Windows (PowerShell)**:
  ```powershell
  # Tìm PID đang chiếm cổng 5000
  netstat -ano | findstr :5000
  # Tắt tiến trình đó đi (thay <PID> bằng số tìm được)
  taskkill /PID <PID> /F
  ```

#### 2. Lỗi `PrismaClientInitializationError: Can't reach database server at localhost:5432`
- **Nguyên nhân**: Docker Desktop chưa được bật, hoặc container PostgreSQL bị tắt.
- **Cách xử lý**:
  1. Mở ứng dụng **Docker Desktop**.
  2. Tại thư mục gốc dự án chạy: `docker compose up -d`.
  3. Kiểm tra bằng: `docker compose ps` (trạng thái phải là `Up`).

#### 3. Sau khi pull code mới từ Git về bị lỗi đỏ TypeScript ở Prisma
- **Nguyên nhân**: `schema.prisma` đã có thay đổi nhưng máy local chưa sinh lại code TypeScript.
- **Cách xử lý**:
  ```powershell
  cd backend
  npx prisma generate
  ```

#### 4. Lỗi chạy E2E Playwright `Executable doesn't exist at ...`
- **Nguyên nhân**: Máy tính mới chưa tải bộ trình duyệt Chromium của Playwright.
- **Cách xử lý**:
  ```powershell
  cd frontend
  npx playwright install
  ```

#### 5. Đăng ký nhận mã OTP không được hoặc bị lỗi reCAPTCHA
- **Nguyên nhân**: Firebase reCAPTCHA yêu cầu domain hợp lệ.
- **Cách xử lý**: Trong môi trường local, nếu chưa cấu hình Firebase, bạn có thể kiểm tra console log của Backend hoặc sử dụng trực tiếp **Nút 1-Click Demo** trên Modal đăng nhập để test với các tài khoản mẫu có sẵn.

#### 6. Ảnh bài đăng hiển thị icon vỡ hoặc placeholder "Hình ảnh đang cập nhật"
- **Nguyên nhân**: Ở phiên bản cũ, URL tạm thời dạng `blob:http://localhost:3000/...` (vốn chỉ tồn tại trong bộ nhớ RAM của một tab trình duyệt) bị gửi lên lưu vào database khi người dùng submit nhanh trước khi upload hoàn tất. Khi mở tab mới hoặc tải lại trang, trình duyệt giải phóng (revoke) URL blob đó khiến thẻ `<img>` không thể tải được ảnh.
- **Cách khắc phục**:
  - Hệ thống đã áp dụng mô hình **Deferred Upload**: Kéo thả ảnh ở Bước 3 chỉ preview trong RAM (0ms lag); chỉ khi bấm "Đăng tin ngay" ở Bước cuối thì hệ thống mới batch upload các file lên Cloudinary CDN (`https://res.cloudinary.com/...`) rồi mới lưu vào database.
  - Backend tích hợp guard kiểm tra trong `validateCoverImages()` chặn đứng mọi URL bắt đầu bằng `blob:` hoặc không phải HTTP/HTTPS.
  - Toàn bộ ảnh trong database đã được chuẩn hóa về link Cloudinary CDN vĩnh viễn (0 ảnh blob).

---

## 🤝 13. Quy chuẩn làm việc nhóm & Git Workflow

Để giữ codebase luôn sạch và dễ quản lý giữa nhiều thành viên:

### 🌿 1. Quy tắc đặt tên nhánh (Branching Convention)
- `feature/<tên-tính-năng>`: Thêm tính năng mới (vd: `feature/room-detail-map`, `feature/ai-chat-box`)
- `fix/<tên-lỗi>`: Sửa lỗi (vd: `fix/auth-otp-resend`, `fix/wallet-balance-sync`)
- `refactor/<tên-nội-dung>`: Tái cấu trúc mã nguồn không đổi hành vi
- `docs/<tên-tài-liệu>`: Cập nhật tài liệu, README

### 💬 2. Quy tắc viết Commit (Conventional Commits)
Format chuẩn: `<loại>: <mô tả ngắn bằng tiếng Việt hoặc tiếng Anh>`
- `feat: tích hợp bản đồ tìm kiếm theo bán kính`
- `fix: sửa lỗi xác thực số điện thoại cho tài khoản google`
- `refactor: tách nhỏ modal xác thực thành các hook chuyên biệt`
- `test: bổ sung e2e test cho luồng đăng ký chủ trọ`
- `docs: cập nhật sơ đồ erd và hướng dẫn onboarding`

### ✅ 3. Checklist trước khi tạo Pull Request (PR)
Trước khi push code và tạo PR, bắt buộc chạy kiểm tra tại máy local:
```powershell
# Backend
cd backend && npm run lint && npm run type-check && npm run test

# Frontend
cd frontend && npm run lint && npm run type-check && npm run test
```

---

## 📝 14. Nhật ký cập nhật kiến trúc (Changelog)

- **2026-11-25 (Milestone 13 - Ghi hành vi ẩn danh, Trợ lý AI viết lại, Gợi ý theo hành vi, Quên mật khẩu)**:
  - ✅ **Thu gọn phạm vi**: tab *Doanh thu & Hóa đơn* và phần quản lý người thuê/điện nước trong tab *Dãy trọ & phòng* được tắt bằng cờ `frontend/src/lib/featureFlags.ts` (mã nguồn giữ nguyên, ghi là hướng phát triển tiếp theo).
  - ✅ **Ghi hành vi làm tín hiệu gợi ý** (`backend/src/discovery/tracking`): xem tin, xem lâu, mở bản đồ, chia sẻ, lượt hiển thị/bấm ở mục gợi ý (`POST /tracking/interactions`); lượt tìm kiếm được máy chủ tự ghi khi xử lý `GET /listings` và khi hỏi trợ lý. Khách chưa đăng nhập được nhận diện bằng mã thiết bị ẩn danh (header `X-Visitor-Id`), lịch sử được gộp vào tài khoản khi đăng nhập. Migration `20261125090000_behavior_tracking_anonymous_visitors`.
  - ✅ **Trợ lý AI viết lại** (`backend/src/ai/copilot`): AI chỉ tách điều kiện và viết nhận xét; phòng luôn lấy từ CSDL và được so khớp bằng mã xác định. Báo rõ phòng *khớp đủ* / *gần đúng* (kèm điểm lệch) / *không có*, gợi ý nới điều kiện kèm số phòng thật, nhớ ngữ cảnh hội thoại, so sánh phòng, mở form đặt lịch. Kho kiến thức mới chỉ mô tả tính năng đang có. AI gián đoạn thì trợ lý vẫn trả lời đúng bằng bộ luật, không dùng câu giả lập. Bộ ngắt mạch tách riêng khỏi kiểm duyệt.
  - ✅ **Gợi ý ngầm theo hành vi** (`backend/src/discovery/recommendation`, `GET /listings/recommended`, `GET /listings/:id/similar`): điểm = độ phù hợp × chất lượng × hệ số thương mại (tin xác thực, VIP, đang đẩy; trần +30%). Không yêu cầu người dùng khai báo gì.
  - ✅ **Quên mật khẩu** bằng OTP qua số điện thoại (`POST /auth/password/forgot/send-otp`, `POST /auth/password/reset`).
  - ✅ **Đo lường**: `npm run test:ai` chạy bộ đo trợ lý 65 lượt hỏi (`backend/scripts/ai-eval/copilot-benchmark.mjs`); `npx ts-node -r tsconfig-paths/register --transpile-only scripts/ai-eval/recommendation-eval.ts` đánh giá ngoại tuyến hệ thống gợi ý.
  - ✅ **Kiểm thử**: backend 274 unit test + 25 integration test, frontend 28 unit test.

- **2026-11-25 (Milestone 12 - Vá lỗ hổng tiền & xác thực, Hàng chờ duyệt khi AI gián đoạn, Kiểm thử tích hợp)**:
  - ✅ **An toàn ví & thanh toán**:
    - Giả lập thanh toán (`mock-complete`) chỉ chạy ở chế độ mock và chỉ cho chủ giao dịch nạp tiền; webhook bị từ chối ở chế độ mock, ở chế độ thật phải đúng mã thành công và đúng số tiền.
    - Rút tiền: trừ ví có điều kiện và ghi giao dịch `PENDING` **trước** khi chi qua PayOS; cổng từ chối thì hoàn lại đúng một lần, kết quả không rõ thì giữ `PENDING` chờ đối soát.
    - Đẩy tin Spotlight: xét lượt miễn phí, trừ ví, dùng voucher trong một transaction có khóa dòng ví; không còn dùng trùng lượt miễn phí hay trừ quá số dư.
  - ✅ **Xác thực & phân quyền**:
    - Firebase ID token được kiểm chữ ký (RS256), hạn dùng, `aud`/`iss` theo `FIREBASE_PROJECT_ID`. Mã OTP thử `123456` và `debugOtp` chỉ có khi bật `OTP_DEV_BYPASS=true` ngoài production; OTP có giới hạn 5 lần sai và chờ 60 giây giữa hai lần gửi.
    - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` là bắt buộc (tối thiểu 32 ký tự). Trợ lý AI và xem trước tin không còn tin token chưa kiểm chữ ký. Phòng socket (`user_<id>`, `admin_room`) chỉ vào được bằng token hợp lệ.
    - Chủ trọ không thể tự đặt `isVerified`, không thể tự đăng lại tin `REJECTED` hoặc tin bị quản trị viên ẩn; sửa nội dung thì tin được kiểm duyệt lại trên toàn bộ nội dung.
  - ✅ **Kiểm duyệt AI "fail closed" với hàng chờ quản trị viên**:
    - Ba kết cục: vi phạm → `REJECTED`; AI kiểm đủ và đạt → `PUBLISHED`; AI **chưa kiểm đủ** (lỗi, hết thời gian, ngắt mạch, thiếu khóa, trả về sai định dạng) → `PENDING`, hiển thị ở tab **Chờ duyệt** của trang quản trị tin đăng.
    - Tin `REJECTED` / `PENDING` không bị trừ phí VIP. Nội dung người dùng được đưa vào prompt dưới dạng dữ liệu JSON kèm quy tắc chống chèn lệnh; mô tả được kiểm tới 3.000 ký tự.
  - ✅ **Vòng đời tin đăng** (`ListingsService.runListingLifecycle`, chạy mỗi phút): gói VIP hết hạn → về hạng thường nhưng tin vẫn hiển thị nếu còn hạn; tin hết hạn có bật tự động đăng lại → gia hạn đúng thời hạn gốc; còn lại → `EXPIRED`. `durationDays` tối đa 90.
  - ✅ **Kiểm thử & CI**: thêm kiểm thử tích hợp trên PostgreSQL thật (`npm run test:integration`, thư mục `backend/test/integration`); CI chạy trên `dev` và `main`, áp migration lên DB trống rồi chạy kiểm thử tích hợp. Các script đánh giá AI cũ chuyển vào `backend/scripts/ai-eval/`.
  - ✅ **Giao diện**: lưu tiện ích khi đăng tin mới; bỏ tin mẫu và số liệu không có nguồn; biểu đồ chủ trọ chỉ dùng số khách liên hệ thật; trang lỗi và trang 404; nhãn "Tính năng thử nghiệm" cho hóa đơn và quản lý người thuê; danh sách tin toàn cục chỉ tải ở trang cần dùng.

- **2026-10-13 (Milestone 11 - Đo lường Khách hàng Đa kênh, Đếm Lượt Xem Tin Real-time & Chuẩn hóa Dashboard Analytics)**:
  - ✅ **Hệ thống Đếm Lượt Xem Tin Đăng Real-time (Single Source of Truth)**:
    - Bổ sung trường `viewCount: Int @default(0)` vào model `Listing` trong database schema (`backend/prisma/schema.prisma`).
    - Cơ chế tăng view nguyên tử: Tích hợp `prisma.listing.update({ data: { viewCount: { increment: 1 } } })` trong `ListingsService.findOne()` (`GET /api/v1/listings/:id`), mỗi lượt truy cập trang chi tiết phòng trọ được ghi nhận tức thì vào database.
    - Đồng bộ API Frontend: Cập nhật `ApiListing` và `transformApiListing` trong `listingApi.ts` để đọc trực tiếp `viewCount` từ Backend thay vì sử dụng công thức giả lập.
    - Dọn dẹp triệt để dữ liệu giả (Mock/Hardcode data): Toàn bộ các chỉ số thống kê trên Dashboard Quản lý (`/quan-ly`) gồm Tổng lượt xem, Số phòng/nhà trọ, Khách liên hệ, Lịch hẹn và Tỷ lệ lấp đầy đều được tính toán 100% từ dữ liệu thực tế trong Database.
  - ✅ **Theo dõi Khách hàng Đa kênh & Khử trùng lặp Lead (Multi-Channel Lead Tracking)**:
    - Sửa lỗi ghi đè kênh tương tác (`leads.service.ts`): Khi khách hàng tương tác nhiều hình thức (gọi điện, nhắn Zalo, đặt lịch xem phòng), hệ thống tự động gộp và lưu vết chi tiết danh sách các kênh liên hệ (`channel: "ZALO_CHAT, DIRECT_FORM"`) thay vì ghi đè mất dấu tương tác trước đó.
    - Phân định rõ ràng hành vi gọi điện trong Modal Quản lý Lead (`LeadManager.tsx`): Tách biệt hành vi *"Khách đã bấm Gọi ngay"* (trên thiết bị di động) và *"Khách đã sao chép số điện thoại"* (trên máy tính bàn/laptop).
    - Chuẩn hóa tỷ lệ kênh tiếp cận: Hiển thị minh bạch tỷ lệ kèm tổng số khách thực tế (ví dụ: `86% (6/7 khách)`) để chủ trọ dễ dàng theo dõi hiệu quả từng kênh tiếp thị.
  - ✅ **Biểu đồ Tăng trưởng & Phân tích Động 7 ngày (Dynamic 7-Day Performance Charts)**:
    - Chuẩn hóa thuật ngữ UI: Đổi *"khách hỏi"* thành *"khách liên hệ"* trên tooltip của biểu đồ trực quan.
    - Cửa sổ thời gian 7 ngày trượt tự động (Rolling 7-day Window) tính theo `new Date()`, gom nhóm dữ liệu theo dấu thời gian `createdAt` thực tế của từng bản ghi Lead trong database.
  - ✅ **Kiểm thử & Độ tin cậy**:
    - TypeScript Type-check (`npx tsc --noEmit`): Đạt 0 lỗi biên dịch trên cả `frontend` và `backend`.
    - Bảo toàn toàn vẹn cơ sở dữ liệu và tương thích ngược với toàn bộ các tính năng thanh toán, ví, gói tin hiện hữu.

- **2026-09-24 (Milestone 8 - Thanh toán gói Hội viên bằng Ví)**:
  - ✅ Bổ sung `POST /api/v1/subscriptions`: chỉ nhận `packageId`; server tự kiểm tra gói `ACTIVE`, ví `ACTIVE`, số dư và giá gói từ database.
  - ✅ Giao dịch mua gói chạy trong một Prisma transaction: trừ ví có điều kiện số dư, tạo `Subscription` `ACTIVE` và `Transaction` `MEMBERSHIP_PAYMENT` `COMPLETED`.
  - ✅ Gia hạn không chồng lấn: nếu còn gói active, kỳ mới bắt đầu từ `endAt` xa nhất; nếu không, bắt đầu từ thời điểm thanh toán.
  - ✅ Trang `/bang-gia` chuyển sang RTK Query mutation, khóa nút khi đang xử lý, tự mở nạp tiền khi thiếu số dư và đồng bộ số dư ví từ backend. Voucher được hiển thị là chưa khả dụng, không còn giảm giá giả lập ở client.
  - ✅ Bổ sung unit test cho mua thành công, ví thiếu tiền, gói inactive và gia hạn; backend build, backend billing tests và frontend type-check đều pass.
  - ℹ️ Full frontend build vẫn có lỗi tồn tại ở `/dang-tin` vì `useSearchParams()` chưa được bọc `Suspense`; không thuộc luồng membership.

- **2026-09-24 (Milestone 9 - Nâng cấp gói hiệu lực ngay)**:
  - ✅ Bổ sung `POST /api/v1/subscriptions/upgrade`: server xác thực gói đích có priority cao hơn, tính credit theo phần thời gian chưa sử dụng của gói hiện tại, trừ ví theo giá ròng và kích hoạt gói mới ngay trong transaction.
  - ✅ Gói cũ được hủy quyền lợi ngay khi nâng cấp; API mua thường chặn hạ cấp và chặn bỏ qua luồng nâng cấp.
  - ✅ `/bang-gia` luôn giữ đủ ba card giá. Gói đang dùng có badge và CTA gia hạn; các gói cao hơn giữ CTA nâng cấp; gói thấp hơn được làm chìm (opacity, grayscale, blur nhẹ) và khóa tương tác.
  - ✅ Bổ sung unit test cho credit nâng cấp, hủy entitlement cũ và chặn hạ cấp; backend build, billing tests và frontend type-check đều pass.

- **2026-09-24 (Milestone 10 - Quyền lợi Gói hội viên thực thi server-side)**:
  - ✅ Bổ sung `EntitlementService` làm nguồn sự thật duy nhất cho gói hội viên còn hiệu lực, quota kích hoạt VIP, giảm giá dịch vụ tin đăng và voucher hội viên.
  - ✅ `FREE_LISTING` được chuẩn hóa thành quota kích hoạt VIP theo chu kỳ subscription: Cơ bản dùng đến VIP Bạc, VIP Pro đến VIP Vàng và Kim Cương đến VIP Kim Cương; quota được tiêu thụ atomically, không vượt mức khi có request đồng thời.
  - ✅ `LISTING_DISCOUNT` và voucher một lần được tính hoàn toàn tại backend cho tạo tin VIP/nâng cấp VIP; giá, số dư, hạn dùng và trạng thái voucher không tin dữ liệu từ client.
  - ✅ Thêm `MembershipVoucher`: phát hành theo mỗi lượt thanh toán/gia hạn/nâng cấp gói có quyền lợi voucher, chỉ dùng cho dịch vụ listing/VIP, hết hạn cùng subscription và không hồi tố voucher cho gói cũ.
  - ✅ Khóa lỗ hổng tạo tin VIP từ client: listing thường luôn miễn phí; listing VIP chỉ được publish sau khi backend xử lý quota hoặc transaction trừ ví hợp lệ. UI voucher chuyển sang API `GET /entitlements/vouchers`; card bảng giá chỉ giữ quyền lợi đã được hệ thống thực thi.
  - ✅ Migration `20260924000000_add_membership_entitlements` và migration backfill `20260924001000_backfill_membership_benefit_tiers` đã được áp dụng; Prisma validate/migrate status, backend build, backend 82/82 tests, frontend type-check và frontend 7/7 tests đều pass.


- **2026-09-24 (Milestone 7 - Đột phá Hiệu năng Bản đồ WebGL 120 FPS, GADM 4.1 Boundary, Multi-tab UX & Tinh chỉnh Không gian Chuẩn Batdongsan.com.vn)**:
  - ✅ **Tối ưu hóa Lớp phủ Quốc gia Native WebGL (GPU Accelerated Pipeline)**:
    - Loại bỏ hoàn toàn giải pháp CPU SVG Overlay gây độ trễ khung hình (khựng/delay 1–2 frame khi kéo rê). Chuyển dịch 100% sang Native WebGL Layer nhúng trực tiếp vào MapLibre Style (`vietnam-boundary-fill` màu `#008d7d` opacity `0.32` và `vietnam-boundary-line` màu `#005a49` nét `2.0px`).
    - Nạp bộ dữ liệu tọa độ chuẩn cartography **GADM 4.1** với 4,473 đỉnh tọa độ phân bổ qua 45 polygon bao gồm toàn bộ bờ biển hình chữ S và các hải đảo (Phú Quốc, Côn Đảo, Cát Bà, Hoàng Sa, Trường Sa).
    - Chuẩn hóa quy tắc quay ngược chiều kim đồng hồ (RFC 7946 CCW Winding Rule) giúp GPU Earcut tessellator dựng lưới tam giác tức thì mà không bị rỗng/lỗi bề mặt.
    - Cấu hình Dedicated Web Worker tĩnh (`/maplibre/maplibre-gl-worker.mjs`) trong Next.js/Webpack, giải phóng UI thread và đảm bảo tải GeoJSON song song với tốc độ sub-millisecond.
  - ✅ **Tinh chỉnh Cân bằng Thu phóng & Giới hạn Không gian (Batdongsan Macro/Micro Balance)**:
    - Khởi tạo mặc định góc nhìn toàn cảnh cân đối tuyệt đối (`center: [108.0, 16.0]`, `zoom: 4.5`, `minZoom: 4.2`, `maxBounds: [[88.0, 0.0], [128.0, 30.0]]`), mở ra không gian toàn vẹn của Việt Nam và các vùng biển đảo láng giềng Đông Nam Á, chặn hoàn toàn tình trạng zoom quá xa ra ngoài Ấn Độ hay Nam Á.
    - Cơ chế chuyển đổi mượt mà theo ngưỡng `ZOOM_MARKER_THRESHOLD = 8.5`: Zoom xa hiện lớp phủ ngọc thanh lịch, zoom gần lớp phủ tự động mờ dần để nhường tiêu điểm cho các ghim giá phòng trọ.
  - ✅ **Nâng cấp Trải nghiệm Người dùng Đa Tab (Multi-Tab Navigation)**:
    - Thêm `target="_blank" rel="noopener noreferrer"` cho toàn bộ các điểm click phòng trọ trên trang bản đồ (cả danh sách thẻ trượt bên trái, ảnh popup và tiêu đề trên bản đồ). Người dùng có thể mở xem nhiều phòng trọ cùng lúc mà không bị mất vị trí bản đồ hay các bộ lọc đang tìm kiếm.
    - Nâng cấp popup card nổi bật trên cùng với `z-index: 9999` (ghi đè MapLibre popup layer), cách ly sự kiện lăn chuột (`stopPropagation`) để chống nhảy zoom ngoài ý muốn.
  - ✅ **Tối ưu Không gian Không Xao nhãng (Distraction-Free UI)**:
    - Tự động ẩn icon AI Chatbot trôi nổi khi truy cập `/ban-do`, giải phóng hoàn toàn góc phải dưới cho các thao tác bản đồ chuyên nghiệp, hướng người dùng tương tác với Trợ lý AI trên Header.
  - ✅ **Kiểm thử & Đảm bảo Chất lượng**:
    - Chạy Playwright automation test kiểm tra toàn bộ luồng zoom, pan, marker click và popup card.
    - `npm run type-check` đạt 0 lỗi TypeScript trên toàn bộ codebase.

- **2026-09-22 (Milestone 6 - Bản đồ Tìm trọ Thông minh MapLibre GL JS, Thuật toán Haversine & Chuẩn hóa UI/UX Batdongsan.com.vn)**:
  - ✅ **Bản đồ Số Thông minh & Tìm kiếm Không gian (Smart Map Discovery Chuẩn Batdongsan.com.vn)**:
    - Thay thế bản đồ cũ bằng **MapLibre GL JS** kết xuất WebGL 2.0 / GPU mượt mà trên nền gạch bản đồ số **Chuẩn phong cách Batdongsan.com.vn (Google Roadmap & Satellite Hybrid)**, hiển thị đầy đủ tên đường sá, địa danh, bệnh viện, trường học bằng tiếng Việt rõ ràng, độ nét chuẩn Retina, tốc độ phản hồi sub-30ms, 0 chi phí và 100% không watermark.
    - **Khóa phạm vi bản đồ lãnh thổ Việt Nam (Vietnam Bounds & Country Coverage Focus)**:
      - Khởi tạo mặc định focus toàn cảnh dải đất Việt Nam (`center: [108.0, 16.0]`, `zoom: 5.8`) với lớp phủ đa giác GeoJSON ranh giới Tổ quốc màu xanh ngọc dịu mắt (`#00897b` fill opacity 0.08, stroke width 2).
      - Áp dụng `maxBounds: [[100.0, 7.5], [112.5, 24.5]]` và `renderWorldCopies: false` ngăn chặn hoàn toàn việc người dùng zoom ra toàn cầu hoặc kéo sang các quốc gia / châu lục khác.
      - Tự động di chuyển mượt mà (`flyTo`) đến trung tâm Tỉnh/Thành phố khi người dùng chọn bộ lọc Tỉnh/Thành (TP.HCM, Hà Nội, Đà Nẵng, Cần Thơ...).
    - **Đồng bộ hóa 100% Ghim Giá Nền Tối Sang trọng (Unified Dark Pill Markers)**:
      - Loại bỏ triệt để hiện tượng hộp màu trắng đè lệch tông trên bản đồ: Tất cả các tin đăng (cả VIP lẫn tin thường) đều dùng chung một phong cách ghim giá tông tối sang trọng (`bg-slate-900` viền sắc nét, chữ trắng đậm, mũi nhọn định vị tam giác đồng màu).
      - Phân cấp VIP thanh lịch qua nhãn huy hiệu bên trong: VIP Kim Cương (đỏ thương hiệu `#e03c31`), VIP Vàng (`amber-500`), VIP Bạc (`slate-600`), Tin thường (chỉ hiển thị giá gọn gàng).
    - **Thẻ Xem Nhanh Cố Định Đáy Bản Đồ (Fixed Docked Quick Preview Card & Zoom Lock)**:
      - Thay thế popup bóng khí trôi nổi bằng thẻ xem nhanh dạng Docked Card cố định ở góc dưới bên trái (`absolute bottom-4 left-4`), không bị rung lắc hay biến dạng khi thao tác bản đồ.
      - **Tự động khóa tính năng zoom khi mở thẻ chi tiết**: Kích hoạt `map.scrollZoom.disable()`, `map.doubleClickZoom.disable()` và cách ly sự kiện cuộn chuột (`onWheel.stopPropagation()`) trên thẻ xem nhanh, giúp người dùng thoải mái xem ảnh, đọc thông số phòng mà bản đồ bên dưới không bị phóng to thu nhỏ ngoài ý muốn.
      - Nhấp chuột ra nền bản đồ hoặc bấm nút (X) sẽ tự động đóng thẻ và mở lại tính năng zoom bình thường.
    - Xây dựng module không gian `frontend/src/lib/geo.ts`:
      - Thuật toán **Haversine Distance Formula** tính cự ly hình cầu chính xác giữa tin đăng và các trường đại học / điểm việc làm trọng điểm (Bách Khoa, ĐHQG Làng ĐH, UEH, HCMUTE, IUH, ĐH Y Dược, FPT SHTP, HUST, NEU, FTU...).
      - Hàm phân giải tọa độ thông minh **`resolveCoordinates()`**: Tự động nhận diện và phân giải tọa độ chính xác theo Quận/Huyện kèm độ trôi phân tán nhẹ dựa trên mã ID, khắc phục triệt để tình trạng tin đăng bị thiếu GPS hoặc tọa độ bằng 0.
      - Hàm sinh đa giác hình tròn **GeoJSON Polygon** (64 đỉnh) kết xuất trực quan lớp phủ bán kính (màu đỏ nhạt dịu mắt kèm viền nét đứt tinh tế).
    - Triển khai bộ lọc bán kính linh hoạt (1km, 2km, 3km, 5km) và tính năng sắp xếp ưu tiên *"Gần trường nhất"* (khoảng cách tăng dần).
    - Tích hợp chế độ xem phối cảnh nghiêng 3D (`pitch: 45°`), nút đổi giao diện bản đồ (Bản đồ / Vệ tinh), nút phóng to toàn màn hình `⛶` và nút căn chỉnh trọng tâm toàn cảnh Việt Nam (`Trọng tâm`).
    - Thanh thông báo ngữ cảnh nổi dưới đáy bản đồ (`ⓘ Phóng to bản đồ để xem chi tiết các phòng trọ`) khi người dùng zoom xa.
  - ✅ **Chuẩn hóa Giao diện & Trải nghiệm Người dùng (UI/UX Refinements)**:
    - Chuẩn hóa hệ thống Huy hiệu ([Badge.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/common/Badge.tsx)): Bổ sung ánh xạ tiếng Việt thân thiện người dùng cho trạng thái tin đăng `PUBLISHED` (Đang hiển thị), `PENDING` (Chờ duyệt), `DRAFT` (Bản nháp).
    - Loại bỏ nhãn VIP Bạc thừa lặp lại trong trang chi tiết phòng trọ (`/phong-tro/[slug]`).
    - Nâng cấp thanh tiến độ đo lường độ hoàn thiện tin đăng ([ListingManager.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/ListingManager.tsx)) từ đơn sắc sang dải màu chuyển tiếp tinh tế (Xám ➔ Xanh ngọc ➔ Vàng ➔ Đỏ) phản ánh trung thực mức độ phủ sóng.
    - Bổ sung Bubble Badge số đếm tin lưu ([SavedDropdown.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/common/SavedDropdown.tsx)) và lịch hẹn ([AppointmentsDropdown.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/common/AppointmentsDropdown.tsx)) cho tài khoản đã đăng nhập, tự động ẩn khi đăng xuất hoặc số đếm bằng 0.
  - ✅ **Kiểm thử chất lượng**:
    - Typecheck `npx tsc --noEmit` đạt 0 lỗi ở cả Frontend và Backend.
    - `npm run build` Backend NestJS biên dịch thành công 100%.

- **2026-09-24 (Natural-language Search Precision Fix)**:
  - ✅ **Giá có đơn vị tháng được lọc chính xác** (`query-parser.service.ts`): truy vấn như `5.3 triệu/tháng` hoặc `Căn hộ mini ... 5.3 triệu/tháng` dùng khoảng giá exact `5.300.000đ–5.300.000đ`, không còn áp dụng tolerance ±20%.
  - ✅ **Bổ sung stop-word ngữ cảnh** (`search-constants.ts`): loại `chỉ` sau khi parser đã extract giá, tránh biến từ nối thành điều kiện text-search làm mất kết quả.
  - ✅ **Fallback khớp nguyên tiêu đề** (`listings.service.ts`): nếu tiêu đề khớp đầy đủ nhưng metadata khu vực/loại phòng/tiện ích chưa đồng bộ, tin vẫn được trả về; các bộ lọc UI tường minh và điều kiện giá vẫn được tôn trọng.
  - ✅ **Kiểm thử hồi quy**: chuỗi `Căn hộ mini bếp riêng Quận Đống Đa chỉ 5.3 triệu/tháng` trả đúng tin giá `5.300.000đ`; bộ test smart search đạt `16/18` (2 case dữ liệu/test cũ không liên quan).
  - ✅ **Cài đặt tài khoản — cập nhật hồ sơ & đổi mật khẩu** (`/quan-ly/tai-khoan`, `authApi.ts`, `auth.service.ts`): lưu họ tên/avatar qua `PATCH /api/v1/auth/profile`; đổi mật khẩu qua `POST /api/v1/auth/password/change` với kiểm tra mật khẩu hiện tại, độ dài tối thiểu và bcrypt hash mới.
  - ✅ **Bảo vệ khu vực quản lý sau đăng xuất** (`quan-ly/layout.tsx`, `AuthContext.tsx`): chờ hydrate auth state để tránh nhấp nháy, tự chuyển về trang công khai khi session không còn; không thể giữ lại nội dung dashboard bằng nút Back hoặc truy cập URL trực tiếp.
  - ✅ **Xóa dữ liệu form đăng nhập sau logout** (`AuthModal.tsx`): mỗi lần mở modal sẽ reset số điện thoại/email, mật khẩu, dữ liệu đăng ký và trạng thái OTP, tránh hiển thị lại thông tin của tài khoản vừa đăng xuất.
  - ✅ **Upload ảnh đại diện lên Cloudinary** (`quan-ly/tai-khoan/page.tsx`): chọn JPG/PNG/WebP/AVIF tối đa 5MB bằng cách bấm vào toàn bộ vòng avatar/nút camera hoặc liên kết thay đổi ảnh, upload qua backend vào folder `tro-mate/avatars`, sau đó lưu URL CDN vào profile; có trạng thái đang tải và thông báo lỗi/thành công.

- **2026-09-17 (Search Bug Fix, VIP Upgrade in Edit Mode & Realtime Wallet Sync)**:
  - ✅ **Backend — Search Pipeline Fix** (`listings.service.ts`):
    - Fix critical bug: khi Query Parser extract structured data (quận, giá, loại phòng) từ keyword nhưng `remainingText` không match qua text search → `searchListingIds = []` (mảng rỗng) → WHERE clause `id IN ()` → luôn trả 0 kết quả.
    - Clear `searchListingIds = undefined` khi text search trả rỗng nhưng có structured filters, cho phép structured filters hoạt động độc lập.
  - ✅ **Backend — Partial/Prefix Search Support** (`query-parser.service.ts`, `search-constants.ts`, `listings.service.ts`):
    - Fix: gõ từng ký tự (ví dụ "x", "ph", "Thanh") không trả kết quả vì stop words filter quá aggressive và `removeStopWords` bỏ token < 2 ký tự.
    - Bỏ `'phong'`, `'gia'`, `'gan'` khỏi stop words — đây là từ khóa search phổ biến nhất trong ứng dụng phòng trọ.
    - Bỏ bộ lọc `token.length < 2` trong `removeStopWords` — cho phép ký tự đơn đi qua text search (`LIKE '%x%'`).
    - Thêm fallback trong `findAll()`: khi parser strip hết text (stop words, short tokens) nhưng user CÓ nhập query → dùng `normalizedQuery` để text search thay vì return 0.
  - ✅ **Frontend — Homepage Category Tabs Refactor** (`HeroSearch.tsx`, `FeaturedListings.tsx`, `page.tsx`):
    - Refactor tabs "Phòng trọ / Căn hộ / KTX / Ở ghép" từ navigation (`router.push`) sang inline state filter (`onCategoryChange` callback).
    - `FeaturedListings` nhận `activeCategory` prop, filter client-side, reset `visibleCount` khi đổi tab.
    - State lifting qua `page.tsx` với `useState` — đơn giản, clean, không over-engineering.
  - ✅ **Frontend — VIP Upgrade trong Edit Mode** (`usePostListingForm.ts`):
    - Fix: Step 4 trong chỉnh sửa tin cho phép chọn gói VIP nhưng submit handler **không gọi** `upgradeVipApi` → VIP tier không thay đổi, tiền không trừ.
    - Thêm logic: sau khi update listing content + room amenities → kiểm tra `selectedTier !== currentTier` → gọi `upgradeVipApi({ id, targetTier, durationDays })` → trừ tiền ví qua cùng endpoint `POST /listings/:id/upgrade`.
    - Nếu upgrade fail (ví không đủ tiền), error propagate lên outer catch → không hiện success modal.
  - ✅ **Frontend — RTK Query Cache Invalidation** (`listingApi.ts`):
    - `updateListing`, `deleteListing`, `upgradeListingVip` giờ invalidate **cụ thể listing ID tag** (`{ type: 'Listing', id }`) → trang chi tiết tự động refetch sau mutation.
    - `upgradeListingVip` thêm invalidate `{ type: 'Listing', id: 'SEARCH' }` và `'Wallet'` tag.
  - ✅ **Frontend — Realtime Wallet Balance Sync** (`AuthContext.tsx`):
    - Thêm `useGetWalletMeQuery` (RTK Query) vào `AuthContext` làm source of truth cho wallet balance.
    - Khi bất kỳ mutation nào invalidate `'Wallet'` tag → RTK Query tự động refetch → `useMemo` recompute → `localWallet` update → header hiển thị số dư mới ngay lập tức.
    - Không cần gọi `refreshWallet()` thủ công ở từng component — hoàn toàn reactive.
  - ✅ **Clean Code**: Xóa unused imports (`Loader2`, `RoomCategory`), TypeScript compile 0 lỗi.
- **2026-09-17 (Đồng bộ hóa Hệ thống Huy hiệu Toàn diện, Tích hợp Icon Zalo Vector chính thức, BestChoiceSection & Phân hệ Quản lý Khách hàng - Hóa đơn Zalo/VietQR)**:
  - ✅ **Đồng bộ hóa Hệ thống Huy hiệu & Chuẩn nhận diện Tin đăng (`Badge.tsx`)**:
    - Xây dựng component trung tâm [Badge.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/common/Badge.tsx) gom toàn bộ các loại nhãn trong ứng dụng: `Badge`, `VerifiedBadge`, `VipBadge`, `ListingStatusBadge`.
    - Triệt tiêu hoàn toàn tình trạng thiết kế thiếu nhất quán, lạm dụng shadow đậm, linear gradient hoặc viền dày lòe loẹt.
    - **Huy hiệu Xác thực (`VerifiedBadge`)**: Màu xanh ngọc lục bảo tinh tế (`bg-emerald-50 text-emerald-700 border-emerald-200/70`), tích xanh `CheckCircle2`, loại bỏ chữ "100%" thừa thãi để giữ tính lịch thiệp.
    - **Huy hiệu VIP (`VipBadge`)**: Tái lập màu sắc chuẩn BĐS cao cấp:
      - **VIP Kim Cương (`VIP_DIAMOND`)**: Nền đỏ hơi trong suốt tinh tế (`bg-rose-500/15 text-rose-700 border-rose-500/25`), biểu tượng `Gem` đỏ đồng bộ.
      - **VIP Vàng (`VIP_GOLD`)**: Nền vàng hổ phách dịu mát (`bg-amber-500/15 text-amber-800 border-amber-500/25`), biểu tượng `Crown`.
      - **VIP Bạc (`VIP_SILVER`)**: Nền xám bạc ánh kim loại (`bg-slate-100 text-slate-700 border-slate-300/80`), biểu tượng `Crown`.
    - **Quy tắc thứ tự hiển thị toàn hệ thống**: Thống nhất tuyệt đối **[Xác thực] trước ➔ [Loại gói tin VIP] sau**.
    - Áp dụng đồng bộ trên [ListingCard.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/listing/ListingCard.tsx), [BestChoiceSection.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/home/BestChoiceSection.tsx), trang chi tiết phòng trọ `/phong-tro/[slug]`, [ListingManager.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/ListingManager.tsx), và [MapView.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/map/MapView.tsx).
  - ✅ **Tích hợp Biểu tượng Zalo Vector chính thức (`ZaloIcon.tsx` & `zalo.svg`)**:
    - Bổ sung tài nguyên vector SVG Zalo chính thức vào `frontend/public/images/zalo.svg` và đóng gói thành component dùng chung [ZaloIcon.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/common/ZaloIcon.tsx) hỗ trợ tùy biến kích thước và màu sắc linh hoạt.
    - Thay thế toàn bộ các placeholder giả lập cũ (chữ Z tròn xanh, MessageSquare, Send) thành icon Zalo xịn tại:
      - Trang chi tiết phòng trọ: Nút **"Chat qua Zalo"** bên khung thông tin chủ nhà.
      - Modal liên hệ chủ trọ ([ContactLandlordModal.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/listing/ContactLandlordModal.tsx)): Tab "Zalo", nút CTA chính "Mở Zalo Chat ngay", nút "Nhắn tin Zalo" khi đã có lịch hẹn hoặc là khách thuê.
      - Quản lý khách hàng ([LeadManager.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/LeadManager.tsx)): Nút "Nhắn Zalo" nhanh cho từng Lead và danh sách lịch hẹn.
      - Quản lý hóa đơn ([InvoiceManager.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/InvoiceManager.tsx)): Nút "Gửi nhắc Zalo hàng loạt", nút gửi Zalo từng dòng và modal gửi hóa đơn kèm VietQR qua Zalo.
      - Menu thanh bên ([DashboardSidebar.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/DashboardSidebar.tsx)): Badge "Zalo QR" hiển thị icon Zalo mini trang nhã.
  - ✅ **Phân hệ Phòng trọ Tốt nhất (`BestChoiceSection.tsx`)**:
    - Thiết kế phân loại đa danh mục tab (Tất cả, Gần ĐH Bách Khoa, Căn hộ dịch vụ, KTX / Sleepbox, Studio cao cấp...).
    - Ảnh carousel chuyển đổi mượt mà, định dạng giá thuê, diện tích, vị trí và hiển thị đầy đủ cặp huy hiệu [Xác thực] + [VIP] chuẩn mực.
  - ✅ **Phân hệ Quản lý Khách hàng & Lịch hẹn xem phòng (`LeadManager.tsx` & Backend `leads.service.ts`)**:
    - Phân loại Lead thông minh theo 4 nguồn tiếp cận (`WEBSITE_CALL`, `ZALO_CHAT`, `DIRECT_FORM`, `AI_ASSISTANT`).
    - Quản lý trạng thái vòng đời khách thuê và lịch hẹn xem phòng trực quan với các mốc giờ sáng/chiều (`MORNING_SLOTS`, `AFTERNOON_SLOTS`).
    - Tương tác nhanh: 1 chạm gọi điện, 1 chạm mở Zalo Chat trao đổi trực tiếp với khách thuê.
  - ✅ **Phân hệ Quản lý Hóa đơn, Doanh thu & Tự động hóa Zalo / VietQR (`InvoiceManager.tsx`)**:
    - Lập hóa đơn tự động tính tiền phòng + điện nước theo chỉ số công tơ.
    - Nhúng mã VietQR Napas 247 động vào từng hóa đơn (tự động điền số tiền, STK và cú pháp gạch nợ).
    - Hỗ trợ gửi thông báo & biên lai hóa đơn qua Zalo ZNS / Zalo Chat đơn lẻ hoặc gửi hàng loạt theo danh sách chọn.
    - Thao tác gạch nợ / xác nhận thanh toán 1 chạm cập nhật trạng thái tức thì.
  - ✅ **Kiểm thử & Độ ổn định**:
    - Kiểm tra TypeScript (`npx tsc --noEmit`): Toàn bộ frontend và backend đều đạt 0 lỗi biên dịch.
    - Kiểm tra trực quan bằng trình duyệt (Playwright/Browser subagent): Xác nhận icon Zalo hiển thị chuẩn xác, sắc nét, layout modal và card hoàn toàn cân đối.

- **2026-09-12 (Tối ưu Quản lý Tin đăng, Cơ chế Deferred Upload Cloudinary & Layout Header Batdongsan.com.vn)**:
  - ✅ **Tái cấu trúc Header & Sidebar chuẩn Batdongsan.com.vn**:
    - Header mở rộng sát 2 mép màn hình (Edge-to-Edge `w-full px-4 sm:px-6`), loại bỏ hoàn toàn việc bị bó hẹp trong container trung tâm (`max-w-7xl`).
    - Tinh giản navigation links, loại bỏ các icon cồng kềnh giúp menu thông thoáng, không bị rớt dòng trên mọi độ phân giải màn hình desktop.
    - Avatar người dùng phẳng (Flat circle `#fde8e8`, chữ đỏ `#e03c31`), loại bỏ toàn bộ hiệu ứng shadow, ring viền, và linear gradient.
    - Nút "Đăng tin" dạng outline viền mảnh tinh tế chuẩn phong cách Batdongsan.
    - Đồng bộ avatar phẳng không shadow trên cả [DashboardSidebar.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/DashboardSidebar.tsx).
  - ✅ **Kiến trúc Deferred Upload ảnh lên Cloudinary**:
    - **Bước 3 (Xem trước tức thì)**: Kéo/thả ảnh chỉ tạo `URL.createObjectURL(file)` trong RAM client; không gửi request mạng lên Cloudinary; cho phép đổi ảnh bìa, xóa ảnh với độ trễ 0ms; xóa ảnh tự động gọi `URL.revokeObjectURL()` giải phóng bộ nhớ.
    - **Bước 4 (Xuất bản an toàn)**: Khi bấm "Đăng tin ngay", hệ thống mới gom toàn bộ các `File` gửi lên `/api/v1/upload/multiple` để batch upload lên Cloudinary CDN; lấy về các URL `https://res.cloudinary.com/...` chính thức và chỉ gửi các URL này vào database.
    - **Backend Protection**: Hàm `validateCoverImages()` trong `listings.service.ts` chặn tuyệt đối không cho phép bất kỳ URL nào bắt đầu bằng `blob:` hoặc không phải HTTP/HTTPS ghi vào database.
    - **Dọn dẹp DB**: Quét và chuẩn hóa toàn bộ ảnh trong database về link Cloudinary CDN xịn 100% (482/482 ảnh, 0 ảnh blob).
  - ✅ **Trang Quản lý Tin đăng (`ListingManager.tsx`) & Loại bỏ Mock Data**:
    - Xóa bỏ triệt để các số liệu hardcode ("Trang 4 · Đứng thứ 2", "↘ Tụt 56 hạng so với ngày đăng tin"); thay thế bằng thanh đo hiệu quả động theo cấp độ VIP (`vipTier`).
    - Tích hợp bộ lọc sắp xếp hoạt động thực tế: Mới nhất, Xem nhiều nhất, Giá tăng/giảm dần.
    - Bổ sung huy hiệu VIP Bạc (`VIP_SILVER`), Vàng (`VIP_GOLD`), Kim Cương (`VIP_DIAMOND`).
    - Tin VIP Kim Cương tự động ẩn nút "Nâng cấp VIP".
    - Tin đã xác thực (`isVerified === true`) hiển thị huy hiệu "ĐÃ XÁC THỰC" và ẩn nút gửi hồ sơ xác minh.
    - Tin chưa xác thực hiển thị nút "Gửi hồ sơ xác minh" mở modal [VerifyListingModal.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/VerifyListingModal.tsx) hướng dẫn 3 tiêu chí minh bạch.
    - Bổ sung fallback an toàn `onError` cho thumbnail: không bao giờ render icon lỗi ảnh vỡ trên màn hình.
  - ✅ **Sửa lỗi nhân đôi bài đăng (Dual-Write Bug)**:
    - Loại bỏ việc ghi kép tin đăng vào cả API backend và `ListingContext` (sessionStorage). Chuyển toàn bộ dữ liệu tin đăng sang Single Source of Truth (Database qua RTK Query).
    - Dọn dẹp các tin mẫu của tài khoản test `trandiphong004@gmail.com` trong seed và database, giữ lại tài khoản và số dư ví (8.000.000 VNĐ) để kiểm thử thực tế.

- **2026-09-12 (Milestone 8 - Tích hợp API Lưu tin yêu thích & Refactor SavedContext)**:
  - ✅ Tạo mới `frontend/src/store/api/favoriteApi.ts` — RTK Query API slice kết nối Backend Favorites:
    - `useGetMyFavoritesQuery()` — `GET /api/v1/favorites` (paginated, include listing đầy đủ).
    - `useAddFavoriteMutation()` — `POST /api/v1/favorites` (lưu tin).
    - `useRemoveFavoriteMutation()` — `DELETE /api/v1/favorites/:listingId` (bỏ lưu tin).
  - ✅ Refactor `SavedContext.tsx` — chuyển từ mock data + localStorage sang **Backend API khi đã đăng nhập**:
    - Khi **authenticated**: Gọi API backend qua RTK Query hooks, hỗ trợ **Optimistic Updates** (nhấn tim → cập nhật UI ngay, không đợi server).
    - Khi **chưa đăng nhập**: Fallback về localStorage (giữ nguyên trải nghiệm lưu tin offline).
    - Xem gần đây (View History) lưu local (tối đa 20 listing).
  - ✅ Fix lỗi `401 Unauthorized` khi token JWT hết hạn:
    - **Root cause**: `isAuthenticated = true` (từ stale token trong localStorage) → RTK Query gọi `/favorites` → 401 → unhandled rejection `[object Object]`.
    - **Fix**: Thêm `shouldQueryApi = isHydrated && isAuthenticated && !!accessToken`, chỉ gọi API sau khi auth state đã hydrate đầy đủ.
  - ✅ Fix lỗi `Cannot read properties of undefined (reading 'map')` trong `transformApiListing`:
    - **Root cause**: Backend `GET /favorites` chỉ include `room.property` mà thiếu `amenities`, `poster` và `_count`.
    - **Fix**: Cập nhật `favorites.service.ts` → include đầy đủ `amenities`, `poster`, `_count`.
  - ✅ Thêm `'Favorite'` tag vào `baseApi.ts` cho cache invalidation tự động.
  - ✅ Seed data: 211 favorites có sẵn trong DB, user test "Trần Thị Thuê Trọ" (`0923456789 / User@123456`) có 6 favorites.

- **2026-09-12 (Milestone 7 - Smart Search Pipeline: Tìm kiếm thông minh phòng trọ)**:
  - ✅ Xây dựng **Search Pipeline 5 bước** trong `listings.service.ts`:
    1. **Normalize Query** — Chuẩn hóa query (lowercase, trim, sửa lỗi chính tả phiên âm).
    2. **Detect Intent** — Trích xuất structured filters từ ngôn ngữ tự nhiên (giá, quận, tiện ích, loại phòng).
    3. **Apply Hard Filters** — Lọc Prisma WHERE chính xác (province, district, priceRange, roomType, amenity IDs).
    4. **Relevance Ranking** — Xếp hạng kết quả theo relevance: Title match > Amenity match > Description.
    5. **Paginate** — Phân trang trên tập đã sort (manual ID-based pagination để giữ thứ tự relevance).
  - ✅ Tạo `QueryParserService` (`backend/src/listings/search/query-parser.service.ts`):
    - Phân tích ngôn ngữ tự nhiên tiếng Việt: nhận diện giá (`dưới 3 triệu`), quận/huyện, tỉnh/thành phố, loại phòng, tiện ích.
    - Mapping đầy đủ 19 quận TP.HCM, 12 quận Hà Nội và các tỉnh/thành phố lớn.
    - Extract amenity IDs từ tên tiện ích trong query.
  - ✅ Tạo `SearchNormalizer` (`search-normalizer.ts`):
    - **Spell correction patterns** (phonetic misspellings): `khep kinh` → `khep kin`, `dieu hao` → `dieu hoa`, v.v.
    - Normalize diacritics-insensitive matching.
  - ✅ Tạo `SearchConstants` (`search-constants.ts`):
    - Mapping đầy đủ: tỉnh/thành phố, quận/huyện, loại phòng, tiện ích.
    - Filter constants cho frontend: `PRICE_RANGES`, `ROOM_TYPES`, `AREA_RANGES`.
  - ✅ Migration `20260912010000_add_unaccent_extension`:
    - Cài extension `unaccent` vào PostgreSQL cho full-text search tiếng Việt.
    - Tạo `immutable_unaccent()` function cho index-friendly unaccent operations.
  - ✅ Cập nhật `ListingQueryDto` — Thêm các filter params: `province`, `district`, `minPrice`, `maxPrice`, `roomType`, `amenities`, `minArea`, `maxArea`, `q` (search text).
  - ✅ Frontend trang `/phong-tro/page.tsx`:
    - Sidebar bộ lọc: tỉnh/thành phố, quận/huyện, khoảng giá, loại phòng, diện tích, tiện ích.
    - Lọc nâng cao (AdvancedFilterModal): tick nhiều tiện ích cùng lúc.
    - Kết nối RTK Query `useSearchListingsQuery()` với đầy đủ query params.

- **2026-09-12 (Milestone 6 - Listing Management Service, Seed Data 100+ listings & Cloudinary Upload)**:
  - ✅ Tạo `UploadModule` (`backend/src/upload/`):
    - `UploadController` — `POST /api/v1/upload/listing-image` (multipart/form-data, max 10MB).
    - `UploadService` — Tích hợp **Cloudinary** upload, auto-resize, format optimization (WebP/AVIF).
    - Hỗ trợ signed upload với preset, folder structure (`tro-mate/listings/`).
  - ✅ Tạo `frontend/src/lib/cloudinary.ts` — Client-side Cloudinary upload utilities.
  - ✅ Cập nhật `backend/prisma/seed-data.ts`:
    - **12 chủ trọ bổ sung** (ADDITIONAL_OWNERS) với thông tin cá nhân đa dạng.
    - **15 người thuê bổ sung** (ADDITIONAL_RENTERS) đại diện sinh viên, người đi làm.
    - **100+ listing templates** (`generateBulkProperties()`) phân bổ:
      - Đa dạng loại phòng: `ROOM`, `APARTMENT`, `STUDIO`, `SHARED_ROOM`, `DORMITORY`, `SLEEPBOX`.
      - Phủ rộng 19 quận TP.HCM + 12 quận Hà Nội + Đà Nẵng, Bình Dương, Đồng Nai.
      - Khoảng giá thực tế: 1.2 triệu – 12 triệu VND.
      - Ảnh Cloudinary thực tế cho từng listing.
    - **Bulk engagement data**: 150-200 favorites, 500-800 interactions, 60-80 recommendations, 30-50 leads, 10-15 reports.
  - ✅ Mở rộng `seed.ts`:
    - 8 listing chi tiết (listing1-listing8) với đầy đủ mô tả, giá, ảnh thực tế.
    - Bulk seed idempotent: chạy lại không nhân đôi dữ liệu.
  - ✅ Tạo `frontend/src/store/api/listingApi.ts` — RTK Query API slice:
    - `useSearchListingsQuery()` — `GET /api/v1/listings` (paginated, filtered).
    - `useGetListingBySlugQuery()` — `GET /api/v1/listings/:slug`.
    - `transformApiListing()` — Chuyển đổi Backend response → Frontend `RoomListing` type.
  - ✅ Cập nhật `ListingContext.tsx` — Merge API data + local data, fallback mock khi API unavailable.
  - ✅ Cập nhật `FeaturedListings.tsx` — Sử dụng API data từ `ListingContext`.
  - ✅ Cấu hình `next.config.ts` — Thêm domain `res.cloudinary.com` cho `next/image`.
  - ✅ Cập nhật `.env.example` — Thêm biến Cloudinary: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- **2026-09-12 (Listing Package Tiers, Flexible Daily Pricing & Listing Verification)**:
  - ✅ **Database & Prisma Schema Migration**:
    - Bổ sung enum `ListingPackageTier` (`NORMAL`, `VIP_SILVER`, `VIP_GOLD`, `VIP_DIAMOND`).
    - Cập nhật model `ListingPackage`: thêm `tier: ListingPackageTier @default(NORMAL)` và chuyển đổi cơ chế giá sang đơn giá theo ngày `dailyPrice: Decimal @default(0) @db.Decimal(14, 2)`.
    - Cập nhật model `ListingPackagePurchase`: thêm `daysCount: Int @default(1)` cho phép chủ trọ tự do chọn thời hạn mua linh hoạt từ 1 ngày trở lên (`daysCount >= 1`), loại bỏ hoàn toàn các gói cứng ngày.
    - Cập nhật model `Listing`: thêm `isVerified: Boolean @default(false)` và `verifiedAt: DateTime?` làm huy hiệu tin đăng xác thực thực tế, độc lập hoàn toàn với trạng thái xuất bản `ListingStatus (PUBLISHED, HIDDEN, EXPIRED)`.
    - Đánh chỉ mục tối ưu truy vấn: `@@index([tier])`, `@@index([isVerified])`, `@@index([status])`.
    - Tạo migration chính thức: `20260912012256_add_listing_package_tier_and_verification`.
  - ✅ **Backend API & Service**:
    - DTO Validation: Cập nhật `CreateListingPackageDto` hỗ trợ `tier` và `dailyPrice`.
    - Query Filter: Thêm tham số lọc `?isVerified=true|false` vào `ListingQueryDto` (sử dụng `@Transform` parse boolean chuẩn).
    - Service Optimization: Tối ưu query Prisma trong `findAll()` và `findMine()` chỉ join `packagePurchases` đang `ACTIVE` và còn hạn (`endDate >= now`), tránh over-fetching và N+1 query.
  - ✅ **Frontend Architecture & Clean Code Refactoring**:
    - Mở rộng `catalogApi.ts` (RTK Query): Thêm endpoint `getListingPackages` kết nối trực tiếp `@Get('catalog/listing-packages')` từ Backend làm Single Source of Truth cho bảng giá.
    - Tách nhỏ God Component `ListingManager.tsx`: Trích xuất thành 2 sub-components độc lập [UpgradeVipModal.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/UpgradeVipModal.tsx) và [PushListingModal.tsx](file:///f:/Tro_Mate_Project/frontend/src/components/dashboard/PushListingModal.tsx).
    - Chuẩn hóa Constants: Khai báo tập trung [package.constants.ts](file:///f:/Tro_Mate_Project/frontend/src/constants/package.constants.ts) chứa `DURATION_DAY_PRESETS = [1, 3, 7, 15, 30, 60]`, metadata màu sắc và fallback price.
    - Tính toán chi phí thời gian thực: Cho phép chủ trọ chọn từ 1 ngày hoặc nhập số ngày tùy ý; popup tự động tính `Tổng = Số ngày × Đơn giá gói/ngày - Voucher`.
    - Bộ lọc tin xác thực: Tích hợp checkbox "Chỉ hiện tin đã xác thực" tại trang danh mục `/phong-tro`, hiển thị huy hiệu tích xanh trên thẻ tin.
  - ✅ **Seed Data**:
    - Nạp 4 gói tin theo ngày: `STANDARD_FREE` (0đ), `VIP_SILVER` (5.000đ/ngày), `VIP_GOLD` (15.000đ/ngày), `VIP_DIAMOND` (35.000đ/ngày).
    - Gán nhãn `isVerified = true` cho ~75% tin đăng mẫu trong hệ thống.
    - Seed đầy đủ 120 tin đăng, 40 chủ trọ, 41 người thuê và liên kết lịch hẹn xem phòng thực tế.
  - ✅ **Kiểm thử tự động**:
    - Backend Unit Tests: 32/32 tests pass (Auth, Billing, Guards, Health).
    - Frontend Next.js Turbopack: 18 routes biên dịch thành công 0 lỗi.

- **2026-09-12 (Phân hệ Nạp tiền Ví điện tử - PayOS & VietQR Gateway Dual-Mode)**:
  - ✅ **Kiến trúc Dual-Mode linh hoạt**: Hỗ trợ tự động chuyển đổi giữa **Mock/Sandbox Mode** (sinh mã VietQR động qua `vietqr.io` với STK TPBank cá nhân, hỗ trợ nút "Giả lập chuyển khoản" 1 chạm cho môi trường dev/staging) và **Live Mode** (kết nối cổng thanh toán PayOS qua `@payos/node` v2) chỉ qua biến môi trường `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` mà không cần sửa code.
  - ✅ **Prisma & Cơ sở dữ liệu**: Bổ sung trường `orderCode BigInt? @unique` và `@@index([orderCode])` vào model `Transaction` trong `schema.prisma` phục vụ việc tra cứu và đối soát giao dịch nạp tiền thời gian thực.
  - ✅ **Backend API (`BillingModule`)**:
    - `POST /api/v1/wallet/deposit`: Khởi tạo yêu cầu nạp tiền, kiểm tra hạn mức tối thiểu (10.000 đ) và trả về thông tin VietQR ngân hàng.
    - `@Public() POST /api/v1/billing/webhook`: Điểm tiếp nhận Webhook từ PayOS; xác thực chữ ký bảo mật HMAC SHA256; bảo đảm tính toàn vẹn và chống trùng lặp (idempotency); cộng tiền ví nguyên tử qua `prisma.$transaction`.
    - `GET /api/v1/billing/transactions/:orderCode/status`: Endpoint tra cứu trạng thái giao dịch phục vụ polling từ phía Client.
    - `POST /api/v1/billing/transactions/:orderCode/mock-complete`: Endpoint hỗ trợ giả lập thanh toán thành công trong chế độ Sandbox.
  - ✅ **Frontend UI/UX (`DepositModal.tsx`)**:
    - 3 bước trực quan: Chọn số tiền (các mốc gợi ý 200k, 500k, 1M, 2M, 5M + nhập số tiền tùy ý) ➔ Quét mã VietQR chuyển khoản (mã QR to 240px, đếm ngược 15 phút, sao chép STK/nội dung 1 chạm) ➔ Màn hình biên lai giao dịch thành công (biểu tượng checkmark SVG động lớn nổi bật, chi tiết mã GD, phương thức, thời gian, số dư mới và nút Hoàn tất).
    - Đồng bộ Design System Trọ Mate: Loại bỏ hoàn toàn các badge dạng active dot màu xanh gây rối mắt, tối ưu kích thước biểu tượng to rõ ràng chuẩn fintech.
    - Tích hợp RTK Query polling tự động (2.5s) và cơ chế làm mới token ngầm (`baseQueryWithReauth`) trong `baseApi.ts` đảm bảo phiên làm việc không bị gián đoạn.
  - ✅ **Kiểm thử tự động đạt 100%**:
    - Backend Unit Tests: 32/32 tests pass (bổ sung 5 tests cho `BillingService` kiểm tra tạo nạp tiền, xử lý webhook chuẩn, chống xử lý trùng lặp, từ chối chữ ký giả mạo và giả lập thanh toán).
    - Type-check: Frontend & Backend TypeScript compiler 0 lỗi (`tsc --noEmit`).
    - Build: `nest build` và `next build` biên dịch thành công.

- **2026-09-12 (Phone Verification Single Source of Truth)**:
  - ✅ Loại bỏ cột `User.phoneVerified` khỏi Prisma và PostgreSQL; sự tồn tại của quan hệ `User.phoneNumber` là nguồn sự thật duy nhất.
  - ✅ `phoneVerified` và `hasVerifiedPhone` trong response auth được tính tại runtime từ `user.phoneNumber !== null`, không còn là trạng thái lưu trữ độc lập.
  - ✅ Bắt buộc `@RequirePhoneVerification()` cho toàn bộ thao tác tạo/cập nhật/xóa Property, Room và Listing; API đọc vẫn khả dụng theo quyền public/JWT hiện có.
  - ✅ Xác nhận user không có `PhoneNumber` nhận HTTP 403 trên cả sáu endpoint PATCH/DELETE thuộc khu vực người cho thuê.
  - ✅ Migration `20260912000000_use_phone_number_as_verification_source`, Prisma Client, seed, Swagger và README đã được đồng bộ; lint, type-check, build và 27/27 unit test đều pass.

- **2026-09-11 (Backend Domain APIs, Refactor & Swagger)**:
  - ✅ Bổ sung các API nền tảng cho property/room, listing/image, catalog, favorite, lead/appointment, interaction, preference, notification, report, discovery, billing và admin users.
  - ✅ Refactor `EngagementModule` theo từng feature nhỏ; tách accounts thành `users` và `billing`; thêm `DiscoveryModule`.
  - ✅ Đồng bộ Prisma với class diagram; không tồn tại các field ngoài thiết kế `Listing.isAvailable` và `Favorite.isFavorite`.
  - ✅ Đăng ký global Throttler/JWT/Roles/PhoneVerification guards và giữ `/health` là public endpoint.
  - ✅ Chuẩn hóa Swagger security scheme `JWT-auth`, DTO examples và kiểu số cho `page`/`limit`.
  - ✅ Mở rộng seed liên kết xuyên suốt 26 model để test trực tiếp trên Swagger; seed chạy lại không nhân đôi dữ liệu cốt lõi.
  - ✅ Xác nhận: Prisma schema/migration hợp lệ, lint sạch, type-check/build thành công, 27/27 unit test pass và 24 nhóm HTTP smoke check pass; Swagger công bố 51 paths.

- **2026-09-11 (Hotfix - Sửa lỗi Xác thực Số điện thoại & Validation đăng ký)**:
  - ✅ **[Fix critical]** Sửa lỗi "Mã xác thực không hợp lệ" khi liên kết SĐT cho tài khoản Google:
    - **Root cause**: `PhoneVerifiedBanner.tsx` gọi `sendAddPhoneOtp` (backend in-memory OTP) nhưng `OTPModal.tsx` lại cố `confirmFirebasePhoneOtp()` → `window.confirmationResult` không được set → throw lỗi ngay trước khi gọi backend.
    - **Fix**: Thay `sendAddPhoneOtp` bằng `sendFirebasePhoneOtp` trong `PhoneVerifiedBanner` để đồng bộ flow với luồng đăng ký. Firebase tự set `window.confirmationResult` → OTPModal confirm thành công.
  - ✅ **[Fix backend]** `verifyAndAddPhone` trong `auth.service.ts` bổ sung xác thực qua `firebaseIdToken` (giải mã JWT, kiểm tra `phone_number` field), fallback về in-memory OTP service — mirror logic của `register()`.
  - ✅ **[Fix frontend]** `OTPModal.tsx`: Truyền `firebaseIdToken` vào `verifyAndAddPhoneMutation` (trước đó bỏ sót, chỉ gửi `phoneNumber` và `otp`).
  - ✅ **[Fix DTO]** `verify-phone.dto.ts`: Thêm `IsOptional` vào import (`@IsOptional()` đã dùng nhưng chưa import).
  - ✅ **[Fix authApi]** `authApi.ts`: Cập nhật type `verifyAndAddPhone` thêm trường `firebaseIdToken?: string`.
  - ✅ **[Fix UX]** `OTPModal.tsx` — Resend OTP: Tự tạo `recaptcha-container` động nếu chưa có trong DOM + clear `recaptchaVerifier` cũ trước khi gửi lại, tránh lỗi Firebase "reCAPTCHA has already been rendered".
  - ✅ **[Fix validation]** Thêm `recaptcha-container` ẩn vào JSX của `OTPModal` để đảm bảo container luôn tồn tại khi modal mở ngoài ngữ cảnh `AuthModal`.

- **2026-09-10 (Phase 1 - Full-Stack Authentication, Profile & Phone Verification)**:
  - ✅ Kết nối thành công toàn diện Front-end (Next.js 16 + App Router) và Back-end (NestJS 11 + Prisma).
  - ✅ Xây dựng `authSlice.ts` trong Redux Toolkit lưu trữ phiên làm việc, token và profile, tự động đồng bộ `localStorage`.
  - ✅ Xây dựng `authApi.ts` mở rộng từ `baseApi.ts` (RTK Query) tự động đính kèm `Authorization: Bearer <token>` vào mọi request đến Backend.
  - ✅ Nâng cấp `AuthModal.tsx` và `OTPModal.tsx`:
    - Đăng nhập Số điện thoại / Email + Mật khẩu kết nối trực tiếp `POST /api/v1/auth/login`.
    - Đăng ký tài khoản luồng 2 bước: Gửi OTP (`POST /api/v1/auth/register/send-otp`) -> Nhập mã OTP 6 số (`POST /api/v1/auth/register`).
    - Nút Demo 1-chạm kết nối trực tiếp tài khoản mẫu trong Database (Chủ trọ, Admin, Người thuê).
    - Đăng nhập Google một chạm kết nối `POST /api/v1/auth/google`.
  - ✅ Bổ sung endpoint `PATCH /api/v1/auth/profile`: Cập nhật họ tên và avatar cho người dùng đã xác thực.
  - ✅ Đảm bảo `GET /api/v1/auth/me` trả về đầy đủ hồ sơ kèm trạng thái và số dư Ví (`wallet`).
  - ✅ Tạo component `PhoneVerifiedBanner.tsx` hiển thị cảnh báo và hỗ trợ kích hoạt xác thực số điện thoại tại chỗ cho tài khoản chưa có số điện thoại.
  - ✅ Kiểm thử tự động đạt 100%:
    - Frontend Vitest: 7/7 tests passed.
    - Backend Vitest: 27/27 tests passed.
    - Frontend Playwright E2E: 3/3 tests passed (Home page, Modal Auth, Demo login).
    - Next.js build: 18 routes biên dịch thành công 0 lỗi.
    - NestJS build: 0 lỗi.

- **2026-09-12 (Milestone 5 - Phân tầng Ưu tiên Tin đăng VIP & Tăng hạng Xác thực - Senior Architecture)**:
  - ✅ Chuẩn hóa mô hình `Listing`:
    - Thêm `priorityLevel: Int (3: VIP_DIAMOND, 2: VIP_GOLD, 1: VIP_SILVER, 0: NORMAL)` phục vụ phân tầng ưu tiên và phân trang sub-10ms.
    - Thêm `vipTier: ListingPackageTier` để frontend render trực tiếp không cần parse chuỗi.
    - Thêm `packageExpiredAt: DateTime?` hỗ trợ lazy sweep tự động hạ cấp gói VIP khi hết hạn.
    - Loại bỏ trường dư thừa `isFeatured: Boolean` theo nguyên tắc Single Source of Truth (SSOT).
    - Tạo PostgreSQL Composite Index: `(status, priorityLevel DESC, isVerified DESC, publishedAt DESC)`.
  - ✅ Triển khai thuật toán sắp xếp đa tầng chuẩn BĐS chuyên nghiệp:
    - Cấp 1: `priorityLevel DESC` (Kim Cương ➔ Vàng ➔ Bạc ➔ Thường).
    - Cấp 2: `isVerified DESC` (Trong cùng cấp, tin **Đã xác thực** luôn xếp TRÊN tin **Chưa xác thực**).
    - Cấp 3: `publishedAt DESC` (Tin mới hơn xếp trước).
  - ✅ Nâng cấp Full-Text Search Relevance Scoring: Tự động cộng điểm thưởng (boost) cho VIP (+20, +12, +6) và Xác thực (+10) trong câu Raw SQL.
  - ✅ Cập nhật toàn diện dữ liệu mẫu `seed.ts` và `seed-data.ts`: Phủ đủ 8 ma trận kiểm thử (4 cấp VIP × 2 trạng thái xác thực), kèm bản ghi `ListingPackagePurchase` cho các tin VIP.
  - ✅ Vượt qua 100% kiểm thử Type-Check và xác minh thứ tự hiển thị bằng script kiểm toán dữ liệu thực tế.

- **2026-10-14 (Milestone 6 - Spatial GIS Map & Real-time Distance Comparison Subsystem - Senior Architecture)**:
  - 🗺️ **Kiến trúc Bản đồ Tương tác & So sánh Cự ly Địa lý (Spatial GIS & Route Comparison)**:
    - **Cơ chế phản ứng tự động (Declarative Reactive Comparison)**: Chuẩn hóa trạng thái so sánh theo dạng suy dẫn phản ứng `isComparing = Boolean(selectedListing && userLocation)`. Khắc phục triệt để lỗi bất đồng bộ trạng thái khi tọa độ GPS người dùng trả về sau thao tác click hoặc khi người dùng điều hướng từ trang chi tiết tin (`/phong-tro/[slug]`).
    - **Tuyến đường trực quan tương phản cao (Dual-layer High-contrast Route Line)**: Kiến trúc 2 tầng layer trên MapLibre GL: Lớp lót viền trắng (Casing Line: 6.5px, opacity 0.95) đặt dưới lớp nét đứt xanh hoàng gia (Dash Line: 3.5px, `#2563eb`, pattern [2, 2]). Khắc phục hoàn toàn hiện tượng đường nối bị chìm vào nền vệ tinh, công viên hoặc lớp phủ ranh giới Việt Nam (`#008d7d`).
    - **Đồng bộ hóa Camera không gian (Smart Spatial Camera Synchronization)**: Tự động tính toán `LngLatBounds` để bao quát đồng thời vị trí người dùng và phòng trọ khi kích hoạt so sánh. Hỗ trợ cơ chế Focus 1 chạm: Nhấp vào ghim hoặc thanh tiêu đề phòng trọ sẽ tự động bay camera và phóng to chuẩn xác vào phòng trọ ở mức zoom 15.
  - 🎨 **Chuẩn hóa Giao diện & Trải nghiệm Người dùng (Design System & Senior UX/UI Standards)**:
    - **Thanh điều khiển thu phóng tinh tế (Synchronized Quick Comparison Bar)**: Thiết kế đồng bộ 100% với hệ thống Map Toolbar: Thẻ kính mờ trắng ngọc trai (`bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-sm rounded-lg`), hiển thị tên phòng trọ rút gọn, ghim định vị vector và nút bấm "Tắt so sánh" nhanh.
    - **Biểu tượng Ghim phẳng chuẩn quốc tế (Flat Vector Map Pin)**: Loại bỏ triệt để hiệu ứng mờ nhạt, linear gradient và bóng hào quang neon (`colored drop-shadow`, `blur blob`). Chuyển sang biểu tượng giọt nước đỏ đặc `#e03c31` kết hợp tâm tròn trắng tinh khôi chuẩn Google Maps/Apple Maps, khắc phục lỗi icon bị bít kín giống "quả bóng bay".
    - **Nút "Vị trí của tôi" nhận biết ngữ cảnh thời gian thực (Context-aware Geolocation Button)**:
      - Nút luôn hiển thị trên toolbar để người dùng kích hoạt định vị GPS hoặc quay về vị trí cá nhân bất kỳ lúc nào.
      - Tích hợp hook kiểm tra camera theo thời gian thực: Chỉ chuyển màu chữ và icon sang xanh dương đậm (`text-blue-600 font-bold`) khi camera bản đồ đang thực sự zoom đúng vào vị trí GPS của người dùng (`zoom >= 13.5` và tâm camera cách vị trí người dùng $< 400$m).
      - Khi người dùng kéo map đi nơi khác hoặc zoom toàn cảnh, nút tự động trả về màu xám trung tính phẳng (`text-slate-700 hover:bg-slate-100 font-semibold`), không sử dụng khung viền xanh thô kệch.
  - 🧹 **Tối ưu hóa Hiệu năng & Clean Architecture**:
    - Thu dọn toàn bộ các import và biến trạng thái dư thừa (`showComparison`, `PROVINCE_CENTROIDS`, `PROVINCES`, `Navigation`, `LocateFixed`, `Loader2`, `Home`, `Maximize2`, `Route`, `getLandmarkProvinceShort`).
    - Phòng chống triệt để memory leak và duplicate layer: Cơ chế dọn dẹp an toàn `removeLayers()` trước khi tái tạo source/layer khi đổi kiểu bản đồ (Roadmap / Satellite).
    - Vượt qua 100% kiểm thử Type-Check (`tsc --noEmit`), chạy mượt mà 60fps trên WebGL.

- **2026-09-29 (Milestone 5 - Smart Dual-Role Recognition & Context-Preserved Navigation)**:
  - 🧠 **Bài toán nghiệp vụ**: Nền tảng dùng chung 1 tài khoản (`UserRole: USER`) cho cả Người tìm trọ và Chủ trọ. Hệ thống cần tự động nhận diện danh tính khi đăng nhập để định tuyến thông minh mà không "bắt cóc" ngữ cảnh của người dùng, đồng thời giải quyết triệt để trường hợp người đăng tin nhượng phòng / ở ghép.
  - 🛡️ **Lớp 1 - Bảo toàn ngữ cảnh (Context Preservation Guard)**:
    - Nếu người dùng đăng nhập khi đang xem dở một phòng trọ (`/phong-tro/[slug]`), bản đồ (`/ban-do`), AI chat (`/tro-mate-ai`), tin đã lưu... hệ thống **100% giữ nguyên trang hiện tại**, không làm gián đoạn trải nghiệm.
    - Chỉ áp dụng logic định tuyến tự động khi đăng nhập từ Trang chủ (`/`) hoặc trang auth độc lập.
  - ⚡ **Lớp 2 - Phân loại định danh cứng (Deterministic Classification - Zero Overhead)**:
    - **Chủ trọ kinh doanh (`isLandlord: true`)**: Sở hữu dãy trọ (`Property`) có $\ge 2$ phòng HOẶC có $\ge 2$ bài đăng đồng thời $\rightarrow$ Tự động chuyển vào `/quan-ly` kèm Toast thông báo chào mừng thân thiện.
    - **Người nhượng phòng / Ở ghép (`listingCount: 1`, `isLandlord: false`)**: Bản chất là người đi thuê pass cọc/tìm bạn $\rightarrow$ **VẪN Ở LẠI TRANG CHỦ `/`**, không bị ép vào dashboard quản trị dãy trọ phức tạp.
    - **Người tìm phòng thuần túy (`listingCount: 0`)**: Ở lại trang chủ `/`.
    - **Hiệu năng**: Không dùng scoring/trọng số, không ghi log hành vi làm tốn IOPS. Backend chạy song song 2 câu query có sẵn B-Tree index (`ownerId`, `posterId`) chỉ mất $< 2$ms.
  - 🎨 **Lớp 3 - Giao diện chuyển đổi ngữ cảnh (Contextual Mode Switcher)**:
    - **Không đặt nút toggle trên Header navbar** nhằm giữ phong cách thiết kế phẳng, thanh thoát, sang trọng.
    - **Hero Switcher Card** đặt nổi bật ở đầu Dropdown Avatar (Desktop) và Mobile Navigation Drawer (Mobile):
      - Khi ở Sàn tìm kiếm (`!isManagementRoute`): Chủ trọ thấy card dẫn vào `/quan-ly`; Người có 1 tin nhượng thấy shortcut `📋 Bài đăng của bạn (1 tin)` dẫn thẳng tới `/quan-ly/tin-dang`; Người tìm phòng chỉ thấy các liên kết tiêu dùng.
      - Khi ở Khu vực Quản lý (`isManagementRoute`): Hiển thị card `🔍 Quay lại Sàn Tìm Kiếm Phòng Trọ` dẫn về `/`.
  - 🔄 **Lớp 4 - Cập nhật trạng thái tức thời (Real-time State Update)**:
    - Sau khi hoàn tất đăng tin mới trong `/dang-tin`, hệ thống tự động cập nhật `listingCount` và cờ vai trò trong Redux memory ngay lập tức mà không cần F5 hay đăng nhập lại.
  - 🧪 **Kiểm thử tự động & Build**:
    - Backend: 72/72 Vitest unit tests passed (bổ sung test cases phân loại `isLandlord` cho multi-room property và single-listing subleaser).
    - Frontend: 8/8 Vitest unit tests passed, Next.js Turbopack production build thành công 19/19 routes (đã bọc `<Suspense>` chuẩn hóa cho `/dang-tin`).
  - 📖 **Tài liệu Kỹ thuật Chi tiết**: Xem toàn bộ phân tích nghiệp vụ, thuật toán và sơ đồ tuần tự tại [docs/co-che-phan-quyen-va-dieu-huong-thong-minh.md](docs/co-che-phan-quyen-va-dieu-huong-thong-minh.md).

- **2026-09-24 (Hotfix - Real-time wallet balance after top-up)**:
  - ✅ **Root cause**: `refreshWallet()` in `AuthContext` was refetching `/auth/me`, while every balance display subscribes to the separate `getWalletMe` RTK Query cache. A webhook-confirmed top-up therefore left the displayed balance stale until reload.
  - ✅ **Fix**: `refreshWallet()` now refetches the canonical `/wallet/me` query. `DepositModal` waits for that refresh before showing the receipt, so the receipt and all wallet consumers, including `/bang-gia`, render the confirmed balance without F5.
  - ✅ **Idempotency**: a per-modal `completedRef` allows exactly one completion path for repeated polling responses or a race between simulation and polling; it prevents duplicate refresh, confetti and success handling.
  - ✅ **Verification**: frontend `npx tsc --noEmit` passes with 0 errors.

- **2026-09-10 (Milestone 4 - Phân hệ Membership & Listing Package theo Class Diagram mới)**:
  - ✅ Nâng cấp mô hình dữ liệu lên **26 Models** và **24 Enums** bám sát Class Diagram & Enums mới nhất.
  - ✅ Tách và đổi tên `ServicePackage` thành `MembershipPackage` (gói thành viên/hội viên) kết hợp bảng thành phần `MembershipBenefit` (`FREE_LISTING`, `LISTING_DISCOUNT`, `VOUCHER`) theo quan hệ Composition `1 ◆── 1..*`.
  - ✅ Thêm hệ thống gói dịch vụ tin đăng độc lập: `ListingPackage` (Đẩy tin 24h, Ghim nổi bật 7 ngày, VIP Banner 30 ngày) và `ListingPackagePurchase` (gắn với tin đăng cụ thể).
  - ✅ Hợp nhất trạng thái mua gói thành `PurchaseStatus` (`PENDING`, `ACTIVE`, `EXPIRED`, `CANCELLED`) dùng chung cho cả `Subscription` và `ListingPackagePurchase`.
  - ✅ Mở rộng `TransactionType` (`DEPOSIT`, `MEMBERSHIP_PAYMENT`, `LISTING_PACKAGE_PAYMENT`, `REFUND`) và liên kết tùy chọn `Transaction -> ListingPackagePurchase` (`onDelete: SetNull`).
  - ℹ️ Giai đoạn này từng bổ sung `User.phoneVerified`; cờ lưu trữ này đã được loại bỏ ở migration ngày 2026-09-12 để dùng `PhoneNumber` làm nguồn sự thật duy nhất.
  - ✅ Cập nhật `seed.ts`: nạp 2 gói thành viên kèm quyền lợi chi tiết và 3 gói dịch vụ tin đăng; trạng thái xác thực được thể hiện bằng bản ghi `PhoneNumber`.
  - ✅ Vượt qua toàn bộ kiểm thử tự động: `prisma validate`, `prisma:seed`, `type-check` (0 lỗi), `lint` (0 lỗi), 27/27 Vitest unit tests, `nest build` và kiểm thử HTTP trực tiếp thành công.

- **2026-09-10 (Milestone 3 - Authentication & Authorization Subsystem)**:
  - ✅ Cập nhật mô hình dữ liệu bảo mật theo Class Diagram mới nhất:
    - `User 1 ──── 0..1 PhoneNumber`: Mỗi User có tối đa 1 SĐT (`userId @unique`, `number @unique`).
    - `AuthIdentity.passwordHash: String?`: Hash mật khẩu bằng `bcrypt` (10 salt rounds).
    - Loại bỏ hoàn toàn các trường cờ boolean `isVerified`/`phoneVerified`. Việc có bản ghi `PhoneNumber` chính là bằng chứng xác thực duy nhất.
  - ✅ Kiến trúc Stateless JWT với Payload tinh gọn & bất biến: `{ sub: string, role: UserRole }`. Không lưu `email` hay cờ SĐT vào token.
  - ✅ Xây dựng hệ thống bảo vệ đa lớp:
    - `JwtAuthGuard` (Global Guard mặc định khóa API, mở bằng `@Public()`).
    - `RolesGuard` (`@Roles(...)` phân quyền RBAC `USER` / `ADMIN`).
    - `PhoneVerificationGuard` (`@RequirePhoneVerification()` truy vấn DB động và gán `req.userPhone`).
    - `@nestjs/throttler` (Rate Limiting chống brute-force và spam OTP).
  - ✅ Hoàn thành 11 API endpoints xác thực: Đăng ký kèm OTP, Đăng nhập (Phone/Email), Google OAuth, Đổi SĐT, Cấp mới Token (`/auth/refresh`), Đăng xuất, Lấy Profile (`/auth/me`).
  - ✅ Triển khai kiểm thử tự động toàn diện: 27/27 Vitest unit tests cho Controller, Service, Guards.
  - ✅ Kiểm tra toàn diện `type-check`, `lint`, `build` và kiểm thử HTTP trực tiếp trên server thật thành công 100%.
  - ✅ Cập nhật `README.md` đồng bộ hóa sơ đồ luồng Mermaid, danh sách API, tài khoản seed và hướng dẫn sử dụng.

- **2026-09-10 (Milestone 2 - Database Foundation)**:
  - ✅ Hoàn thành thiết kế toàn bộ 23 Domain Models và 23 Enums theo đúng Class Diagram.
  - ✅ Tạo migration DDL `20260910000000_init/migration.sql` chuẩn hóa toàn bộ khóa ngoại, unique constraints và indexes.
  - ✅ Viết script `prisma/seed.ts` nạp sẵn Admin, Chủ trọ, 10 Tiện ích, 3 Gói dịch vụ, Mã ưu đãi và Tin mẫu.
  - ✅ Cấu hình cơ chế bảo vệ giao dịch tài chính (`onDelete: Restrict` / `SetNull`).
  - ✅ Cập nhật `README.md` đồng bộ hóa toàn bộ lệnh database, migration, seed và cấu trúc thư mục mới.

- **2026-09-10 (Milestone 1 - Project Foundation)**:
  - ✅ Khởi tạo nền tảng toàn bộ dự án (Project Foundation).
  - ✅ Thiết lập NestJS Backend + Prisma ORM + PostgreSQL 16 (Docker Compose).
  - ✅ Thiết lập Next.js Frontend + Redux Toolkit + RTK Query + Tailwind CSS.
  - ✅ Cấu hình Swagger UI (`/api/docs`), Helmet, CORS, Global Filter & Interceptor.
  - ✅ Cấu hình hệ thống kiểm thử tự động: Vitest (Unit test) + Playwright (E2E).
  - ✅ Thiết lập CI Pipeline tự động trên GitHub Actions.
- **2026-09-24 (Bugfix - VIP Listing Voucher/Quota Priority)**:
  - Fixed: `ListingsService.create()` previously tried the `FREE_LISTING` quota before checking an explicit `voucherCode`, so the voucher could be silently ignored when quota was available.
  - New behavior: with `voucherCode`, the server skips quota and atomically debits the wallet plus consumes the voucher; without a voucher, it tries quota first and falls back to the discounted paid path.
  - `create()` returns a server-calculated `_pricing` breakdown so the frontend does not rely on client arithmetic.
  - Added coverage for both branches, idempotent voucher consumption, quota race protection, and failed-payment rollback.
  - Backend: 86/86 tests pass. Frontend: type-check and tests pass.
- **2026-09-24 (Bugfix - Listing Voucher Submission)**:
  - Fixed Step 4 listing submission not forwarding the selected voucher ID as `voucherCode`; the UI total and backend charge could therefore diverge.
  - Frontend now sends the real voucher identifier to the server so atomic voucher consumption and pricing logic are applied.
- **2026-09-24 (Bugfix - Retry After Partial Room Creation)**:
  - Refreshed the owner property list before resolving a room during submission, preventing duplicate-room errors when a previous attempt created the room but failed later.
- **2026-09-24 (UX - Grouped Membership Vouchers)**:
  - Grouped vouchers with the same value into one card showing the total remaining uses and nearest expiry; individual voucher records remain separate for one-time redemption and auditability.
- **2026-09-24 (Migration - Per-User MembershipVoucher Page & Legacy Promotion Cleanup)**:
  - MembershipVoucher remains the canonical per-user, one-time voucher model tied to a subscription cycle.
  - The service management page now displays exact active voucher count, grouped denominations, remaining uses, nearest expiry, and total active value.
  - Removed legacy Promotion APIs, DTOs, seed data, model, enum, and Transaction relation; added migration 20260924002000_remove_legacy_promotion.
  - Validation: backend build and 87/87 tests pass; frontend type-check and 7/7 tests pass; Prisma reports no pending migrations.
- **2026-10-15 (Milestone 6 - Socket.IO Realtime Gateway, PayOS Payout, CRM Synchronization & Admin Portal)**:
  - ✅ **Hạ tầng Thời gian thực Socket.IO**:
    - Backend: Tích hợp `@nestjs/platform-socket.io` & `socket.io` (v4.8.1), đăng ký tường minh `IoAdapter` trong `main.ts`, xây dựng `RealtimeGateway` (namespace `/realtime`).
    - Frontend: Tích hợp `socket.io-client`, tạo `SocketContext.tsx` với cơ chế fallback polling + websocket upgrade.
    - Phát các sự kiện định danh: `listing:viewed` (tăng lượt xem realtime), `lead:created` (cập nhật khách ngầm), `appointment:created` (thông báo khách đặt lịch mới), `appointment:updated` (thông báo khách đổi lịch hẹn), `wallet:updated` (cập nhật số dư ví).
    - Chuẩn hóa Toast: Tự động phân loại `toast.success` đồng bộ chuẩn richColors hệ thống, loại bỏ toàn bộ emoji AI (🔔, 🎉).
  - ✅ **Hệ thống Rút tiền Ví Chủ trọ (PayOS Payout & VietQR)**:
    - Frontend: Component `WithdrawModal.tsx` chọn ngân hàng, tự động tra cứu tên chủ tài khoản ngân hàng chính xác qua VietQR NAPAS (`/api/v1/bank-account/lookup`) trước khi rút.
    - Backend: Thẩm định số dư ví, ký số HMAC SHA256 gọi sang PayOS Payout và xử lý Webhook giải ngân an toàn.
  - ✅ **Đồng bộ hóa Bảng điều khiển CRM Chủ trọ (`/quan-ly`)**:
    - Đồng bộ Dropdown trạng thái khách hàng 5 trạng thái (`NEW`, `CONTACTED`, `APPOINTMENT`, `RENTED`, `REJECTED`) nối thẳng API `PATCH /api/v1/leads/:id`.
    - Tích hợp biểu tượng vector thương hiệu Zalo (`<ZaloIcon />`) và nút Gọi nhanh.
    - Hiển thị bộ chỉ báo realtime sống `● Realtime đang bật`.
    - Lộ trình 3 bước khởi đầu nhanh cho chủ trọ mới (Nạp tiền, Đăng tin, Chốt phòng) tự ẩn khi hoàn thành.
    - Cảnh báo số dư ví thấp dưới 50.000đ.
  - ✅ **Cổng Quản trị Admin Toàn sàn (`/admin`)**:
    - Dashboard Quản trị điều hành (`/admin/page.tsx`): Thống kê doanh thu, người dùng, tin đăng, khiếu nại.
    - Quản lý tin đăng (`/admin/tin-dang/page.tsx`): Duyệt tin, cấp/hủy tích xanh xác thực, bộ lọc đa năng, bảng chống rớt dòng (`whitespace-nowrap`).
    - Quản trị thành viên (`/admin/nguoi-dung/page.tsx`): Phân quyền Chủ trọ/Khách thuê/Admin, khóa/mở tài khoản.
    - Quản trị tài chính (`/admin/tai-chinh/page.tsx`): Theo dõi dòng tiền nạp/rút toàn sàn.
    - Xử lý khiếu nại (`/admin/khieu-nai/page.tsx`): Giải quyết báo cáo vi phạm phòng trọ từ người dùng.
  - ✅ **Tối ưu hóa UI/UX Khách thuê**:
    - `ContactLandlordModal.tsx`: Gỡ bỏ rào cản tài khoản chưa xác thực số điện thoại, cho phép khách thuê tự do xem số, chat Zalo và đặt lịch xem phòng.
    - Chuẩn hóa format bảng: Bỏ chữ "Chưa xác thực" rườm rà, thay bằng gạch ngang `-` thanh lịch.
  - ✅ **Kiểm thử & Đảm bảo chất lượng**:
    - Backend Vitest: 91/91 tests pass 100%.
    - Type check: Frontend & Backend biên dịch sạch 0 lỗi (`npx tsc --noEmit`).

- **2026-10-15 (Geospatial Feature Expansion & MapLibre Refinements - Hệ sinh thái Bản đồ số Toàn diện)**:
  - ✅ **Khắc phục lỗi ghim định vị bị bắn/lệch tọa độ khi hover (MapLibre Marker Anchor Jump Fix)**:
    - **Nguyên nhân**: MapLibre GL JS quản lý tọa độ màn hình của Marker bằng thuộc tính nội dòng `transform: translate(-50%, -100%) translate(Xpx, Ypx)` trên phần tử root `el`. Khi gán lớp Tailwind `hover:scale-110` và `transition-transform` trực tiếp lên root `el`, CSS transform của Tailwind ghi đè hoặc xung đột với `translate()` của MapLibre và điểm xoay (`transform-origin: 50% 50%`), khiến chân ghim bị giật nảy/bắn lệch khỏi tọa độ thực tế.
    - **Giải pháp**: Loại bỏ hoàn toàn `hover:scale-110` và `transition-transform` trên phần tử root container của Marker. Chuyển hiệu ứng hover tinh tế sang SVG con (`hover:brightness-110 hover:drop-shadow-[0_4px_6px_rgba(0,0,0,0.35)]`), giữ chân ghim cố định 100% tại tọa độ địa lý chuẩn Google Maps / Apple Maps.
  - ✅ **Dịch vụ Định vị Người dùng Thông minh (`useUserLocation.ts`)**:
    - Tích hợp chuẩn **HTML5 W3C Geolocation API** với cơ chế tiền kiểm tra quyền im lặng (`navigator.permissions.query({ name: 'geolocation' })`), ngăn chặn hoàn toàn việc hiện popup xin quyền gây phiền nhiễu khi vừa vào web.
    - Bộ nhớ đệm tọa độ cục bộ (`localStorage`, TTL 5 phút) giảm tải truy xuất phần cứng GPS và tiết kiệm pin thiết bị.
    - Nút "Vị trí của tôi" trên Toolbar bản đồ đồng bộ trạng thái camera: chỉ sáng chữ xanh dương (`text-blue-600 font-bold`) khi tâm camera thực sự đang nhìn vào tọa độ người dùng.
  - ✅ **So sánh Cự ly Không gian & Lớp phủ Tuyến đường 2 Tầng (Spatial Route Comparison)**:
    - Khi chọn một tin đăng bất kỳ, hệ thống tự động vẽ đường nối cự ly giữa người dùng và phòng trọ bằng kỹ thuật 2 lớp WebGL GeoJSON LineString (Lớp lót trắng bảo vệ tương phản 6.5px + Lõi nét đứt xanh hoàng gia 3.5px).
    - Thẻ Popup tin đăng hiển thị cự ly Haversine tức thì (`Cách bạn: X.X km`).
    - Bổ sung tùy chọn sắp xếp danh sách *"📍 Gần tôi nhất"* (`NEAR_ME`).
    - Thanh điều khiển nổi ở cạnh trên bản đồ khi zoom xa cho phép tắt so sánh hoặc bay camera mượt mà về phòng trọ.
  - ✅ **Tối ưu Trải nghiệm So sánh Cự ly Không gian & Tương tác Ghim Định vị (UX/UI Spatial Comparison Polish)**:
    - **Nhãn khoảng cách trực tiếp trên đường nét đứt**: Khi người dùng zoom ra xa khỏi khu vực phòng trọ (`zoom < 8.5`), một nhãn thông tin cự ly nổi dạng viên thuốc (`bg-white/95`, viền xanh, icon Route, đổ bóng 3D) tự động xuất hiện ngay tại trung điểm của đường nối cự ly giữa người dùng và phòng trọ (ví dụ `2.4 km`), giúp người dùng nắm bắt ngay cự ly mà không cần nhìn vào popup.
    - **Khắc phục lỗi tự động Zoom Out ngoài ý muốn**: Loại bỏ triệt để hành vi tự động gọi `fitBounds` bao quát cả hai điểm khi người dùng chỉ bấm vào xem một tin đăng ở xa. Thay vào đó, bản đồ tự động bay mượt đến vị trí phòng trọ với `zoom: 15`, giữ nguyên đường so sánh không gian ở chế độ ngầm và hiển thị thẻ popup trực quan.
    - **Đồng bộ hóa tương tác giữa Ghim Xanh (Người dùng) và Ghim Đỏ (Phòng trọ)**: Khi nhấp vào ghim đỏ (phòng trọ), camera bản đồ lập tức phóng to đến vị trí phòng trọ (`zoom: 15`), hoàn toàn đồng bộ với thao tác nhấp vào ghim xanh (người dùng).
  - ✅ **Mã hóa Địa lý Thời gian thực & Lưu trữ GPS Chính xác (Nominatim Geocoding & Property Schema)**:
    - Bước 1 Đăng tin ([`Step1LocationCategory.tsx`](file:///f:/Tro_Mate_Project/frontend/src/app/dang-tin/components/Step1LocationCategory.tsx)): Tích hợp tìm kiếm địa chỉ tự động hoàn thành thời gian thực qua OpenStreetMap Nominatim API với giải thuật Debounce 400ms.
    - Nút "Vị trí của tôi" cho phép chủ nhà trọ ghim tọa độ vệ tinh GPS thực tế của thiết bị ngay tại phòng trọ.
    - Mở rộng `CreateListingDto` / `UpdateListingDto` và cập nhật trực tiếp `latitude`, `longitude` vào bảng `Property` trong PostgreSQL (NestJS Backend), phân định rõ giữa tọa độ GPS chính xác (`rawCoordinates`) và tọa độ ước tính theo tâm quận/huyện.
  - ✅ **Thành phần Bản đồ Thu nhỏ Nhúng trên Trang Chi tiết (`ListingMiniMap.tsx`, `MapPreviewSection.tsx`)**:
    - Nhúng bản đồ tương tác thu nhỏ MapLibre GL 240px ngay trên trang `/phong-tro/[slug]` hiển thị ghim đỏ phòng trọ, chấm xanh định vị người dùng và thẻ tóm tắt cự ly "đường chim bay".
    - Nút điều hướng *"Tìm trên Bản đồ lớn"* dẫn sang `/ban-do` kèm tham số tọa độ và ID tin đăng, tự động kích hoạt tính năng so sánh cự ly.

- **2026-10-25 (Milestone 7 - Kiến trúc Module Trí Tuệ Nhân Tạo AI Copilot & Smart Listing Generator)**:
  - ✅ **Đặc tả & Tài liệu Kỹ thuật**:
    - Biên soạn toàn diện file đặc tả kỹ thuật kiến trúc AI: [`docs/kien-truc-module-ai-tro-mate.md`](docs/kien-truc-module-ai-tro-mate.md).
    - Phản biện và hóa giải 6 "cái bẫy" kỹ thuật: L1/L2 Search Cascade, Business-Aware VIP Ranking, Elastic Relaxation, Compact Pointer Memory, AbortSignal Listener và Lean Projection.
  - ✅ **Hạ tầng Backend Module AI (NestJS 11)**:
    - Cài đặt SDK `@google/generative-ai` với model `gemini-2.0-flash`.
    - Triển khai **Adapter Pattern** (`ILlmProvider`) với `GeminiProvider` và `MockLlmProvider` hỗ trợ phát triển offline 100% không tốn token.
    - Xây dựng `CircuitBreakerService`: Tự động ngắt mạch (Open Circuit) sau 3 lỗi liên tiếp để bảo vệ server khỏi sập đổ dây chuyền.
    - Xây dựng `AiListingGeneratorService`: Tự động viết tiêu đề giật tít chuẩn SEO và bài viết mô tả chi tiết theo 3 phong cách (Lịch sự & Chuyên nghiệp, Trẻ trung & Sinh viên, Ngắn gọn & Thực dụng) với bộ Fallback dự phòng 100%.
    - Xây dựng `AiCopilotService`: RAG tìm phòng thực tế từ cơ sở dữ liệu PostgreSQL qua Prisma (Lean Projection 3-5ms), kết hợp hệ số tăng điểm ưu tiên cho tin VIP Diamond/Gold, tư vấn pháp lý cọc/hợp đồng và sinh quick-replies thông minh.
    - Cung cấp các REST endpoints tại `AiController` (`/api/v1/ai/status`, `/api/v1/ai/generate-listing-content`, `/api/v1/ai/copilot/chat`) tích hợp `AbortSignal` ngắt ngay request khi client tắt tab.
  - ✅ **Đồng bộ Giao diện Phía Frontend (Next.js 14)**:
    - Tạo `aiApi.ts` tích hợp RTK Query endpoints với Redux store.
    - Nâng cấp Modal [`AITitleDescModal.tsx`](frontend/src/components/ai/AITitleDescModal.tsx) ở trang Đăng tin (`/dang-tin`), thay thế toàn bộ mock tĩnh bằng API backend thật với nút tạo lại phiên bản khác và áp dụng 1-click.
    - Nâng cấp trang [`tro-mate-ai/page.tsx`](frontend/src/app/tro-mate-ai/page.tsx), kết nối API Copilot Chat đa vòng, hiển thị trực tiếp danh sách **Listing Cards thực tế từ Database** kèm ảnh Cloudinary, huy hiệu Crown VIP, giá tiền màu đỏ chuẩn sàn BĐS và link xem chi tiết `/phong-tro/[id]`.
  - ✅ **Kiểm thử Toàn vẹn (Quality Assurance)**:
    - Backend: `nest build` hoàn thành sạch sẽ 0 lỗi.
    - Frontend: `npx tsc --noEmit` hoàn thành sạch sẽ 0 lỗi.
    - Kiểm thử cURL & Node fetch: Trả về kết quả HTTP 200 OK với phòng trọ thực tế từ PostgreSQL.

- **2026-10-26 (Milestone 8 - Tối ưu Toàn diện Module AI: Clean Architecture, NLP Slang Parser, Geospatial Bounding Box & Fast Legal Cache)**:
  - ✅ **Tách Biệt Trách Nhiệm & Kiến Trúc Sạch (Single Responsibility Principle)**:
    - Tạo [`vietnam-geo.constants.ts`](backend/src/ai/constants/vietnam-geo.constants.ts): Lưu trữ từ điển chuẩn hóa 60+ quận huyện (hỗ trợ không dấu, viết tắt `q.gv`, `q.bt`) và danh bạ các trường đại học kèm tọa độ GPS chính xác.
    - Xây dựng [`SemanticQueryParser`](backend/src/ai/parsers/semantic-query.parser.ts): Chuyên trách phân tích Intent, bóc tách thực thể địa lý, tiện ích và chuẩn hóa tiếng lóng sinh viên (`2 củ rưỡi` -> 2.500.000đ, `3 củ` -> 3.000.000đ, `2 chai`, `5 lốp`, `2tr5`, `3k5`).
    - Tái cấu trúc [`AiCopilotService`](backend/src/ai/services/ai-copilot.service.ts) gọn gàng, trong sáng theo chuẩn Clean Architecture.
  - ✅ **Thuật Toán Tìm Kiếm Bán Kính Không Gian (Geospatial Bounding Box Engine)**:
    - Tận dụng chỉ mục `Property @@index([latitude, longitude])` trong PostgreSQL để quét các phòng trọ thực tế trong bán kính $[Lat \pm \Delta Lat, Lng \pm \Delta Lng]$ quanh trường ĐH (mặc định 2.5km).
    - Hóa giải triệt để điểm mù ranh giới quận (ví dụ: các phòng trọ ở Quận 11 chỉ cách cổng trường Bách Khoa Quận 10 tầm 200m).
  - ✅ **Bộ Nhớ Đệm Tư Vấn Pháp Lý Siêu Tốc (Fast Legal FAQ Cache < 5ms)**:
    - Tích hợp `legalFaqCache` in-memory cho các câu hỏi phổ biến về tiền cọc, mẫu hợp đồng và quy định giá điện nước nhà nước.
    - Thời gian phản hồi giảm xuống **4ms**, tiết kiệm 100% token LLM và bảo vệ hạn ngạch API.
  - ✅ **Kho Tri Thức Toàn Diện Hệ Thống (Two-Tier Platform Knowledge Engine & Geolocation UX)**:
    - Giải quyết dứt điểm vấn đề rò rỉ danh sách phòng trọ tỉnh xa (Lai Châu, Yên Bái) khi người dùng hỏi các câu hỏi vị trí tương đối (`"gần chỗ tôi"`, `"khoảng bao nhiêu km"`). Bổ sung `QueryIntent.GEOLOCATION_QUERY`, giải thích thuật toán Haversine và điều hướng sang trang Bản đồ số MapLibre GL [`/ban-do`](/ban-do).
    - Mở rộng `QueryIntent.SYSTEM_GUIDE` bao quát 16 phân hệ nghiệp vụ: Cổng nạp VietQR PayOS 24/7, Gói đẩy tin VIP (Kim Cương, Vàng, Bạc), Đặt lịch & Hủy lịch xem phòng, Quy trình đăng tin 3 bước & Trợ lý AI viết bài, Lập hóa đơn tự động & Nhắc nợ Zalo ZNS, Bản đồ số MapLibre GL, Báo cáo vi phạm & Tích xanh chủ trọ, Đổi mật khẩu & OTP, Hệ thống 3 vai trò (Tenant, Landlord, Admin), Lưu phòng yêu thích & Đánh giá review sau khi thuê, và Tổng quan công nghệ hệ thống.
  - ✅ **Cơ Chế Bảo Mật & Chặn Rò Rỉ Dữ Liệu Tối Mật (Deterministic Security Guardrail)**:
    - Nhận diện và chặn đứng tuyệt đối mọi hành vi dò mật khẩu database, connection strings (`postgres://`), biến môi trường `.env`, JWT Secrets, Private API Keys, mật khẩu người dùng hoặc các kỹ thuật Jailbreak/Prompt Injection. Trả về thông báo bảo mật chuẩn mực ISO/IEC 27001 và OWASP.
  - ✅ **Định Dạng Tin Nhắn Tương Tác & Liên Kết Markdown (Zero-Dependency React Link Parser)**:
    - Xây dựng giải thuật `renderMessageContent` thuần React trên cả [`AIChatPopup.tsx`](frontend/src/components/ai/AIChatPopup.tsx) và trang [`tro-mate-ai/page.tsx`](frontend/src/app/tro-mate-ai/page.tsx), tự động bóc tách các liên kết markdown `[Bản đồ số](/ban-do)` thành thẻ `<Link>` tương tác, cho phép người dùng click chuyển trang ngay từ khung chat mà không cần cài thêm thư viện markdown nặng nề.
  - ✅ **Điều Chỉnh Rate Limiting Throttler (`@Throttle 60 RPM`)**:
    - Nâng ngưỡng rate limit trên [`AiController`](backend/src/ai/ai.controller.ts) từ 15 lên **60 requests / 60 giây**, đảm bảo người dùng đàm thoại đa lượt liên tục mà không bị nghẽn mã lỗi HTTP 429.
  - ✅ **Bộ Kiểm Thử Tự Động Hóa Toàn Diện 23/23 Test Cases (`npm run test:ai`)**:
    - Đạt 100% tỷ lệ vượt qua (23/23 test cases passed), bao phủ: Smoke, Functional, Slang NLP (`2 củ rưỡi`), GIS Bounding Box (Bách Khoa TP.HCM), Xử lý câu phủ định (`không có gác`), Ranh giới địa danh (`Quận 10` không bị nhầm `Quận 1`), Kế thừa ngữ cảnh hội thoại đa lượt (Multi-turn Memory), Tiện ích sinh viên (`khép kín`, `wc riêng`), Geolocation & Distance Guidance (0 phòng remote rò rỉ), Platform FAQ (PayOS/VIP), Confidential Secrets Protection Guardrail, Account & Password OTP, Landlord Tenancy & Utility Billing, Saved Favorites & Rating, Platform Overview và SLA Latency Benchmark (1928ms, đạt chuẩn < 3000ms).

- **2026-10-27 (Milestone 9 - Rà soát Toàn diện & Nâng cấp Module AI Chuẩn Senior Architect: Multi-Province Regional Isolation, Unicode Word Boundary Price Normalization & 29/29 Certified Automation Test Cases)**:
  - ✅ **Khử Điểm Yếu Regex Ký Tự Tiếng Việt (`Unicode Lookahead Boundary`)**:
    - Khắc phục bẫy `\b` trong JavaScript RegExp đối với các từ có dấu tiếng Việt (`củ`, `rưỡi`). Áp dụng `(?=[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)` giúp nhận diện tuyệt đối chính xác: `2 củ đến 3 củ rưỡi`, `1 củ 8`, `2 chai 5`, `dưới 5 lốp`.
    - Hỗ trợ định dạng VND chuẩn có chấm/phẩy (`3.000.000 đ`, `3,500,000`), số nguyên lớn (`3000000`) và đơn vị hàng nghìn (`3500k`, `800k`).
    - Hỗ trợ khoảng giá hai đầu có đơn vị (`2tr - 3tr5`, `2 củ đến 3.5 triệu`).
  - ✅ **Bảo Vệ Chuỗi Rỗng & Khoảng Trắng (Zero-Cost Whitespace Fallback)**:
    - Khi người dùng gửi chuỗi rỗng hoặc chỉ có khoảng trắng (`""`, `"   "`), `SemanticQueryParser` nhận diện ngay `QueryIntent.PURE_GREETING`, trả về lời chào thân thiện mà **không tốn bất kỳ truy vấn CSDL nào**, tiết kiệm 100% tài nguyên CPU và database I/O.
  - ✅ **Mở Rộng Viết Tắt Đại Học & Cơ Sở Đào Tạo (BK / FTU)**:
    - Bổ sung acronyms sinh viên thực tế: `BK`, `dhbk` (ĐH Bách Khoa TP.HCM), `FTU` (ĐH Ngoại Thương Cơ sở 2 - Bình Thạnh).
  - ✅ **Bao Phủ 100% 63 Tỉnh/Thành Phố & Tìm Kiếm Địa Danh Động (Tier 3.5 Dynamic Landmark Search)**:
    - Mở rộng `VIETNAM_PROVINCES` bao quát trọn vẹn **tất cả 63 tỉnh/thành phố và đô thị tại Việt Nam** (Bắc Ninh, Quảng Ninh, Hải Dương, Lâm Đồng, Khánh Hòa, Nghệ An, Cần Thơ, v.v.) kèm tên đô thị, KCN trực thuộc (Từ Sơn, Quế Võ, Yên Phong, Hạ Long, Nha Trang, Đà Lạt, Vinh, Biên Hòa, v.v.).
    - Bổ sung **Tier 3.5 (Dynamic Landmark & Address Matching)**: Tự động quét CSDL theo từ khóa địa danh, KCN, đường phố (`property.name`, `address`, `ward`, `district`, `province`) khi câu truy vấn không khớp từ điển tĩnh.
  - ✅ **Cách Ly Dữ Liệu Tỉnh Thành Đa Vùng (Multi-Province Regional Isolation)**:
    - Khi người dùng tìm phòng tại một tỉnh/thành cụ thể (như Bắc Ninh, Hà Nội, Đà Nẵng), hệ thống chỉ truy vấn phòng tại tỉnh/thành đó. Tuyệt đối không để rò rỉ phòng trọ TP.HCM sang các tỉnh khác. Phản hồi thông báo trung thực nếu tỉnh thành chưa có dữ liệu.
  - ✅ **Triệt Tiêu Hoàn Toàn Rò Rỉ Tài Nguyên Timer (Node.js Event Loop Leak Prevention)**:
    - Lưu giữ `timerId` và gọi `clearTimeout(timerId!)` bên trong `finally` của `gemini.provider.ts`, đảm bảo 0 rò rỉ timer/memory trên Event Loop.
  - ✅ **Đồng Bộ Giao Diện & Bộ Sinh Tin Đăng 3 Phong Cách**:
    - Đồng bộ `AITitleDescModal.tsx` với 3 phong cách (Lịch sự, Trẻ trung, Ngắn gọn) và hàm định dạng tiền tệ `formatPrice`.
  - ✅ **Bộ Kiểm Thử Tự Động Hóa 29/29 Test Cases Đạt 100% Tuyệt Đối (`npm run test:ai`)**:
    - Mở rộng thêm 6 test case mới (TC-24 đến TC-29): Acronym trường ĐH, Định dạng VND chuẩn, Khoảng giá lóng hai đầu, Chuỗi rỗng an toàn, Tiếng lóng số thập phân, và Đo lường độ trễ SLA (đạt trung bình **867ms**, vượt chuẩn SLA < 3000ms).

- **2026-10-27 (Milestone 10 - Nâng cấp Trải nghiệm Tìm trọ Thông minh: Token-by-Token Fuzzy Matching, Triệt tiêu Thẻ Phòng Lạc quẻ & Tối ưu Ý định Gợi ý Tổng quát)**:
  - ✅ **Thuật toán Token-by-Token Fuzzy Matching & Khiên chắn Từ dừng (Stop-Words Defense)**:
    - Giải quyết triệt để lỗi logic: Cụm từ *"tôi phòng"* (trong câu *"đề xuất cho tôi phòng tốt nhất đi"*) trước đây bị thuật toán Levenshtein tính khoảng cách = 2 so với *"hải phòng"* (t-h, ô-ả) dẫn đến AI gán sai vị trí người dùng sang Hải Phòng. Tương tự, *"nam sinh"* bị nhận diện nhầm thành *"Nam Định"*.
    - Thiết lập tập từ dừng `PROVINCE_STOP_WORDS` cấm tham gia so khớp mờ. Thực hiện so khớp từng từ (token-by-token) với phụ âm đầu tương đồng hoặc cặp âm dễ nhầm lẫn (L/N, C/K), khoảng cách mỗi từ $\le 1$.
    - Giữ trọn vẹn khả năng chịu lỗi gõ phím của người dùng (`"bắc nin"`, `"bac linh"` $\rightarrow$ Bắc Ninh; `"ha loi"` $\rightarrow$ Hà Nội), đồng thời triệt tiêu 100% tình trạng nhận diện sai câu nói thông thường.
  - ✅ **Khắc phục Triệt để Lỗi Empty WHERE Clause (Tier 1)**:
    - Trước đây, khi bộ lọc địa lý trả về `undefined`, Tier 1 chạy `findMany` với `{ status: 'PUBLISHED' }` không có điều kiện lọc, dẫn đến tự động lấy các phòng đầu bảng trong CSDL (như Lai Châu, Yên Bái). Hệ thống mới bổ sung kiểm tra nghiêm ngặt: Tier 1 chỉ kích hoạt khi có ít nhất một tiêu chí rõ ràng.
  - ✅ **Bảo vệ Ý định Địa lý (Location Intent Guard) & Triệt tiêu Thẻ Lạc quẻ**:
    - Khi người dùng tìm kiếm theo địa phương (`ở...`, `tại...`, `gần...`) nhưng CSDL chưa có dữ liệu tại khu vực đó (ví dụ: Côn Đảo, Điện Biên), hệ thống trả về mảng rỗng `suggestedListings: []`. Tuyệt đối không để Tier 4 trả về phòng ngẫu nhiên ở tỉnh khác.
  - ✅ **Hỗ trợ Đề xuất Tổng quát ("Phòng Tốt Nhất / VIP Toàn Sàn")**:
    - Khi người dùng hỏi gợi ý chung không kèm địa phương (*"đề xuất cho tôi phòng tốt nhất đi, ko quan trọng giá"*), hệ thống tự động trả về các phòng VIP Diamond / VIP Gold chất lượng cao nhất trên hệ thống, kèm lời gợi ý thân thiện mời người dùng chia sẻ thêm khu vực mong muốn.

- **2026-10-27 (Listing Ranking & Boost Engine Refinement - Tối ưu hóa Thuật toán Xếp hạng VIP, Cơ chế Đẩy tin Spotlight & Quản lý Tin đăng Dashboard)**:
  - ⚡ **Khắc phục lỗi PostgreSQL NULLS FIRST trong sắp xếp Đẩy tin (`listings.service.ts`)**:
    - **Nguyên nhân**: Trong PostgreSQL, câu truy vấn `ORDER BY lastRepostedAt DESC` mặc định coi giá trị `NULL` lớn hơn mọi mốc thời gian thực tế (`NULLS FIRST`). Do đó, các bài đăng chưa từng đẩy tin (`lastRepostedAt = NULL`) vô tình bị xếp đè lên trên bài đăng vừa mới đẩy tin có mốc thời gian thực tế.
    - **Giải pháp**: Cấu hình bổ sung `{ lastRepostedAt: { sort: 'desc', nulls: 'last' } }` trên toàn bộ các câu lệnh sắp xếp ở Backend, đảm bảo bài đăng vừa được đẩy tin luôn chiếm lĩnh vị trí số 1 trong nhóm cùng hạng.
  - 📊 **Tích hợp Modal Tra cứu Thứ hạng Thực tế (`TierRankingModal.tsx`)**:
    - Bổ sung nút *"Top 10 cùng hạng"* trên mỗi thẻ bài đăng tại Dashboard quản lý.
    - Cho phép chủ trọ tra cứu trực quan thứ tự hiển thị thực tế của bài đăng so với các đối thủ trong cùng phân khúc (Kim Cương, Vàng, Bạc, Thường), kèm huy hiệu "Tin của bạn" và "Đang đẩy tin".
  - 🗂️ **Tối ưu hóa Bố cục & Bộ lọc Quản lý Tin đăng (`ListingManager.tsx`)**:
    - **Sắp xếp Thông minh Mặc định (`VIP_FIRST`)**: Tự động phân cấp danh sách theo thứ tự ưu tiên: VIP Kim Cương ➔ VIP Vàng ➔ VIP Bạc ➔ Tin Thường; trong cùng hạng, tin đang có Spotlight hoặc vừa đẩy tin gần nhất sẽ nổi lên đầu.
    - **Thanh lọc nhanh theo Gói VIP (VIP Filter Chips)**: Bổ sung hàng chip lọc trực quan kèm số lượng bài đăng: *Tất cả*, *VIP Kim Cương (màu đỏ `#e03c31` chuẩn thương hiệu)*, *VIP Vàng (icon Crown)*, *VIP Bạc (icon ShieldCheck)*, *Tin Thường*, và *Đang Đẩy*.
    - **Mở rộng tùy chọn Sắp xếp**: Hỗ trợ 6 chế độ sắp xếp trong Dropdown: Ưu tiên VIP & Đang đẩy, Đang đẩy tin lên đầu, Mới nhất, Lượt xem nhiều nhất, Giá tăng dần, Giá giảm dần.
  - 🔄 **Đồng bộ hóa API Backend (`/api/v1/listings/mine`)**:
    - Nâng cấp hàm `findMine` trong `listings.service.ts` hỗ trợ lọc theo `status`, `vipTier`, và đồng bộ thứ tự ưu tiên `priorityLevel` ➔ `lastRepostedAt` ➔ `publishedAt` ➔ `createdAt`.
  - 🌱 **Script Khởi tạo Dữ liệu Kiểm thử Trạng thái Sạch (`seed-demo-ranking.ts`)**:
    - Cung cấp script tái hiện toàn diện 14 ca kiểm thử đa phân hạng và kịch bản đẩy tin, hỗ trợ reset hệ thống về trạng thái sạch phục vụ kiểm thử bất kỳ lúc nào.

- **2026-10-28 (Anti-Spam View Tracking Engine, Pure Click-Through Verification & Boost Service Policy Modernization)**:
  - 👁️ **Tái cấu trúc Logic Đếm Lượt Xem Chống Spam Toàn diện (Anti-Spam Pure Click-Through & Session Guard)**:
    - **Vấn đề trước đây**: Endpoint `GET /api/v1/listings/:id` (`findOne`) tự động chạy lệnh tăng `viewCount: { increment: 1 }`. Điều này khiến số lượt xem bị tăng ảo liên tục (lên đến hàng ngàn lượt xem) khi người dùng F5 (reload), bấm Back/Forward, browser prefetch, hoặc chủ nhà trọ vào xem tin của chính mình.
    - **Tách biệt Side-effect ở Backend**:
      - Gỡ bỏ hoàn toàn việc tự động tăng view trong `ListingsService.findOne()`.
      - Xây dựng endpoint chuyên trách `POST /api/v1/listings/:id/view` (`incrementView`) chỉ ghi nhận khi có yêu cầu hợp lệ và phát sự kiện realtime `notifyListingView`.
    - **Cơ chế Xác thực Vé Click 1 lần & Bảo vệ Phiên ở Frontend (`viewTracking.ts`)**:
      - `markListingClicked(listingId)`: Cấp vé click trong `sessionStorage` khi người dùng bấm vào thẻ tin từ các vị trí bên ngoài (Danh sách tin, Trang chủ, Bản đồ `MapView`, Gợi ý trợ lý AI `AIChatPopup`, `tro-mate-ai`).
      - `consumeListingClickTicket(listingId)`:
        - Tiêu thụ và huỷ vé click ngay khi trang chi tiết được mở.
        - Chặn tuyệt đối hành vi Reload (F5) và Back/Forward của trình duyệt thông qua W3C Performance Navigation Timing (`navigation.type === 'reload' | 'back_forward'`).
        - Ngăn chặn lặp lại lượt xem trong cùng một phiên duyệt web (`tro_mate_viewed_session_{id}`).
        - **Hỗ trợ lượt truy cập giá trị từ liên kết chia sẻ ngoài (External Link Sharing)**: Khi người dùng chia sẻ link tin sang Zalo, Facebook..., người nhận mở lên lần đầu tiên vẫn được tính 1 lượt xem hợp lệ, nhưng không thể spam F5 hay back/forward.
        - **Bộ lọc Chính chủ (`!isOwner`)**: Tuyệt đối không tính lượt xem khi chủ bài đăng tự xem tin của mình.
  - 🚀 **Chuẩn hóa Chính sách Quyền lợi Gói VIP, Đẩy tin & Bảng giá Dịch vụ**:
    - **Quyền lợi Gói VIP Kim Cương**: Tặng 5 lượt đẩy tin cố định trong suốt chu kỳ gói (thay vì cấp 5 lượt mỗi ngày).
    - **Giá Đẩy tin Mua lẻ / Hết Voucher**: Cập nhật giá đẩy tin tiêu chuẩn là **100.000đ / lượt** (thay vì 5.000đ).
    - **Đồng bộ Giao diện Modal Đẩy tin (`PushListingModal.tsx`)**:
      - Loại bỏ toàn bộ các biểu tượng tia chớp AI dư thừa, đưa bảng màu về màu đỏ chủ đạo chuẩn thương hiệu Trọ Mate (`#e03c31`).
      - Tự động gắn nhãn cảnh báo *"Voucher không áp dụng"* cho các mã giảm giá không phù hợp với dịch vụ đẩy tin.
    - **Bóc tách Đặc quyền Hội viên & Voucher Giảm giá (`/quan-ly/goi-dich-vu`)**:
      - Tách riêng quyền lợi *"Chiết khấu -40% gói VIP"* thành Banner **Đặc quyền Hội viên** chuyên biệt, không tính gộp vào số lượng voucher sử dụng một lần.
      - Chuẩn hóa nhãn nhập liệu thành *"Chọn voucher giảm giá"* tại form Đăng tin ([`Step4PackagePayment.tsx`](file:///d:/DOAN/tro-mate-project/frontend/src/app/dang-tin/components/Step4PackagePayment.tsx)) và Modal gia hạn tin ([`RelistModal.tsx`](file:///d:/DOAN/tro-mate-project/frontend/src/components/dashboard/RelistModal.tsx)).
  - 🎯 **Điều chỉnh Bố cục Hiển thị Đẩy tin Trang chủ (`BestChoiceSection.tsx`)**:
    - Bảo toàn tab *"Lựa chọn tốt nhất dành cho bạn"* theo nguyên mẫu ban đầu để đội ngũ phát triển chuyên trách tiếp tục hoàn thiện.
    - Áp dụng logic ưu tiên hiển thị bài đẩy tin theo phân cấp từ cao xuống thấp (VIP Kim Cương ➔ VIP Vàng ➔ VIP Bạc ➔ Tin Thường) tại tab *"Phòng trọ phù hợp dành cho bạn"*.

- **2026-10-29 (Listing View Synchronization, Same-Tier VIP Renewal & Feed Stability Optimization)**:
  - 👁️ **Đồng bộ hóa Lượt xem Thực tế (View Count Sync & Anti-Spam Integration)**:
    - Loại bỏ hoàn toàn công thức tạo view ảo `(favorites * 12 + ...)` trong [`listingApi.ts`](frontend/src/store/api/listingApi.ts) và logic random views khi đẩy tin trong [`ListingContext.tsx`](frontend/src/context/ListingContext.tsx).
    - Lượt xem `views` trên toàn bộ hệ thống (Quản lý tin đăng, Dashboard phân tích) phản ánh chính xác 100% cột `viewCount` thực tế từ cơ sở dữ liệu PostgreSQL.
  - 🔄 **Gia hạn Gói cùng cấp trong Chỉnh sửa Tin (`Step4PackagePayment.tsx`, `usePostListingForm.ts`, `UpgradeVipModal.tsx`, `listings.service.ts`)**:
    - Bổ sung bộ chọn tùy chọn giữa "Giữ nguyên hạn tin hiện tại (0đ)" và "Gia hạn thêm gói này (Cộng dồn ngày)" trong [`Step4PackagePayment.tsx`](frontend/src/app/dang-tin/components/Step4PackagePayment.tsx).
    - Giữ nguyên toàn bộ giao diện chọn thời hạn hiển thị (5, 7, 10, 15, 30 ngày), modal chọn voucher giảm giá / vé VIP hội viên, tóm tắt chi phí và số dư ví khi gia hạn cùng cấp.
    - Nâng cấp API `upgradeListing` ở Backend ([`listings.service.ts`](backend/src/listings/listings.service.ts)) hỗ trợ gia hạn cùng hạng (`targetPriority >= currentPriority`) và tính toán cộng dồn thời gian hết hạn (`packageExpiredAt`, `expiredAt`).
    - Nâng cấp [`UpgradeVipModal.tsx`](frontend/src/components/dashboard/UpgradeVipModal.tsx) cho phép chọn gói cùng cấp để gia hạn ngày hiển thị bằng voucher hoặc ví, cập nhật tiêu đề thành *"Nâng cấp & Gia hạn gói hiển thị VIP"*.
  - ⚡ **Ổn định Bảng tin & Gỡ bỏ Broadcast Socket.IO Đẩy tin Toàn sàn (`SocketContext.tsx`, `realtime.gateway.ts`)**:
    - Gỡ bỏ listener `listings:boost_leaderboard_updated` trong [`SocketContext.tsx`](frontend/src/context/SocketContext.tsx) và vô hiệu hóa broadcast socket toàn hệ thống khi đẩy tin trong [`realtime.gateway.ts`](backend/src/realtime/realtime.gateway.ts).
    - Giữ bảng tin công cộng (Trang chủ, Bản đồ số) ổn định mượt mà, không bị giật lag hay nhảy vị trí bài đăng liên tục khi có nhiều người đẩy tin cùng lúc.
    - Chủ trọ đẩy tin vẫn nhận được cập nhật tức thì cục bộ trên giao diện của mình thông qua cơ chế refetch trực tiếp sau thao tác.
  - 🛡️ **Hệ thống Hồ sơ Thẩm định & Cấp Tích xanh Xác thực Chính chủ Toàn diện (Full-Stack Listing Verification Workflow)**:
    - **Cơ sở dữ liệu & Mô hình (`schema.prisma`)**:
      - Bổ sung enum `VerificationStatus` (`NONE`, `PENDING`, `VERIFIED`, `REJECTED`) và các trường trên `Listing`: `verificationStatus`, `verificationNote`, `verificationSubmittedAt`, `verificationRejectionReason` kèm chỉ mục `@@index([verificationStatus])`.
    - **Backend API & Nghiệp vụ (`listings.controller.ts`, `listings.service.ts`, `admin-users.service.ts`)**:
      - `POST /api/v1/listings/:id/request-verification`: Chủ trọ nộp hồ sơ gửi kèm ghi chú, link Google Drive hoặc Zalo; chuyển trạng thái sang `PENDING`.
      - `PATCH /api/v1/listings/:id`: Cập nhật logic thẩm định cho Admin: khi cấp tích xanh chuyển `verificationStatus = 'VERIFIED'`, `isVerified = true`; khi từ chối chuyển `verificationStatus = 'REJECTED'` kèm lý do từ chối `verificationRejectionReason`.
      - `GET /api/v1/listings/admin/all`: Bổ sung tham số lọc `verificationStatus`.
      - `GET /api/v1/users/admin/stats`: Bổ sung chỉ số `pendingVerificationsCount` đếm số hồ sơ đang chờ thẩm định.
    - **Giao diện Chủ trọ (`ListingManager.tsx`, `VerifyListingModal.tsx`, `listingApi.ts`)**:
      - Kết nối mutation `useRequestListingVerificationMutation` vào modal `VerifyListingModal.tsx`.
      - Quản lý tin đăng tự động chuyển đổi nút linh hoạt theo trạng thái:
        - `PENDING`: Huy hiệu *"⏳ Hồ sơ đang chờ duyệt (Đang xử lý)"*, bấm vào để xem lại ghi chú hoặc bổ sung thông tin.
        - `REJECTED`: Nút *"Gửi lại hồ sơ (Bị từ chối)"* hiển thị tooltip lý do từ chối từ ban quản trị.
        - `NONE`: Nút *"Gửi hồ sơ xác minh (Tăng uy tín)"*.
        - `VERIFIED`: Tự động ẩn nút và gắn huy hiệu xanh *"ĐÃ XÁC THỰC"*.
    - **Giao diện Quản trị Admin (`/admin/tin-dang`, `adminApi.ts`)**:
      - Banner cảnh báo nổi bật khi có hồ sơ mới cần duyệt: *"Hệ thống hiện có N hồ sơ xin cấp tích xanh chính chủ đang chờ bạn thẩm định"*.
      - Bộ lọc mở rộng: Thêm lựa chọn *"⏳ Hồ sơ chờ thẩm định (N)"* và *"Bị từ chối xác thực"*.
      - Cột "Xác thực": Hiển thị nút *"Chờ duyệt"* màu hổ phách, nhấp vào mở ngay Modal Thẩm định Hồ sơ chi tiết.
      - **Modal Thẩm định Hồ sơ chuyên biệt**: Xem thông tin chủ trọ, ngày nộp, link Google Drive/Zalo (tự động nhận diện URL thành liên kết ngoài bấm 1 chạm) cùng 2 hành động: **[Cấp tích xanh xác thực]** hoặc **[Từ chối hồ sơ kèm lý do]**.

- **2026-11-02 (PayOS Payout & Withdrawal Modal UX Optimization - Đồng bộ Biên lai Rút tiền & Khắc phục Lỗi Reset State)**:
  - ✅ **Khắc phục Triệt để Lỗi Reset Modal khi Rút tiền Thành công (`WithdrawModal.tsx`)**:
    - Loại bỏ biến `walletBalance` khỏi dependency array của `useEffect` khởi tạo form. Khắc phục triệt để tình trạng sau khi gọi API rút tiền thành công, `refreshWallet()` cập nhật số dư làm thay đổi `walletBalance` dẫn đến `useEffect` chạy lại và reset văng giao diện về bước nhập tiền ban đầu.
  - ✅ **Đồng bộ Hóa Giao diện Biên lai Điện tử Chuẩn Fintech (Tái sử dụng Kiến trúc từ Luồng Nạp tiền VietQR)**:
    - Tích hợp hiệu ứng SVG Checkmark động (vẽ vòng tròn và nét tích xanh mượt mà) khi lệnh rút tiền hoàn tất qua cổng liên ngân hàng Napas 24/7 (PayOS Payout).
    - Hiển thị biên lai điện tử chi tiết: Số tiền trừ `-[Số tiền] đ` nổi bật, Mã giao dịch (kèm nút sao chép nhanh vào clipboard), Ngân hàng nhận, Số tài khoản, Tên chủ tài khoản, Phương thức (*Chuyển nhanh Napas 24/7 - PayOS Payout*), Thời gian thực hiện và Số dư ví còn lại sau giao dịch.
    - Kích hoạt hiệu ứng pháo hoa Confetti rực rỡ và cung cấp nút "Hoàn tất" đồng bộ trạng thái tài khoản.

# 🏠 Trọ Mate - Nền tảng Tìm kiếm & Quản lý Nhà trọ Thông minh

> **Tài liệu hướng dẫn phát triển, vận hành, kiến trúc và quy chuẩn kỹ thuật cho dự án Trọ Mate.**  
> *Lưu ý: Tài liệu này là Single Source of Truth (SSOT). Mỗi khi hoàn thành một phần việc, thay đổi cấu trúc thư mục, thêm công nghệ hoặc lệnh mới, file này bắt buộc phải được cập nhật đồng bộ để toàn bộ team dễ dàng theo dõi và tiếp quản.*

---

## 📑 Mục lục
1. [Công nghệ sử dụng & Vai trò](#-1-công-nghệ-sử-dụng--vai-trò)
2. [Kiến trúc cây thư mục](#-2-kiến-trúc-cây-thư-mục)
3. [Nền tảng Cơ sở dữ liệu (Database Foundation)](#-3-nền-tảng-cơ-sở-dữ-liệu-database-foundation)
4. [Hệ thống Xác thực & Phân quyền (Authentication & Authorization)](#-4-hệ-thống-xác-thực--phân-quyền-authentication--authorization)
5. [Hướng dẫn cài đặt & Khởi chạy](#-5-hướng-dẫn-cài-đặt--khởi-chạy)
6. [Hướng dẫn kiểm thử (Testing) & Kiểm tra Code](#-6-hướng-dẫn-kiểm-thử-testing--kiểm-tra-code)
7. [Quy chuẩn API & Luồng xử lý dữ liệu](#-7-quy-chuẩn-api--luồng-xử-lý-dữ-liệu)
8. [Tài liệu API (Swagger UI)](#-8-tài-liệu-api-swagger-ui)
9. [Hướng dẫn mở rộng & Thêm tính năng mới](#-9-hướng-dẫn-mở-rộng--thêm-tính-năng-mới)
10. [Nhật ký cập nhật kiến trúc (Changelog)](#-10-nhật-ký-cập-nhật-kiến-trúc-changelog)

---

## 🛠️ 1. Công nghệ sử dụng & Vai trò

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

### ⚙️ Backend
| Công nghệ | Phiên bản | Vai trò & Lý do sử dụng |
| :--- | :--- | :--- |
| **NestJS** | `11.x` | Framework Backend Enterprise theo mô hình Dependency Injection, Modular và Controller-Service-Repository chuẩn chỉ. |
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

## 📁 2. Kiến trúc cây thư mục

```text
tro-mate/
├── .github/
│   └── workflows/
│       └── ci.yml                     # Pipeline CI tự động (Lint, Typecheck, Test, Build)
├── backend/                           # DỰ ÁN BACKEND (NestJS + Prisma)
│   ├── prisma/
│   │   ├── migrations/
│   │   │   └── 20260910000000_init/
│   │   │       └── migration.sql      # File DDL SQL migration khởi tạo toàn bộ 26 bảng
│   │   ├── schema.prisma              # Định nghĩa 24 Enums & 26 Models domain chuẩn Class Diagram
│   │   └── seed.ts                    # Script nạp dữ liệu mẫu (Admin, Tiện ích, Gói thành viên, Phòng)
│   ├── src/
│   │   ├── auth/                      # Module Xác thực & Phân quyền (Authentication & Authorization)
│   │   │   ├── decorators/            # @Public, @CurrentUser, @Roles, @RequirePhoneVerification
│   │   │   ├── dto/                   # RegisterDto, LoginDto, GoogleLoginDto, VerifyPhoneDto...
│   │   │   ├── guards/                # JwtAuthGuard (Global), RolesGuard, PhoneVerificationGuard
│   │   │   ├── interfaces/            # JwtPayload ({ sub, role }), AuthResponse, IOtpService
│   │   │   ├── services/
│   │   │   │   └── notification-otp.service.ts  # OTP qua SMS (SpeedSMS/eSMS/Twilio) với TTL 5 phút
│   │   │   ├── strategies/            # JwtStrategy (Passport validate JWT payload)
│   │   │   ├── auth.controller.ts     # 11 REST API endpoints cho xác thực & SĐT
│   │   │   ├── auth.service.ts        # Logic: bcrypt hash, cấp token, đăng ký, Google OAuth, OTP
│   │   │   └── auth.module.ts         # Module cấu hình JwtModule, Passport, Throttler
│   │   ├── common/                    # Các thành phần tái sử dụng toàn Backend
│   │   │   ├── filters/
│   │   │   │   └── http-exception.filter.ts    # Filter chuẩn hóa định dạng lỗi API
│   │   │   ├── interceptors/
│   │   │   │   └── transform.interceptor.ts    # Interceptor chuẩn hóa dữ liệu trả về thành công
│   │   │   └── pipes/                 # Custom validation pipes
│   │   ├── config/                    # Cấu hình hệ thống & validate biến môi trường
│   │   │   ├── app.config.ts          # Định nghĩa object config
│   │   │   └── env.validation.ts      # Class-validator kiểm tra file .env khi khởi động
│   │   ├── health/                    # Module kiểm tra tình trạng server & database
│   │   │   ├── health.controller.ts   # GET /api/v1/health (có Swagger docs)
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
│   ├── src/
│   │   ├── app/                       # Next.js App Router (Layouts, Pages, Routes)
│   │   │   ├── ban-do/                # Trang bản đồ tìm phòng
│   │   │   ├── bang-gia/              # Trang bảng giá gói dịch vụ
│   │   │   ├── dang-tin/              # Trang đăng tin cho thuê
│   │   │   ├── phong-tro/             # Trang danh sách & chi tiết phòng trọ
│   │   │   ├── quan-ly/               # Trang quản lý (dashboard chủ trọ)
│   │   │   ├── tin-da-luu/            # Trang tin đã lưu (Favorites)
│   │   │   ├── tro-mate-ai/           # Trang AI tìm trọ thông minh
│   │   │   ├── layout.tsx             # Root Layout bọc <Providers> & <Header>/<Footer>
│   │   │   ├── providers.tsx          # Client Component bọc Redux Provider & AuthContext
│   │   │   ├── page.tsx               # Trang chủ (Homepage)
│   │   │   └── globals.css            # Global styles
│   │   ├── components/                # UI Components phân theo feature
│   │   │   ├── auth/
│   │   │   │   ├── AuthModal.tsx      # Modal đăng nhập / đăng ký (Phone + Google OAuth)
│   │   │   │   ├── OTPModal.tsx       # Modal nhập mã OTP 6 chữ số (Firebase Phone Auth)
│   │   │   │   └── PhoneVerifiedBanner.tsx  # Banner yêu cầu xác thực SĐT (Google users)
│   │   │   ├── ai/                    # Components AI tìm trọ
│   │   │   ├── common/                # Components dùng chung (Header, Footer, Modal...)
│   │   │   ├── dashboard/             # Components quản lý chủ trọ
│   │   │   ├── home/                  # Components trang chủ
│   │   │   ├── listing/               # Components tin đăng & danh sách phòng
│   │   │   ├── map/                   # Components bản đồ
│   │   │   └── ui/                    # Primitive UI components (Button, Input, Card...)
│   │   ├── context/                   # React Context providers
│   │   │   ├── AuthContext.tsx         # Quản lý phiên đăng nhập, token, user profile toàn app
│   │   │   ├── InvoiceContext.tsx
│   │   │   ├── LeadContext.tsx
│   │   │   ├── ListingContext.tsx
│   │   │   ├── PropertyContext.tsx
│   │   │   └── SavedContext.tsx
│   │   ├── data/                      # Dữ liệu tĩnh / mock data
│   │   ├── lib/
│   │   │   ├── constants.ts           # Hằng số toàn ứng dụng
│   │   │   ├── firebase.ts            # Cấu hình Firebase & hàm sendFirebasePhoneOtp / confirmFirebasePhoneOtp
│   │   │   ├── utils.ts               # Hàm tiện ích (cn, format tiền VND, format ngày...)
│   │   │   └── utils.test.ts          # Unit test cho file utils (Vitest)
│   │   ├── store/                     # Quản lý State tập trung (Redux Toolkit)
│   │   │   ├── api/
│   │   │   │   ├── baseApi.ts         # RTK Query base API slice (base URL, Auth header, Cache tags)
│   │   │   │   └── authApi.ts         # RTK Query endpoints: login, register, google, phone OTP...
│   │   │   ├── authSlice.ts           # Redux slice lưu token, user, tự đồng bộ localStorage
│   │   │   ├── authSlice.spec.ts      # Unit test authSlice (Vitest)
│   │   │   ├── hooks.ts               # useAppDispatch, useAppSelector chuẩn type
│   │   │   └── index.ts               # Khởi tạo Redux Store tương thích Next.js SSR
│   │   └── types/                     # TypeScript type definitions toàn Frontend
│   ├── playwright.config.ts
│   ├── vitest.config.ts
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── eslint.config.mjs
│   ├── .env.example                   # Mẫu cấu hình: NEXT_PUBLIC_API_URL, NEXT_PUBLIC_FIREBASE_*
│   └── package.json
├── docker-compose.yml                 # Khởi chạy PostgreSQL 16 qua Docker
├── .env.example
├── .gitignore
├── package.json                       # Script điều khiển chung từ thư mục gốc
└── README.md
```


---

## 🗄️ 3. Nền tảng Cơ sở dữ liệu (Database Foundation)

Toàn bộ sơ đồ dữ liệu được xây dựng dựa trên **Class Diagram** gồm **26 Thực thể (Models)** và **24 Kiểu liệt kê (Enums)**:

### 🔹 26 Domain Models:
1. `User`: Tài khoản người dùng (vai trò: `USER`, `ADMIN`; cờ `phoneVerified`).
2. `AuthIdentity`: Định danh đăng nhập (hỗ trợ `PHONE`, `GOOGLE`; lưu `passwordHash: String?` băm mật khẩu bcrypt).
3. `PhoneNumber`: Số điện thoại duy nhất đã xác thực của người dùng (Quan hệ 1 - 0..1 với `User`; `userId @unique`, `number @unique`).
4. `Property`: Bất động sản / Nhà trọ (`ownerId` là User chủ nhà, lưu tọa độ `latitude`, `longitude`).
5. `Room`: Phòng trọ cụ thể trong nhà trọ (Composition từ `Property`).
6. `Amenity`: Danh mục tiện ích (Wifi, Điều hòa, Thang máy...).
7. `Listing`: Tin đăng cho thuê phòng (`posterId` là User đăng bài, có thể khác chủ nhà).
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
18. `MembershipPackage`: Các gói thành viên / hội viên dành cho chủ trọ (đổi tên từ `ServicePackage`).
19. `MembershipBenefit`: Quyền lợi chi tiết gắn với gói thành viên (Composition từ `MembershipPackage`: `FREE_LISTING`, `LISTING_DISCOUNT`, `VOUCHER`).
20. `Subscription`: Lịch sử đăng ký và thời hạn kích hoạt gói thành viên của người dùng (`PurchaseStatus`).
21. `ListingPackage`: Danh mục gói dịch vụ cho từng tin đăng (Đẩy tin nhanh 24h, Ghim tin nổi bật 7 ngày, VIP Banner 30 ngày).
22. `ListingPackagePurchase`: Lịch sử giao dịch mua gói nâng cấp cho tin đăng cụ thể (`PurchaseStatus`).
23. `Promotion`: Mã giảm giá / khuyến mãi (`code` unique, tỷ lệ giảm, hạn sử dụng).
24. `Transaction`: Giao dịch tài chính (`DEPOSIT`, `MEMBERSHIP_PAYMENT`, `LISTING_PACKAGE_PAYMENT`, `REFUND`).
25. `Wallet`: Ví số dư cá nhân của người dùng (1-1 với `User`, `onDelete: Restrict`).
26. `Report`: Báo cáo vi phạm tin trọ kèm lý do (`ReportReason`) và ghi chú giải quyết.

### 🛡️ Nguyên tắc an toàn dữ liệu:
- **Bảo toàn lịch sử tài chính**: `Transaction` **không bao giờ** bị xóa liên đới (`onDelete: Restrict` trên Wallet, `onDelete: SetNull` trên Subscription / ListingPackagePurchase / Promotion).
- **Chính xác tiền tệ**: Toàn bộ giá trị tiền tệ dùng `@db.Decimal(14, 2)` tránh sai số làm tròn.
- **Ngày tháng chuẩn**: `availableFrom` lưu dạng `@db.Date`.

---

## 🔐 4. Hệ thống Xác thực & Phân quyền (Authentication & Authorization)

Hệ thống xác thực và phân quyền của Trọ Mate được thiết kế theo chuẩn Enterprise, bảo mật cao và bám sát 100% **Class Diagram**:

### 🎯 1. Nguyên tắc thiết kế cốt lõi
- **Mô hình dữ liệu bất biến**:
  - `User 1 ──── 0..1 PhoneNumber`: Một người dùng chỉ có **tối đa một** số điện thoại duy nhất (`userId @unique`, `number @unique`).
  - `AuthIdentity.passwordHash: String?`: Lưu hash mật khẩu bằng `bcrypt` (10 salt rounds) cho phương thức `PHONE`. Người dùng đăng nhập `GOOGLE` có `passwordHash = null`.
  - **Chứng chỉ xác thực số điện thoại**: Hệ thống **không** dùng cờ boolean `isVerified` hay `phoneVerified`. Việc tồn tại bản ghi trong bảng `PhoneNumber` (`user.phoneNumber != null`) là bằng chứng duy nhất khẳng định số điện thoại đã được xác thực qua OTP.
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
    participant OTP as MockOtpService
    participant DB as PostgreSQL (Prisma)

    Client->>Server: POST /auth/register/send-otp { phone: "0988..." }
    Server->>OTP: Tạo mã OTP (TTL 5 phút)
    OTP-->>Client: Trả về OTP (Console log in dev)
    Client->>Server: POST /auth/register { phone, otp, email, password, name }
    Server->>OTP: Xác minh mã OTP
    Server->>Server: Hash password bằng bcrypt (10 rounds)
    Server->>DB: Transaction: Tạo User + AuthIdentity(PHONE) + PhoneNumber
    DB-->>Server: User Created
    Server-->>Client: Trả về Access Token, Refresh Token & User Info
```

#### 🅱️ Đăng nhập (Phone / Email + Mật khẩu)
- Hỗ trợ gửi định danh `identifier` là số điện thoại hoặc địa chỉ email.
- Kiểm tra tài khoản có bị khóa không (`status !== BANNED`).
- So khớp mật khẩu với `AuthIdentity.passwordHash` qua `bcrypt.compare()`.
- Cấp cặp Access Token (hạn ngắn, mặc định 15 phút) & Refresh Token (hạn dài, mặc định 7 ngày).

#### 🅲 Đăng nhập bằng Google (Google OAuth)
- Tiếp nhận `idToken` (hoặc mock data trong môi trường dev: `googleId`, `email`, `name`, `avatarUrl`).
- Tự động tìm `AuthIdentity` tương ứng hoặc tạo mới `User` và liên kết `AuthIdentity(provider: GOOGLE)`.
- *Lưu ý*: Tài khoản Google mới tạo chưa có số điện thoại. Người dùng vẫn đăng nhập và lướt xem được, nhưng khi thực hiện đăng tin sẽ được yêu cầu bổ sung SĐT qua endpoint `/auth/phone/verify`.

#### 🅳 Đổi số điện thoại (Change Phone)
- Người dùng gửi mật khẩu hiện tại + số điện thoại mới để nhận OTP: `POST /auth/phone/change/send-otp`.
- Gửi mã OTP xác nhận: `POST /auth/phone/change`. Server kiểm tra mật khẩu, xác thực OTP và cập nhật số điện thoại duy nhất.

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

---

### 🔑 5. Tài khoản mẫu có sẵn trong Database (Seeded Users)
Sau khi chạy `npm run prisma:seed`, hệ thống có sẵn các tài khoản sau để kiểm thử:
| Vai trò (Role) | Email | Số điện thoại | Mật khẩu mặc định | Đã xác thực SĐT? |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@tromate.vn` | `0901234567` | `Admin@123456` | ✅ Có (`PhoneNumber` tồn tại) |
| `USER` (Chủ trọ) | `chutro.nguyen@tromate.vn` | `0912345678` | `User@123456` | ✅ Có (`PhoneNumber` tồn tại) |
| `USER` (Người thuê) | `nguoithue.tran@tromate.vn` | `0923456789` | `User@123456` | ✅ Có (`PhoneNumber` tồn tại) |

---

## 🚀 5. Hướng dẫn cài đặt & Khởi chạy

### 📋 Yêu cầu tiên quyết (Prerequisites)
- **Node.js**: Phiên bản `>= 20.x`
- **npm**: Phiên bản `>= 10.x`
- **Docker Desktop**: Đã cài đặt và đang chạy

---

### Bước 1: Khởi tạo biến môi trường (.env)
```powershell
# Tại thư mục gốc f:\Tro_Mate_Project
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env.local
```

---

### Bước 2: Khởi chạy Database (PostgreSQL 16)
```powershell
# Chạy container ngầm
docker compose up -d

# Kiểm tra container đã bật và Healthy
docker compose ps
```

---

### Bước 3: Cài đặt, Migration & Nạp dữ liệu Backend
Mở Terminal tại thư mục `backend/`:
```powershell
cd backend
npm install

# 1. Sinh mã Prisma Client
npx prisma generate

# 2. Chạy Migration tạo 23 bảng vào PostgreSQL
npx prisma migrate dev

# 3. Nạp dữ liệu mẫu ban đầu (Admin, Tiện ích, Gói dịch vụ, Phòng mẫu)
npm run prisma:seed

# Reset lại
npx prisma migrate reset

# 4. Khởi chạy Backend ở chế độ Development (Hot Reload)
npm run start:dev
```
- **REST API Base URL**: `http://localhost:5000/api/v1`
- **Tài liệu Swagger UI**: `http://localhost:5000/api/docs`
- **Health Check**: `http://localhost:5000/api/v1/health`
- **Trình quản lý dữ liệu Prisma Studio**: `npx prisma studio` (mở tại `http://localhost:5555`)

---

### Bước 4: Cài đặt và Khởi chạy Frontend
Mở Terminal tại thư mục `frontend/`:
```powershell
cd frontend
npm install

# Khởi chạy Frontend ở chế độ Development
npm run dev
```
- **Giao diện Website**: `http://localhost:3000`

---

## 🧪 6. Hướng dẫn kiểm thử (Testing) & Kiểm tra Code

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
```

---

### 🅱️ Kiểm tra Frontend
Tại thư mục `frontend/`:
```powershell
# 1. Chạy Unit Test (Vitest)
npm run test

# 2. Chạy E2E Test trên trình duyệt (Playwright)
npm run test:e2e 
# Nếu chưa tải Playwright về thì chạy thêm lệnh: npx playwright install

# 3. Kiểm tra kiểu dữ liệu (TypeScript)
npm run type-check

# 4. Kiểm tra Lint (ESLint)
npm run lint

# 5. Build thử nghiệm Next.js Production
npm run build
```

---

### 🅲 Chạy nhanh từ thư mục gốc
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

## 📐 7. Quy chuẩn API & Luồng xử lý dữ liệu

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

## 📖 8. Tài liệu API (Swagger UI)

Swagger UI được tích hợp sẵn tại: **`http://localhost:5000/api/docs`**

- Cấu hình tại: [backend/src/main.ts](file:///f:/Tro_Mate_Project/backend/src/main.ts#L43-L73)
- Hỗ trợ nút **Authorize (JWT-auth)**: Nhập token dạng `Bearer <your_token>` để test các API yêu cầu đăng nhập.
- Tự động hiển thị schema DTO, các mã phản hồi HTTP (200, 400, 401, 404, 500) và dữ liệu mẫu.

---

## 🚀 9. Hướng dẫn mở rộng & Thêm tính năng mới

### Bước 1: Điều chỉnh hoặc thêm trường trong Prisma Schema
Mở [backend/prisma/schema.prisma](file:///f:/Tro_Mate_Project/backend/prisma/schema.prisma), thực hiện sửa đổi và chạy:
```powershell
npx prisma migrate dev --name <ten_thay_doi>
```

### Bước 2: Tạo Module mới trong Backend
```powershell
cd backend
nest g module modules/rooms
nest g controller modules/rooms
nest g service modules/rooms
```
- Sử dụng `PrismaService` trong Service để truy vấn dữ liệu.
- Viết DTO trong `dto/create-room.dto.ts` gắn `@IsString()`, `@IsNumber()`, `@ApiProperty()`.

### Bước 3: Kết nối API vào Frontend qua RTK Query
Mở thư mục `frontend/src/store/api/` và inject endpoints vào `baseApi`:
```typescript
// frontend/src/store/api/roomApi.ts
import { baseApi } from './baseApi';

export const roomApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRooms: builder.query<Room[], void>({
      query: () => '/rooms',
      providesTags: ['Room'],
    }),
  }),
});

export const { useGetRoomsQuery } = roomApi;
```

---

## 📝 10. Nhật ký cập nhật kiến trúc (Changelog)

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
- **2026-09-10 (Milestone 4 - Phân hệ Membership & Listing Package theo Class Diagram mới)**:
  - ✅ Nâng cấp mô hình dữ liệu lên **26 Models** và **24 Enums** bám sát Class Diagram & Enums mới nhất.
  - ✅ Tách và đổi tên `ServicePackage` thành `MembershipPackage` (gói thành viên/hội viên) kết hợp bảng thành phần `MembershipBenefit` (`FREE_LISTING`, `LISTING_DISCOUNT`, `VOUCHER`) theo quan hệ Composition `1 ◆── 1..*`.
  - ✅ Thêm hệ thống gói dịch vụ tin đăng độc lập: `ListingPackage` (Đẩy tin 24h, Ghim nổi bật 7 ngày, VIP Banner 30 ngày) và `ListingPackagePurchase` (gắn với tin đăng cụ thể).
  - ✅ Hợp nhất trạng thái mua gói thành `PurchaseStatus` (`PENDING`, `ACTIVE`, `EXPIRED`, `CANCELLED`) dùng chung cho cả `Subscription` và `ListingPackagePurchase`.
  - ✅ Mở rộng `TransactionType` (`DEPOSIT`, `MEMBERSHIP_PAYMENT`, `LISTING_PACKAGE_PAYMENT`, `REFUND`) và liên kết tùy chọn `Transaction -> ListingPackagePurchase` (`onDelete: SetNull`).
  - ✅ Bổ sung trường `User.phoneVerified: Boolean` và đồng bộ hóa tự động trong toàn bộ luồng Auth (`register`, `verifyPhone`, `changePhone`, `getProfile`).
  - ✅ Cập nhật `seed.ts`: nạp 2 gói thành viên kèm quyền lợi chi tiết, 3 gói dịch vụ tin đăng, và set `phoneVerified: true` cho tất cả tài khoản mẫu.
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

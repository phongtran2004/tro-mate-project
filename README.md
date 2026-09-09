# 🏠 Trọ Mate - Nền tảng Tìm kiếm & Quản lý Nhà trọ Thông minh

> **Tài liệu hướng dẫn phát triển, vận hành, kiến trúc và quy chuẩn kỹ thuật cho dự án Trọ Mate.**  
> *Lưu ý: Tài liệu này là Single Source of Truth (SSOT). Mỗi khi hoàn thành một phần việc, thay đổi cấu trúc thư mục, thêm công nghệ hoặc lệnh mới, file này bắt buộc phải được cập nhật đồng bộ để toàn bộ team dễ dàng theo dõi và tiếp quản.*

---

## 📑 Mục lục
1. [Công nghệ sử dụng & Vai trò](#-1-công-nghệ-sử-dụng--vai-trò)
2. [Kiến trúc cây thư mục](#-2-kiến-trúc-cây-thư-mục)
3. [Nền tảng Cơ sở dữ liệu (Database Foundation)](#-3-nền-tảng-cơ-sở-dữ-liệu-database-foundation)
4. [Hướng dẫn cài đặt & Khởi chạy](#-4-hướng-dẫn-cài-đặt--khởi-chạy)
5. [Hướng dẫn kiểm thử (Testing) & Kiểm tra Code](#-5-hướng-dẫn-kiểm-thử-testing--kiểm-tra-code)
6. [Quy chuẩn API & Luồng xử lý dữ liệu](#-6-quy-chuẩn-api--luồng-xử-lý-dữ-liệu)
7. [Tài liệu API (Swagger UI)](#-7-tài-liệu-api-swagger-ui)
8. [Hướng dẫn mở rộng & Thêm tính năng mới](#-8-hướng-dẫn-mở-rộng--thêm-tính-năng-mới)
9. [Nhật ký cập nhật kiến trúc (Changelog)](#-9-nhật-ký-cập-nhật-kiến-trúc-changelog)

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
│   │   │       └── migration.sql      # File DDL SQL migration khởi tạo toàn bộ 23 bảng
│   │   ├── schema.prisma              # Định nghĩa 23 Enums & 23 Models domain chuẩn Class Diagram
│   │   └── seed.ts                    # Script nạp dữ liệu mẫu ban đầu (Admin, Tiện ích, Gói, Phòng)
│   ├── src/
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
│   │   │   ├── health.controller.spec.ts # Unit test kiểm tra HealthController (Vitest)
│   │   │   ├── health.module.ts
│   │   │   └── health.service.ts
│   │   ├── prisma/                    # Module tích hợp Prisma
│   │   │   ├── prisma.service.ts      # Quản lý kết nối an toàn & ngắt kết nối PostgreSQL
│   │   │   └── prisma.module.ts       # Global module cung cấp PrismaService
│   │   ├── app.module.ts              # Root Module kết nối toàn bộ hệ thống
│   │   └── main.ts                    # Entry point: Swagger, Helmet, CORS, Global Pipes
│   ├── test/                          # Thư mục E2E/Integration tests
│   ├── vitest.config.ts               # Cấu hình test runner Vitest + SWC
│   ├── tsconfig.json                  # Cấu hình TypeScript compiler
│   ├── tsconfig.build.json            # Cấu hình TypeScript khi build production
│   ├── nest-cli.json                  # Cấu hình Nest CLI
│   ├── eslint.config.mjs              # Cấu hình ESLint 9
│   ├── .env.example                   # Mẫu cấu hình môi trường Backend
│   └── package.json                   # Dependencies, scripts Backend và cấu hình Prisma seed
├── frontend/                          # DỰ ÁN FRONTEND (Next.js + RTK Query)
│   ├── e2e/
│   │   └── home.spec.ts               # Test E2E giao diện thực tế với Playwright
│   ├── src/
│   │   ├── app/                       # Next.js App Router (Layouts, Pages, Routes)
│   │   │   ├── layout.tsx             # Root Layout bọc <Providers>
│   │   │   ├── providers.tsx          # Client Component bọc Redux Provider
│   │   │   └── ...                    # Các route giao diện
│   │   ├── components/                # UI components (Header, Footer, Dialog, Buttons...)
│   │   ├── lib/
│   │   │   ├── utils.ts               # Hàm tiện ích (cn, format tiền VND, format ngày...)
│   │   │   └── utils.test.ts          # Unit test cho file utils (Vitest)
│   │   └── store/                     # Quản lý State tập trung
│   │       ├── api/
│   │       │   └── baseApi.ts         # RTK Query base API slice (base URL, Cache tags)
│   │       ├── hooks.ts               # useAppDispatch, useAppSelector chuẩn type
│   │       └── index.ts               # Khởi tạo Redux Store tương thích Next.js SSR
│   ├── playwright.config.ts           # Cấu hình Playwright
│   ├── vitest.config.ts               # Cấu hình Vitest cho Frontend
│   ├── next.config.ts                 # Cấu hình Next.js
│   ├── tsconfig.json                  # Cấu hình TypeScript Frontend
│   ├── eslint.config.mjs              # Cấu hình ESLint Frontend
│   ├── .env.example                   # Mẫu cấu hình môi trường Frontend
│   └── package.json                   # Dependencies và scripts Frontend
├── docker-compose.yml                 # Khởi chạy PostgreSQL 16 qua Docker
├── .env.example                       # Mẫu cấu hình môi trường toàn dự án
├── .gitignore                         # Danh sách file/thư mục bỏ qua khi commit Git
├── package.json                       # Script điều khiển chung từ thư mục gốc
└── README.md                          # Tài liệu hướng dẫn chính của dự án (File này)
```

---

## 🗄️ 3. Nền tảng Cơ sở dữ liệu (Database Foundation)

Toàn bộ sơ đồ dữ liệu được xây dựng dựa trên **Class Diagram** gồm **23 Thực thể (Models)** và **23 Kiểu liệt kê (Enums)**:

### 🔹 23 Domain Models:
1. `User`: Tài khoản người dùng (vai trò: `USER` - vừa thuê vừa là chủ trọ, `ADMIN`).
2. `AuthIdentity`: Định danh đăng nhập (hỗ trợ liên kết tài khoản Phone/Social).
3. `PhoneNumber`: Quản lý danh sách số điện thoại của người dùng.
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
18. `ServicePackage`: Các gói dịch vụ đăng tin / quảng cáo (Trial, Tiêu chuẩn, VIP).
19. `Subscription`: Lịch sử mua và thời hạn kích hoạt gói dịch vụ của người dùng.
20. `Promotion`: Mã giảm giá / khuyến mãi (`code` unique, tỷ lệ giảm, hạn sử dụng).
21. `Transaction`: Giao dịch tài chính nạp tiền (`DEPOSIT`) hoặc mua gói dịch vụ (`PAYMENT`).
22. `Wallet`: Ví số dư cá nhân của người dùng (1-1 với `User`, `onDelete: Restrict`).
23. `Report`: Báo cáo vi phạm tin trọ kèm lý do (`ReportReason`) và ghi chú giải quyết.

### 🛡️ Nguyên tắc an toàn dữ liệu:
- **Bảo toàn lịch sử tài chính**: `Transaction` **không bao giờ** bị xóa liên đới (`onDelete: Restrict` trên Wallet, `onDelete: SetNull` trên Subscription/Promotion).
- **Chính xác tiền tệ**: Toàn bộ giá trị tiền tệ dùng `@db.Decimal(14, 2)` tránh sai số làm tròn.
- **Ngày tháng chuẩn**: `availableFrom` lưu dạng `@db.Date`.

---

## 🚀 4. Hướng dẫn cài đặt & Khởi chạy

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

## 🧪 5. Hướng dẫn kiểm thử (Testing) & Kiểm tra Code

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

## 📐 6. Quy chuẩn API & Luồng xử lý dữ liệu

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

## 📖 7. Tài liệu API (Swagger UI)

Swagger UI được tích hợp sẵn tại: **`http://localhost:5000/api/docs`**

- Cấu hình tại: [backend/src/main.ts](file:///f:/Tro_Mate_Project/backend/src/main.ts#L43-L73)
- Hỗ trợ nút **Authorize (JWT-auth)**: Nhập token dạng `Bearer <your_token>` để test các API yêu cầu đăng nhập.
- Tự động hiển thị schema DTO, các mã phản hồi HTTP (200, 400, 401, 404, 500) và dữ liệu mẫu.

---

## 🚀 8. Hướng dẫn mở rộng & Thêm tính năng mới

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

## 📝 9. Nhật ký cập nhật kiến trúc (Changelog)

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

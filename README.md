# 🏠 Trọ Mate - Nền tảng Tìm kiếm & Quản lý Nhà trọ Thông minh

> **Tài liệu hướng dẫn phát triển, vận hành, kiến trúc và quy chuẩn kỹ thuật cho dự án Trọ Mate.**  
> *Lưu ý: Tài liệu này là Single Source of Truth (SSOT). Khi có công nghệ hoặc tính năng mới được tích hợp, hãy cập nhật bổ sung vào file này.*

---

## 📑 Mục lục
1. [Công nghệ sử dụng & Vai trò](#-1-công-nghệ-sử-dụng--vai-trò)
2. [Kiến trúc cây thư mục](#-2-kiến-trúc-cây-thư-mục)
3. [Hướng dẫn cài đặt & Khởi chạy](#-3-hướng-dẫn-cài-đặt--khởi-chạy)
4. [Hướng dẫn kiểm thử (Testing) & Kiểm tra Code](#-4-hướng-dẫn-kiểm-thử-testing--kiểm-tra-code)
5. [Quy chuẩn API & Luồng xử lý dữ liệu](#-5-quy-chuẩn-api--luồng-xử-lý-dữ-liệu)
6. [Tài liệu API (Swagger UI)](#-6-tài-liệu-api-swagger-ui)
7. [Hướng dẫn mở rộng & Thêm tính năng mới](#-7-hướng-dẫn-mở-rộng--thêm-tính-năng-mới)
8. [Nhật ký cập nhật kiến trúc (Changelog)](#-8-nhật-ký-cập-nhật-kiến-trúc-changelog)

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
│   │   └── schema.prisma              # Định nghĩa schema database và Prisma Client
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
│   │   │   ├── health.controller.spec.ts # Unit test kiểm tra HealthController
│   │   │   ├── health.module.ts
│   │   │   └── health.service.ts
│   │   ├── prisma/                    # Module tích hợp Prisma
│   │   │   ├── prisma.service.ts      # Quản lý kết nối & ngắt kết nối PostgreSQL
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
│   └── package.json                   # Dependencies và scripts Backend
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

## 🚀 3. Hướng dẫn cài đặt & Khởi chạy

### 📋 Yêu cầu tiên quyết (Prerequisites)
- **Node.js**: Phiên bản `>= 20.x`
- **npm**: Phiên bản `>= 10.x`
- **Docker Desktop**: Đã cài đặt và đang chạy

---

### Bước 1: Khởi tạo biến môi trường (.env)
Tạo file `.env` từ file mẫu tại thư mục gốc, backend và frontend:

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

### Bước 3: Cài đặt và Khởi chạy Backend
Mở một cửa sổ Terminal:
```powershell
cd backend
npm install

# Sinh mã Prisma Client
npx prisma generate

# Chạy Backend ở chế độ Development (Hot Reload)
npm run start:dev
```
- **REST API Base URL**: `http://localhost:5000/api/v1`
- **Tài liệu Swagger UI**: `http://localhost:5000/api/docs`
- **Health Check**: `http://localhost:5000/api/v1/health`

---

### Bước 4: Cài đặt và Khởi chạy Frontend
Mở một cửa sổ Terminal khác:
```powershell
cd frontend
npm install

# Chạy Frontend ở chế độ Development
npm run dev
```
- **Giao diện Website**: `http://localhost:3000`

---

## 🧪 4. Hướng dẫn kiểm thử (Testing) & Kiểm tra Code

### 🅰️ Kiểm tra Backend
Tại thư mục `backend/`:
```powershell
# 1. Chạy Unit Test (Vitest)
npm run test

# 2. Chạy Unit Test chế độ Watch (tự chạy lại khi sửa file)
npm run test:watch

# 3. Kiểm tra độ bao phủ mã nguồn (Coverage)
npm run test:cov

# 4. Kiểm tra lỗi kiểu dữ liệu (TypeScript)
npm run type-check

# 5. Kiểm tra quy chuẩn mã nguồn (ESLint)
npm run lint

# 6. Build thử nghiệm Production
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

## 📐 5. Quy chuẩn API & Luồng xử lý dữ liệu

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

## 📖 6. Tài liệu API (Swagger UI)

Swagger UI được tích hợp sẵn tại: **`http://localhost:5000/api/docs`**

- Cấu hình tại: [backend/src/main.ts](file:///f:/Tro_Mate_Project/backend/src/main.ts#L43-L73)
- Hỗ trợ nút **Authorize (JWT-auth)**: Nhập token dạng `Bearer <your_token>` để test các API yêu cầu đăng nhập.
- Tự động hiển thị schema DTO, các mã phản hồi HTTP (200, 400, 401, 404, 500) và dữ liệu mẫu.

---

## 🚀 7. Hướng dẫn mở rộng & Thêm tính năng mới

Khi bắt đầu làm các tính năng nghiệp vụ tiếp theo (Người dùng, Đăng tin, Đặt phòng, Hợp đồng...):

### Bước 1: Khai báo Database Model trong Prisma
Mở [backend/prisma/schema.prisma](file:///f:/Tro_Mate_Project/backend/prisma/schema.prisma) và thêm model:
```prisma
model User {
  id        String   @id @default(uuid())
  email     String   @unique
  fullName  String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```
Chạy migration để cập nhật database:
```powershell
npx prisma migrate dev --name add_user_model
```

### Bước 2: Tạo Module mới trong Backend
```powershell
cd backend
nest g module modules/users
nest g controller modules/users
nest g service modules/users
```
- Sử dụng `PrismaService` trong Service để truy vấn dữ liệu.
- Viết DTO trong `dto/create-user.dto.ts` gắn `@IsString()`, `@IsEmail()`, `@ApiProperty()`.

### Bước 3: Kết nối API vào Frontend qua RTK Query
Mở thư mục `frontend/src/store/api/` và inject endpoints vào `baseApi`:
```typescript
// frontend/src/store/api/userApi.ts
import { baseApi } from './baseApi';

export const userApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUsers: builder.query<User[], void>({
      query: () => '/users',
      providesTags: ['User'],
    }),
    createUser: builder.mutation<User, CreateUserDto>({
      query: (body) => ({
        url: '/users',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
  }),
});

export const { useGetUsersQuery, useCreateUserMutation } = userApi;
```

---

## 📝 8. Nhật ký cập nhật kiến trúc (Changelog)

- **2026-09-10**:
  - ✅ Khởi tạo nền tảng toàn bộ dự án (Project Foundation).
  - ✅ Thiết lập NestJS Backend + Prisma ORM + PostgreSQL 16 (Docker Compose).
  - ✅ Thiết lập Next.js Frontend + Redux Toolkit + RTK Query + Tailwind CSS.
  - ✅ Cấu hình Swagger UI (`/api/docs`), Helmet, CORS, Global Filter & Interceptor.
  - ✅ Cấu hình hệ thống kiểm thử tự động: Vitest (Unit test) + Playwright (E2E).
  - ✅ Thiết lập CI Pipeline tự động trên GitHub Actions.

# Trọ Mate - Backend Architecture & Specification

## 1. Giới thiệu (Overview)
Hệ thống Backend cho nền tảng **Trọ Mate** - Quản lý và tìm kiếm phòng trọ thông minh tại Việt Nam với tích hợp AI.

---

## 2. Công nghệ đề xuất (Recommended Tech Stack)
- **Runtime / Framework:** Node.js (NestJS / Express + TypeScript) hoặc Go (Gin / Fiber) hoặc Python (FastAPI).
- **Database:** PostgreSQL (Hỗ trợ PostGIS cho tìm kiếm không gian bản đồ/geocoding) + Prisma ORM / TypeORM.
- **Cache & Message Broker:** Redis (Session cache, OTP rate-limiting, job queue gửi email/thông báo).
- **AI Engine:** Google Gemini API / OpenAI API (Hỗ trợ Chatbot hỏi đáp, RAG tìm kiếm thông minh, AI Viết bài tự động).
- **Storage:** Cloudinary / AWS S3 / Firebase Storage (Lưu trữ ảnh phòng trọ, video, hợp đồng).
- **Payment Gateway:** VNPay, MoMo, ZaloPay (Thanh toán gói VIP, nạp tiền ví, gia hạn tin đăng).

---

## 3. Cấu trúc thư mục đề xuất (Modular Clean Architecture)

```
backend/
├── src/
│   ├── config/               # Biến môi trường, cấu hình Database, JWT, Cloudinary, AI API
│   ├── database/             # Prisma schema, migrations, seeders
│   ├── common/               # Middlewares (Auth, Error handler, Rate limit), Guards, Decorators, Utils
│   ├── modules/
│   │   ├── auth/             # Đăng ký, Đăng nhập, OTP SMS/Zalo, Refresh Token, Quản lý phiên
│   │   ├── users/            # Hồ sơ cá nhân, đổi mật khẩu, phân quyền (Renter, Landlord, Admin)
│   │   ├── listings/         # CRUD Tin đăng, Bộ lọc tìm kiếm đa tiêu chí, Tìm kiếm theo bán kính Map
│   │   ├── properties/       # Quản lý Dãy trọ & Phòng trọ thực tế (Tòa nhà, số phòng, khách thuê, điện nước)
│   │   ├── leads/            # CRM Quản lý khách hàng tiềm năng cho chủ trọ
│   │   ├── ai/               # AI Chatbot Assistant (RAG), AI Description Generator
│   │   ├── packages/         # Gói dịch vụ (Tin thường, VIP Bạc, VIP Vàng, VIP Kim Cương, Đẩy tin)
│   │   ├── wallet/           # Số dư ví, Lịch sử nạp tiền, Webhook thanh toán VNPay/MoMo
│   │   ├── notifications/    # Hệ thống thông báo in-app, WebPush, Email
│   │   └── reports/          # Báo cáo vi phạm tin đăng, Đánh giá phòng trọ
│   ├── app.module.ts
│   └── main.ts
├── tests/
├── .env.example
├── Dockerfile
├── docker-compose.yml
└── package.json
```

---

## 4. API Endpoints cốt lõi (Core RESTful Endpoints)

### Auth & User
- `POST /api/v1/auth/register` - Đăng ký tài khoản
- `POST /api/v1/auth/login` - Đăng nhập
- `POST /api/v1/auth/verify-otp` - Xác thực OTP số điện thoại
- `GET  /api/v1/users/profile` - Lấy thông tin cá nhân
- `PUT  /api/v1/users/profile` - Cập nhật thông tin cá nhân

### Listings (Tin đăng phòng trọ)
- `GET  /api/v1/listings` - Danh sách & Tìm kiếm lọc nâng cao
- `GET  /api/v1/listings/map` - Lấy danh sách tin đăng theo tọa độ bản đồ (Bbox/Radius)
- `GET  /api/v1/listings/:slug` - Chi tiết tin đăng phòng trọ
- `POST /api/v1/listings` - Tạo tin đăng mới
- `PUT  /api/v1/listings/:id` - Chỉnh sửa tin đăng
- `PATCH /api/v1/listings/:id/push` - Đẩy tin (x1.5 lượt xem)
- `PATCH /api/v1/listings/:id/status` - Đổi trạng thái (Hiển thị / Hạ tin)
- `DELETE /api/v1/listings/:id` - Xóa tin đăng

### Real Property & Rooms (Dãy trọ thực tế)
- `GET  /api/v1/properties` - Danh sách dãy trọ/tòa nhà của chủ nhà
- `POST /api/v1/properties` - Thêm mới dãy trọ
- `GET  /api/v1/properties/:id/rooms` - Danh sách phòng trọ thực tế trong dãy
- `POST /api/v1/properties/:id/rooms` - Thêm phòng mới, gán người thuê & chỉ số điện nước

### AI Services
- `POST /api/v1/ai/chat` - Trợ lý AI Trọ Mate hỏi đáp & gợi ý phòng trọ
- `POST /api/v1/ai/generate-description` - Sinh tiêu đề & mô tả bài đăng tự động

### CRM Leads & Packages
- `GET  /api/v1/leads` - Danh sách khách hàng quan tâm
- `PATCH /api/v1/leads/:id` - Cập nhật trạng thái khách (Đã hẹn xem, Đã chốt,...)
- `GET  /api/v1/packages` - Danh sách gói VIP & giá
- `POST /api/v1/payments/create-order` - Tạo đơn thanh toán VNPay/MoMo

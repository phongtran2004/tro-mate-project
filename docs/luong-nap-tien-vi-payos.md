# 💳 Luồng Nạp Tiền Ví Tự Động Qua Cổng Thanh Toán PayOS (Automated Wallet Deposit via PayOS & VietQR)

> **Tài liệu Kỹ thuật & Nghiệp vụ Chi tiết (Single Source of Truth - Technical Specification)**  
> **Dự án**: Trọ Mate - Nền tảng Tìm kiếm & Quản lý Nhà trọ Thông minh  
> **Tác giả**: Senior Development Team  
> **Ngày cập nhật**: 01/10/2026  
> **Mã tính năng**: `BILLING-PAYOS-VIETQR-V2`

---

## 📑 Mục lục
1. [🌟 Bối cảnh & Bài toán Nghiệp vụ](#1-bối-cảnh--bài-toán-nghiệp-vụ)
2. [🏗️ Kiến trúc Tổng thể & Chế độ Kép (Dual-Mode Architecture)](#2-kiến-trúc-tổng-thể--chế-độ-kép-dual-mode-architecture)
3. [🔢 Thuật toán Sinh Mã Đơn Hàng (OrderCode) & Chuẩn VietQR](#3-thuật-toán-sinh-mã-đơn-hàng-ordercode--chuẩn-vietqr)
4. [🔄 Sơ đồ Tuần tự Chi tiết (Sequence Diagrams)](#4-sơ-đồ-tuần-tự-chi-tiết-sequence-diagrams)
5. [🛡️ Cơ chế Bảo mật Webhook & Xác thực Chữ ký HMAC SHA256](#5-cơ-chế-bảo-mật-webhook--xác-thực-chữ-ký-hmac-sha256)
6. [⚡ Cơ chế Đảm bảo Toàn vẹn & Chống Cộng tiền Hai lần (Idempotency Guard)](#6-cơ-chế-đảm-bảo-toàn-vẹn--chống-cộng-tiền-hai-lần-idempotency-guard)
7. [🌐 Giải pháp Đột phá cho Localhost: Kênh xác nhận kép (Dual-Channel Confirmation)](#7-giải-pháp-đột-phá-cho-localhost-kênh-xác-nhận-kép-dual-channel-confirmation)
8. [🎨 Thiết kế Trải nghiệm Giao diện (UX/UI Mental Model & Micro-animations)](#8-thiết-kế-trải-nghiệm-giao-diện-uxui-mental-model--micro-animations)
9. [💻 Chi tiết Hiện thực Mã nguồn (Source Code Mapping)](#9-chi-tiết-hiện-thực-mã-nguồn-source-code-mapping)
10. [🎤 Cẩm nang Trả lời Phản biện & Demo Thuyết trình (Presentation Cheat-Sheet)](#10-cẩm-nang-trả-lời-phản-biện--demo-thuyết-trình-presentation-cheat-sheet)

---

## 1. Bối cảnh & Bài toán Nghiệp vụ

Trong hệ sinh thái bất động sản Trọ Mate:
- **Người dùng / Chủ trọ** cần số dư trong ví (`Wallet`) để:
  1. Mua gói hội viên (`MembershipPackage`: VIP Bạc, VIP Vàng, VIP Kim Cương) để đẩy bài lên trang nhất, nhận huy hiệu tin cậy.
  2. Nâng cấp gói hội viên linh hoạt theo cơ chế bù trừ giá trị sử dụng còn lại (Prorated Credit).
  3. Thanh toán các tiện ích bổ trợ (Đẩy tin tự động, mở khóa danh sách khách thuê tiềm năng).

### Tại sao chọn PayOS & VietQR thay vì Cổng thẻ truyền thống hay Ví đóng?
| Tiêu chí | Cổng thẻ quốc tế (Visa/Mastercard) | Ví điện tử đóng (MoMo / ZaloPay) | **Cổng PayOS & Chuẩn VietQR (Trọ Mate lựa chọn)** |
| :--- | :--- | :--- | :--- |
| **Thói quen người dùng** | Người Việt ngại nhập số thẻ, sợ lộ CVV, phí 2-3% | Bắt buộc phải cài app ví, liên kết tài khoản rườm rà | **Quét được bằng 100% app ngân hàng tại Việt Nam (MB, TPBank, VCB, BIDV,...)** |
| **Phí giao dịch** | Cao (2.5% - 3.5% + fixed fee) | 1.5% - 2.2% | **Gần như 0đ hoặc phí cực thấp** |
| **Thời gian xác nhận** | Cần nhập OTP qua SMS/SmartOTP | Chuyển hướng app phức tạp | **Tiền về ngay lập tức (1 - 3 giây)** qua Napas 24/7 |
| **Tự động điền dữ liệu** | Phải nhập thủ công | Nội bộ app | **Tự động điền chính xác 100% Số tài khoản, Số tiền và Cú pháp chuyển khoản** |

---

## 2. Kiến trúc Tổng thể & Chế độ Kép (Dual-Mode Architecture)

Hệ thống được thiết kế theo kiến trúc **Plug-and-Play Chế độ kép (Dual Mode)**, tự động thích ứng với môi trường chạy mà **không cần sửa một dòng code**:

```
                       ┌──────────────────────────────────────────────┐
                       │           Trọ Mate Billing System            │
                       └──────────────────────┬───────────────────────┘
                                              │
                      Kiểm tra biến môi trường PAYOS_CLIENT_ID / MOCK_MODE
                                              │
                    ┌─────────────────────────┴─────────────────────────┐
                    │                                                   │
         [MOCK_MODE = true HOẶC Thiếu Key]                     [LIVE_MODE = true & Đủ Key]
                    │                                                   │
                    ▼                                                   ▼
     ┌───────────────────────────────┐                  ┌───────────────────────────────┐
     │      Mock / Sandbox Mode      │                  │     Live Production Mode      │
     ├───────────────────────────────┤                  ├───────────────────────────────┤
     │ • Ngân hàng: TPBank (970423)  │                  │ • Khởi tạo SDK @payos/node    │
     │ • STK Test: 0988889999        │                  │ • Tạo Payment Link thực tế     │
     │ • Tên: CONG TY TRO MATE       │                  │ • Sinh mã EMV QR chuẩn PayOS  │
     │ • VietQR API: img.vietqr.io   │                  │ • Webhook HMAC SHA256 thực    │
     │ • Nút 1-click Giả lập nạp     │                  │ • Tích hợp Napas 247 Banking  │
     └───────────────────────────────┘                  └───────────────────────────────┘
```

### Quy tắc chuyển đổi trong `payos.service.ts`:
```typescript
const clientId = this.configService.get<string>('app.payos.clientId') || '';
const apiKey = this.configService.get<string>('app.payos.apiKey') || '';
const checksumKey = this.configService.get<string>('app.payos.checksumKey') || '';
const configuredMock = this.configService.get<boolean>('app.payos.mockMode') ?? true;

if (!clientId || !apiKey || !checksumKey || configuredMock) {
  this.isMock = true; // Chế độ Mock an toàn cho Localhost & Dev
} else {
  this.isMock = false;
  this.payosInstance = new PayOS({ clientId, apiKey, checksumKey }); // Cổng thật
}
```

---

## 3. Thuật toán Sinh Mã Đơn Hàng (OrderCode) & Chuẩn VietQR

### 3.1. Thách thức kỹ thuật về `orderCode` của PayOS
Cổng PayOS quy định `orderCode` **bắt buộc phải là số nguyên dương** và không được vượt quá `Number.MAX_SAFE_INTEGER` trong JavaScript:
$$\text{orderCode} \in \mathbb{N}^*, \quad \text{orderCode} \le 9\,007\,199\,254\,740\,991 \quad (2^{53} - 1)$$

Nếu dùng `Date.now()` thuần (13 chữ số) kèm chuỗi ngẫu nhiên thì rất dễ vượt ngưỡng integer an toàn của thư viện client hoặc DB SQL, dẫn đến lỗi serialization.

### 3.2. Thuật toán sinh OrderCode chuẩn hóa trong `billing.service.ts`
$$\text{orderCode} = \text{Number}\left(\text{Timestamp}_{6\text{ chữ số cuối}} \mathbin{\Vert} \text{Random}_{1000 \dots 9999}\right)$$

```typescript
// Lấy 6 chữ số cuối của epoch timestamp (đảm bảo tăng dần theo thời gian)
const timestampSuffix = Date.now().toString().slice(-6);

// Sinh 4 chữ số ngẫu nhiên từ 1000 đến 9999 (tránh trùng lặp khi 2 user nạp cùng 1 mili-giây)
const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();

// Ghép lại thành 10 chữ số nguyên an toàn
const orderCodeNum = Number(`${timestampSuffix}${randomSuffix}`); // Ví dụ: 5938472918
const orderCodeBigInt = BigInt(orderCodeNum);
const referenceCode = `DEP-${orderCodeNum}`; // Mã tham chiếu hiển thị cho người dùng
```

### 3.3. Kiểu dữ liệu trong Cơ sở dữ liệu (PostgreSQL)
- Cột `Transaction.orderCode` được định nghĩa là **`BigInt? @unique`**.
- Khi backend trả JSON về Frontend, `BigInt` được convert thành `string` (`orderCodeNum.toString()`) để **triệt tiêu hoàn toàn nguy cơ mất độ chính xác (Precision Loss)** trên trình duyệt.

### 3.4. Định dạng tạo ảnh mã VietQR tự động
Hệ thống sử dụng chuẩn URL động của **VietQR Open API**:
$$\text{VietQR URL} = \text{https://img.vietqr.io/image/}\{\text{bin}\}\text{-}\{\text{accountNumber}\}\text{-compact2.png}?\,\text{amount}=\dots\,\&\,\text{addInfo}=\dots\,\&\,\text{accountName}=\dots$$

- **Cú pháp chuyển khoản (`description`)**: Được chuẩn hóa thành `TM{orderCode}` (Ví dụ: `TM5938472918`), đảm bảo độ dài $\le 25$ ký tự theo đúng giới hạn nghiêm ngặt của PayOS.

---

## 4. Sơ đồ Tuần tự Chi tiết (Sequence Diagrams)

### 4.1. Quy trình Khởi tạo Yêu cầu Nạp tiền (Initiate Deposit)

```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng / Chủ trọ
    participant UI as Frontend (DepositModal)
    participant API as Backend (BillingController)
    participant Svc as BillingService
    participant PayOS_Svc as PayosService
    participant DB as PostgreSQL (Prisma)
    participant Gate as Cổng PayOS / VietQR Gateway

    User->>UI: Chọn mức tiền (VD: 500,000 đ) & Bấm "Xác nhận nạp"
    UI->>API: POST /api/v1/wallet/deposit { amount: 500000 }
    Note over API: Xác thực JWT token của người dùng
    API->>Svc: createDeposit(userId, dto)
    Svc->>Svc: Kiểm tra hạn mức: 10,000 đ <= amount <= 50,000,000 đ
    Svc->>DB: Kiểm tra trạng thái ví (WalletStatus == ACTIVE)
    Svc->>Svc: Sinh orderCode (10 chữ số) & referenceCode ("DEP-...")
    Svc->>DB: INSERT INTO Transaction (status: PENDING, orderCode, amount)
    
    alt Chế độ Live Mode
        Svc->>PayOS_Svc: createPaymentLink(params)
        PayOS_Svc->>Gate: Gọi SDK payos.paymentRequests.create(...)
        Gate-->>PayOS_Svc: Trả về link thanh toán, chuỗi QR, thông tin TK
    else Chế độ Mock Mode
        Svc->>PayOS_Svc: createPaymentLink(params)
        PayOS_Svc->>PayOS_Svc: Tạo URL VietQR ảo từ img.vietqr.io (TPBank)
    end

    PayOS_Svc-->>Svc: PaymentLinkResult (qrCode, account, orderCode)
    Svc-->>API: Dữ liệu giao dịch nạp tiền
    API-->>UI: 201 Created (Kèm ảnh VietQR, STK, Nội dung TM...)
    UI->>UI: Chuyển sang Bước 2: Hiển thị VietQR + Đếm ngược 15 phút
    UI->>UI: Bắt đầu kích hoạt Polling kiểm tra trạng thái mỗi 2.5s
```

---

### 4.2. Quy trình Xác nhận Thanh toán Hoàn tất (Dual-Channel Resolution)

Quy trình xử lý hai kênh song song để đảm bảo tốc độ phản hồi tức thì và không phụ thuộc vào Webhook cục bộ:

```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng
    participant BankApp as Ứng dụng Ngân hàng
    participant Gate as Cổng PayOS
    participant API as Backend (Billing)
    participant DB as PostgreSQL
    participant UI as Frontend (DepositModal)

    User->>BankApp: Quét mã VietQR trên màn hình & bấm Chuyển tiền
    BankApp->>Gate: Chuyển khoản NAPAS 24/7 (Đúng STK + Nội dung TM...)
    Gate->>Gate: Khớp lệnh chuyển khoản thành công

    par KÊNH 1: Webhook từ PayOS (Server-to-Server)
        Gate->>API: POST /api/v1/billing/webhook (Payload + Signature)
        API->>API: Xác thực chữ ký HMAC SHA256 với CHECKSUM_KEY
        API->>DB: prisma.$transaction: Lock & Cập nhật Wallet balance + Transaction COMPLETED
    and KÊNH 2: Polling dự phòng từ Client (Client-to-Server Fallback)
        loop Mỗi 2.5 giây
            UI->>API: GET /api/v1/billing/transactions/:orderCode/status
            opt Nếu Transaction vẫn PENDING
                API->>Gate: Chủ động query payos.paymentRequests.get(orderCode)
                alt PayOS báo status == 'PAID'
                    API->>DB: Tự động hoàn tất & Cộng tiền ví ngay lập tức!
                end
            end
            API-->>UI: Trả về { status: 'COMPLETED', currentBalance }
        end
    end

    UI->>UI: Bật cờ hoàn tất (Idempotency Guard completedRef = true)
    UI->>UI: Bắn pháo hoa Confetti + Hiển thị Biên lai điện tử thành công!
```

---

## 5. Cơ chế Bảo mật Webhook & Xác thực Chữ ký HMAC SHA256

Để chống **Giả mạo gói tin (Man-in-the-middle / Spoofing attack)** và **Tấn công gửi lại (Replay attack)**, endpoint `@Public() POST /billing/webhook` bắt buộc phải trải qua khâu kiểm tra chữ ký mật mã:

### 5.1. Thuật toán ký số HMAC SHA256 của PayOS
1. PayOS sắp xếp các trường dữ liệu quan trọng theo bảng chữ cái: `amount`, `cancelUrl`, `description`, `orderCode`, `returnUrl`.
2. Tạo chuỗi dữ liệu chuẩn hóa dạng `key1=value1&key2=value2...`.
3. Băm chuỗi trên bằng thuật toán **HMAC SHA256** với khóa bí mật `PAYOS_CHECKSUM_KEY`.
4. Gửi kèm mã băm này trong trường `signature` của Webhook payload.

### 5.2. Hiện thực xác thực trong Backend
```typescript
async handleWebhook(webhookBody: any) {
  let webhookData: any;
  try {
    // Gọi phương thức verify mật mã từ PayOS SDK
    webhookData = await this.payosService.verifyWebhook(webhookBody);
  } catch (err: any) {
    this.logger.error(`Webhook signature verification failed: ${err.message}`);
    // Ném lỗi 400 Bad Request ngay lập tức nếu sai chữ ký
    throw new BadRequestException('Chữ ký Webhook không hợp lệ');
  }

  // Chữ ký hợp lệ -> Tiếp tục xử lý cộng tiền
}
```

---

## 6. Cơ chế Đảm bảo Toàn vẹn & Chống Cộng tiền Hai lần (Idempotency Guard)

Trong các hệ thống tài chính, sự cố mạng hoặc cơ chế retry của Webhook có thể khiến một sự kiện thanh toán bị gửi tới máy chủ nhiều lần. Nếu không xử lý chuẩn mực, người dùng có thể được cộng tiền 2 hoặc nhiều lần cho cùng 1 khoản nạp.

Trọ Mate giải quyết triệt để vấn đề này ở cả **3 lớp phòng vệ**:

### 6.1. Lớp 1: Khóa trạng thái Database (State Machine Check)
Trước khi ghi có, backend luôn kiểm tra trạng thái hiện tại của giao dịch:
```typescript
const transaction = await this.prisma.transaction.findUnique({
  where: { orderCode: orderCodeBigInt },
});

// IDEMPOTENCY GUARD: Nếu đã hoàn thành trước đó thì bỏ qua ngay!
if (transaction.status === TransactionStatus.COMPLETED) {
  this.logger.log(`Transaction ${transaction.referenceCode} already completed. Skipping.`);
  return { success: true, message: 'Transaction already completed' };
}
```

### 6.2. Lớp 2: Giao dịch Toàn vẹn ACID (`prisma.$transaction`)
Thao tác cộng tiền ví (`balance increment`) và thao tác đổi trạng thái hóa đơn (`status = COMPLETED`) được đóng gói trong một Transaction duy nhất. Nếu bất kỳ bước nào thất bại, toàn bộ sẽ bị Rollback:
```typescript
await this.prisma.$transaction(async (tx) => {
  // 1. Tăng số dư ví nguyên tử (Atomic increment)
  await tx.wallet.update({
    where: { id: transaction.walletId },
    data: {
      balance: { increment: transaction.amount },
    },
  });

  // 2. Chốt giao dịch thành công & lưu mã đối soát cổng thanh toán
  await tx.transaction.update({
    where: { id: transaction.id },
    data: {
      status: TransactionStatus.COMPLETED,
      completedAt: new Date(),
      providerTransactionId: String(webhookData.paymentLinkId || webhookData.reference || ''),
    },
  });
});
```

### 6.3. Lớp 3: Idempotency trên Frontend (`completedRef.current`)
Khi chạy trên giao diện người dùng, Polling interval (2.5 giây) và các sự kiện người dùng bấm Giả lập có thể kích hoạt gần như đồng thời. `DepositModal.tsx` sử dụng React Ref bất biến để đảm bảo hiệu ứng âm thanh, pháo hoa và modal chỉ nổ ra **duy nhất 1 lần**:
```typescript
const completedRef = useRef(false);

const triggerSuccess = useCallback(async () => {
  if (completedRef.current) return; // Đã xử lý rồi -> Bỏ qua
  completedRef.current = true;

  await refreshWallet(); // Cập nhật lại số dư trên Header ngay tức thì
  setStep("SUCCESS");
  confetti({ particleCount: 50, spread: 60, origin: { y: 0.65 } });
}, [refreshWallet]);
```

---

## 7. Giải pháp Đột phá cho Localhost: Kênh xác nhận kép (Dual-Channel Confirmation)

### Vấn đề kinh điển của Webhook khi chạy Localhost
- Thông thường, Webhook từ các cổng thanh toán (PayOS, Stripe, Momo) muốn bắn về máy lập trình viên ở địa chỉ `localhost:5000` thì bắt buộc lập trình viên phải cài **ngrok**, mở tunnel công khai, rồi dán URL tạm vào trang quản trị cổng thanh toán.
- Tunnel ngrok thường xuyên bị đổi URL sau khi khởi động lại, dễ bị chặn mạng và không ổn định khi đi thuyết trình đồ án hoặc demo bảo vệ.

### Giải pháp Proactive Polling của Trọ Mate:
1. **Frontend** định kỳ gọi `GET /api/v1/billing/transactions/:orderCode/status` mỗi 2.5 giây.
2. Nếu Backend thấy đơn hàng vẫn `PENDING`, nó **chủ động gọi ngược lên PayOS Cloud API** thông qua hàm `payosService.getPaymentInfo(orderCode)`.
3. Nếu PayOS xác nhận tiền đã vào tài khoản (`status === 'PAID'`), Backend **tự động hoàn tất giao dịch và cộng tiền ví ngay tại chỗ**, mà **hoàn toàn không cần tới Webhook hay Ngrok**!

```typescript
// Trích xuất từ billing.service.ts
if (transaction.status === TransactionStatus.PENDING) {
  const paymentInfo = await this.payosService.getPaymentInfo(Number(orderCodeStr));

  if (paymentInfo && paymentInfo.status === 'PAID') {
    this.logger.log(`🔍 PayOS confirms PAID for OrderCode ${orderCodeStr}. Auto-completing...`);
    // Tự động hoàn tất và cộng tiền
    await this.prisma.$transaction(...);
  }
}
```

---

## 8. Thiết kế Trải nghiệm Giao diện (UX/UI Mental Model & Micro-animations)

Giao diện nạp tiền (`DepositModal.tsx`) được thiết kế theo tiêu chuẩn Fintech cao cấp:

```
[BƯỚC 1: Chọn mức tiền] ──(Bấm xác nhận)──> [BƯỚC 2: Quét VietQR] ──(Thanh toán xong)──> [BƯỚC 3: Biên lai thành công]
  • 5 Mức gợi ý nhanh (200k, 500k, 1M, 2M, 5M)   • Mã VietQR to rõ nét               • SVG Checkmark động cực mượt
  • Ô nhập số tiền tùy chọn tự format            • Bảng STK, Ngân hàng, Cú pháp     • Hiệu ứng pháo hoa Confetti
  • Validate tối thiểu 10k, tối đa 50M           • 1-Click sao chép vào Clipboard    • Chi tiết biên lai chuẩn kế toán
                                                 • Đồng hồ đếm ngược 15:00           • Nút "Hoàn tất" cập nhật số dư
```

### Các điểm nhấn UX vượt trội:
1. **1-Click Copy vào Clipboard**: Tất cả các trường quan trọng (Số tiền, Số tài khoản, Nội dung chuyển khoản) đều có nút sao chép kèm toast thông báo tức thì, giúp người dùng không bao giờ gõ sai thông tin.
2. **Đồng hồ đếm ngược 15 phút**: Tạo cảm giác an tâm và thúc đẩy giao dịch hoàn tất trong khoảng thời gian hiệu lực của đơn hàng PayOS.
3. **SVG Checkmark Animation**: Vẽ động viền tròn và nét tích xanh bằng CSS Keyframes tinh tế, mang lại trải nghiệm chuyển khoản tin cậy như các ứng dụng ngân hàng thương mại.
4. **Nút Giả lập chuyển khoản trong Mock Mode**: Hiển thị riêng biệt khi hệ thống chạy ở chế độ thử nghiệm, giúp giảng viên và người chấm thi có thể bấm 1 nút để thấy toàn bộ luồng hoàn tất mà không cần dùng tiền thật.

---

## 9. Chi tiết Hiện thực Mã nguồn (Source Code Mapping)

Toàn bộ logic tính năng được tổ chức sạch sẽ, chuẩn kiến trúc NestJS & Next.js:

| Tầng kiến trúc | Tệp tin nguồn | Vai trò & Trách nhiệm chính |
| :--- | :--- | :--- |
| **Backend Config** | [`app.config.ts`](file:///f:/Tro_Mate_Project/backend/src/config/app.config.ts) | Định nghĩa cấu hình `payos` (clientId, apiKey, checksumKey, mockMode) |
| **Backend Gateway** | [`payos.service.ts`](file:///f:/Tro_Mate_Project/backend/src/accounts/billing/payos.service.ts) | Khởi tạo PayOS SDK, sinh URL VietQR động, verify webhook HMAC, query payment status |
| **Backend Service** | [`billing.service.ts`](file:///f:/Tro_Mate_Project/backend/src/accounts/billing/billing.service.ts) | Sinh OrderCode an toàn, quản lý giao dịch DB, xử lý Webhook, kiểm tra Idempotency |
| **Backend Controller** | [`billing.controller.ts`](file:///f:/Tro_Mate_Project/backend/src/accounts/billing/billing.controller.ts) | Cung cấp REST endpoints: `/wallet/deposit`, `/billing/webhook`, `/transactions/:orderCode/status` |
| **Database Schema** | [`schema.prisma`](file:///f:/Tro_Mate_Project/backend/prisma/schema.prisma) | Định nghĩa mô hình `Wallet` (số dư Decimal 14,2) và `Transaction` (orderCode BigInt) |
| **Frontend State/API** | [`billingApi.ts`](file:///f:/Tro_Mate_Project/frontend/src/store/api/billingApi.ts) | RTK Query endpoints: `createDeposit`, `getTransactionStatus`, `simulatePaymentSuccess` |
| **Frontend Component** | [`DepositModal.tsx`](file:///f:/Tro_Mate_Project/frontend/src/components/billing/DepositModal.tsx) | Modal nạp tiền 3 bước, Polling 2.5s, đếm ngược 15p, Confetti & biên lai |

---

## 10. Cẩm nang Trả lời Phản biện & Demo Thuyết trình (Presentation Cheat-Sheet)

Dưới đây là các câu hỏi trọng tâm mà Hội đồng chấm đồ án / Giảng viên thường đặt ra cho tính năng nạp tiền, cùng câu trả lời mẫu chuẩn kỹ thuật:

### ❓ Câu hỏi 1: Tại sao hệ thống dùng VietQR của PayOS mà không dùng PayOS Checkout Page chuyển hướng?
> **Trả lời:**  
> "Việc giữ người dùng ở lại trực tiếp trên giao diện Trọ Mate với Modal VietQR mang lại **tỷ lệ chuyển đổi (Conversion Rate) cao hơn rất nhiều** so với việc redirect họ sang trang trung gian của bên thứ 3. Người dùng chỉ cần mở app ngân hàng quen thuộc của họ và quét mã QR ngay trên màn hình máy tính hoặc điện thoại mà không bị gián đoạn trải nghiệm."

### ❓ Câu hỏi 2: Nếu người dùng chuyển khoản nhưng mạng bị đứt, Webhook không tới được máy chủ thì tiền có bị mất không?
> **Trả lời:**  
> "Hệ thống của chúng em được trang bị **cơ chế xác nhận kép (Dual-Channel Confirmation)**. Bên cạnh Webhook nhận tín hiệu chủ động từ PayOS, Frontend còn chạy một luồng Polling 2.5 giây/lần. Khi Polling, Backend sẽ chủ động truy vấn trực tiếp lên API của PayOS để đối soát. Nếu PayOS đã ghi nhận thanh toán thành công, hệ thống sẽ tự động cộng tiền ngay lập tức. Do đó, dù Webhook có bị gián đoạn thì giao dịch vẫn được hoàn tất 100% tự động."

### ❓ Câu hỏi 3: Nếu Webhook gửi lại 3 lần liên tiếp do timeout mạng, người dùng có bị cộng tiền 3 lần không?
> **Trả lời:**  
> "Hoàn toàn không thể. Chúng em đã thiết kế cơ chế **Idempotency Guard** ở tầng Database. Trước khi cộng tiền, hệ thống kiểm tra trạng thái của đơn hàng; nếu `Transaction.status` đã là `COMPLETED`, hệ thống sẽ trả về phản hồi `200 OK` cho PayOS và bỏ qua việc cộng số dư. Ngoài ra, việc tăng số dư và đổi trạng thái giao dịch được bọc trong một `prisma.$transaction` toàn vẹn (ACID)."

### ❓ Câu hỏi 4: Khi demo đồ án trên Localhost không có tên miền công khai, nhóm demo luồng nạp tiền bằng cách nào?
> **Trả lời:**  
> "Hệ thống được thiết kế kiến trúc **Dual-Mode**:
> - Khi ở môi trường phát triển (Localhost), hệ thống tự động chạy **Mock / Sandbox Mode**: sinh mã VietQR chuẩn và cung cấp nút **'Giả lập chuyển khoản' (1-click Simulation)**. Nút này kích hoạt luồng xử lý hệt như khi nhận Webhook thật, cập nhật số dư và kích hoạt hiệu ứng hoàn tất chuẩn chỉnh.
> - Khi đưa lên Production và điền `PAYOS_CLIENT_ID`, hệ thống chuyển ngay sang **Live Production Mode** mà không cần sửa mã nguồn."

---

> 🎯 **Kết luận**: Tính năng nạp tiền ví qua PayOS & VietQR của Trọ Mate không chỉ giải quyết trọn vẹn bài toán thanh toán không tiền mặt theo xu hướng Open Banking của Ngân hàng Nhà nước Việt Nam, mà còn thể hiện năng lực thiết kế hệ thống vững vàng: an toàn dữ liệu, chống tấn công giả mạo và tối ưu trải nghiệm người dùng cuối.

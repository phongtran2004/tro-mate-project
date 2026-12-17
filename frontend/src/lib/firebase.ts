import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Check if Firebase Client SDK has valid credentials
export const isFirebaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
);

// Initialize Firebase App singleton safely
export const firebaseApp = !getApps().length && isFirebaseConfigured
  ? initializeApp(firebaseConfig)
  : getApps().length
  ? getApp()
  : null;

export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
    confirmationResult?: ConfirmationResult;
  }
}

/**
 * Format Vietnam phone number to E.164 (+84...) format required by Firebase SMS gateway
 */
export function formatToE164(phone: string): string {
  const cleaned = phone.replace(/[\s.-]/g, "");
  if (cleaned.startsWith("0")) {
    return "+84" + cleaned.slice(1);
  }
  if (cleaned.startsWith("+")) {
    return cleaned;
  }
  return "+84" + cleaned;
}

/**
 * Chuyển đổi mã lỗi kỹ thuật từ Firebase/Hệ thống sang tiếng Việt thân thiện, không dùng thuật ngữ chuyên ngành
 */
export function getFriendlyAuthErrorMessage(err: any): string {
  if (!err) return "Có lỗi xảy ra, vui lòng thử lại!";

  // Nếu là thông báo tiếng Việt từ Backend API
  if (err?.data?.message && typeof err.data.message === "string") {
    return err.data.message;
  }

  const raw = (
    err?.code ||
    err?.message ||
    (typeof err === "string" ? err : "")
  ).toLowerCase();

  if (raw.includes("recaptcha") || raw.includes("already been rendered")) {
    return "Hệ thống đang chuẩn bị kết nối, vui lòng bấm gửi lại sau 2 giây!";
  }
  if (raw.includes("captcha-check-failed") || raw.includes("invalid-app-credential")) {
    return "Không xác minh được trình duyệt. Vui lòng tải lại trang (F5), tắt trình chặn quảng cáo nếu có, rồi thử lại!";
  }
  if (raw.includes("error-code:-39") || raw.includes("operation-not-allowed")) {
    return "Nhà mạng tạm thời chưa nhận được tin nhắn tới số này. Vui lòng thử lại sau ít phút hoặc dùng số khác!";
  }
  if (raw.includes("too-many-requests") || raw.includes("quota-exceeded")) {
    return "Bạn đã yêu cầu gửi mã quá nhiều lần. Vui lòng đợi ít phút trước khi thử lại!";
  }
  if (raw.includes("invalid-phone-number") || raw.includes("missing-phone-number")) {
    return "Số điện thoại không đúng định dạng di động Việt Nam. Vui lòng kiểm tra lại!";
  }
  if (raw.includes("invalid-verification-code")) {
    return "Mã xác thực không chính xác. Vui lòng kiểm tra lại tin nhắn SMS!";
  }
  if (raw.includes("code-expired") || raw.includes("session-expired")) {
    return "Mã xác thực đã hết hiệu lực. Vui lòng bấm 'Gửi lại mã'!";
  }
  if (raw.includes("billing-not-enabled") || raw.includes("project-not-found")) {
    return "Hệ thống gửi tin nhắn SMS đang tạm gián đoạn. Vui lòng thử lại sau ít phút!";
  }
  if (raw.includes("network-request-failed") || raw.includes("network") || raw.includes("timeout")) {
    return "Đường truyền mạng không ổn định. Vui lòng kiểm tra kết nối internet!";
  }
  if (raw.includes("popup-closed") || raw.includes("cancelled")) {
    return "Cửa sổ xác thực đã được đóng. Vui lòng thử lại!";
  }
  if (raw.includes("user-disabled") || raw.includes("user-not-found")) {
    return "Tài khoản không tồn tại hoặc đã bị tạm khóa. Vui lòng liên hệ hỗ trợ!";
  }

  // Tuyệt đối không hiển thị tiếng Anh kỹ thuật thô cho người dùng phổ thông; ghi mã lỗi vào console để tra cứu
  console.warn("[auth] Mã lỗi chưa được phân loại:", err?.code || err?.message || err);
  return "Không thể gửi mã xác thực lúc này. Vui lòng thử lại sau ít phút!";
}

/**
 * Send real SMS OTP to mobile phone via Firebase Phone Authentication (Google Telecom Infrastructure)
 */
export async function sendFirebasePhoneOtp(
  phoneNumber: string,
  _containerId?: string
): Promise<ConfirmationResult> {
  if (!firebaseAuth) {
    throw new Error(
      "Dịch vụ xác thực qua SMS chưa sẵn sàng. Vui lòng thử lại sau ít phút!"
    );
  }

  const formattedPhone = formatToE164(phoneNumber);

  // 1. Dọn dẹp verifier cũ một cách an toàn
  if (window.recaptchaVerifier) {
    try {
      window.recaptchaVerifier.clear();
    } catch (e) {
      // bỏ qua lỗi clear nếu verifier đã bị hủy
    }
    window.recaptchaVerifier = undefined;
  }

  // 2. Sử dụng một host container độc lập ngoài cây React DOM để tránh lỗi NotFoundError khi unmount/logout
  if (typeof document !== "undefined") {
    let host = document.getElementById("__tromate_recaptcha_host__");
    if (!host) {
      host = document.createElement("div");
      host.id = "__tromate_recaptcha_host__";
      host.style.position = "fixed";
      host.style.bottom = "0";
      host.style.right = "0";
      host.style.zIndex = "999999";
      document.body.appendChild(host);
    }
    // Xóa sạch phần tử bên trong host mà không đụng chạm đến bất kỳ node nào của React
    host.innerHTML = "";

    // 3. Tạo một target DOM mới tinh bên trong host container
    const freshTarget = document.createElement("div");
    freshTarget.id = `recaptcha-target-${Date.now()}`;
    host.appendChild(freshTarget);

    // 4. Khởi tạo RecaptchaVerifier với target mới
    const verifier = new RecaptchaVerifier(firebaseAuth, freshTarget, {
      size: "invisible",
      callback: () => {
        // reCAPTCHA solved
      },
      "expired-callback": () => {
        if (window.recaptchaVerifier) {
          try {
            window.recaptchaVerifier.clear();
          } catch (e) {}
          window.recaptchaVerifier = undefined;
        }
      },
    });

    window.recaptchaVerifier = verifier;
  }

  if (!window.recaptchaVerifier) {
    throw new Error("Không thể khởi tạo phiên xác thực bảo mật.");
  }

  const confirmation = await signInWithPhoneNumber(
    firebaseAuth,
    formattedPhone,
    window.recaptchaVerifier
  );

  window.confirmationResult = confirmation;
  return confirmation;
}

/**
 * Confirm 6-digit SMS OTP received on physical phone
 */
export async function confirmFirebasePhoneOtp(
  otpCode: string,
  customConfirmation?: ConfirmationResult
): Promise<{ success: boolean; idToken?: string; user?: any }> {
  const confirmation = customConfirmation || window.confirmationResult;

  if (!confirmation) {
    throw new Error("Không tìm thấy phiên xác thực OTP của Firebase!");
  }

  const userCredential = await confirmation.confirm(otpCode);
  const idToken = await userCredential.user.getIdToken();

  return {
    success: true,
    idToken,
    user: userCredential.user,
  };
}

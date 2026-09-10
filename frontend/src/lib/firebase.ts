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
 * Send real SMS OTP to mobile phone via Firebase Phone Authentication (Google Telecom Infrastructure)
 */
export async function sendFirebasePhoneOtp(
  phoneNumber: string,
  containerId: string = "recaptcha-container"
): Promise<ConfirmationResult> {
  if (!firebaseAuth) {
    throw new Error(
      "Firebase chưa được cấu hình! Vui lòng thêm NEXT_PUBLIC_FIREBASE_API_KEY trong file frontend/.env.local."
    );
  }

  const formattedPhone = formatToE164(phoneNumber);

  // Setup invisible reCAPTCHA verifier
  if (!window.recaptchaVerifier) {
    window.recaptchaVerifier = new RecaptchaVerifier(firebaseAuth, containerId, {
      size: "invisible",
      callback: () => {
        // reCAPTCHA solved - will proceed with phone submit
      },
      "expired-callback": () => {
        if (window.recaptchaVerifier) {
          window.recaptchaVerifier.clear();
          window.recaptchaVerifier = undefined;
        }
      },
    });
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

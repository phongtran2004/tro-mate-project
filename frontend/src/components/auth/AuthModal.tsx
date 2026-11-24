"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

// Lưu Google access_token để revoke khi logout, tránh Google cache token cũ
let _lastGoogleAccessToken: string | null = null;
export function getLastGoogleAccessToken() { return _lastGoogleAccessToken; }
export function clearLastGoogleAccessToken() { _lastGoogleAccessToken = null; }

import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import { Lock, Eye, EyeOff, User, Phone, Mail, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useLoginMutation,
  useSendRegisterOtpMutation,
  useGoogleLoginMutation,
} from "@/store/api/authApi";
import { OTPModal } from "./OTPModal";
import { ForgotPasswordModal } from "./ForgotPasswordModal";
import {
  isFirebaseConfigured,
  sendFirebasePhoneOtp,
  getFriendlyAuthErrorMessage,
} from "@/lib/firebase";

/**
 * THUẬT TOÁN ĐIỀU HƯỚNG PHÂN QUYỀN THÔNG MINH (ROLE-BASED ROUTING ALGORITHM)
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. Nếu là Quản trị viên (user.role === "ADMIN"):
 *    -> Tự động nhận diện và nhảy ngay sang Cổng Quản trị (/admin)
 * 2. Nếu là Người dùng thông thường (Chủ trọ, Khách thuê - user.role !== "ADMIN"):
 *    -> Luôn ở lại / vào Trang chủ ('/') để tìm kiếm phòng, xem tin tức
 *    -> Nếu người dùng thường đang đứng ở URL /admin (không có quyền) -> Đá ngay về Trang chủ ('/')
 */
export function handleRoleBasedNavigation(
  user: { role?: string; isLandlord?: boolean; fullName?: string },
  router: { push: (url: string) => void },
  currentPath: string = "/"
) {
  // THUẬT TOÁN BƯỚC 1: Nếu là Quản trị viên (ADMIN) -> Tự động nhảy sang trang Quản trị
  if (user?.role === "ADMIN") {
    toast.success("Xác thực quyền Quản trị viên thành công! Đang chuyển đến Cổng Quản trị...");
    router.push("/admin");
    return;
  }

  // THUẬT TOÁN BƯỚC 2: Người dùng thông thường (Chủ trọ / Khách thuê) -> Giữ nguyên Trang chủ
  toast.success(`Chào mừng ${user?.fullName || "bạn"} quay trở lại Trọ Mate!`);

  // Nếu đang ở URL /admin mà không phải ADMIN -> Đá ngay về Trang chủ
  if (currentPath.startsWith("/admin")) {
    router.push("/");
  }
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "LOGIN" | "REGISTER";
}

export function AuthModal({
  isOpen,
  onClose,
  initialTab = "LOGIN",
}: AuthModalProps) {
  const router = useRouter();
  const { login: setAuthSession } = useAuth();
  const [tab, setTab] = useState<"LOGIN" | "REGISTER">(initialTab);

  // Login form state
  const [phoneOrEmail, setPhoneOrEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Register form state
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(true);

  // OTP modal state
  const [isOtpOpen, setIsOtpOpen] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [isSubmittingRegister, setIsSubmittingRegister] = useState(false);
  // Ngăn user click Google nhiều lần liên tiếp (gây FedCM AbortError)
  const [isGooglePending, setIsGooglePending] = useState(false);

  // Mỗi lần mở modal là một phiên đăng nhập mới: không giữ lại thông tin
  // của tài khoản trước đó, đặc biệt sau khi người dùng đăng xuất.
  useEffect(() => {
    if (!isOpen) return;
    setPhoneOrEmail("");
    setLoginPassword("");
    setShowPassword(false);
    setRegFullName("");
    setRegEmail("");
    setRegPhone("");
    setRegPassword("");
    setAgreeTerms(true);
    setIsOtpOpen(false);
    setIsForgotOpen(false);
    setIsSubmittingRegister(false);
  }, [isOpen]);

  // RTK Query Mutations
  const [loginMutation, { isLoading: isLoggingIn }] = useLoginMutation();
  const [sendRegisterOtpMutation, { isLoading: isSendingOtp }] =
    useSendRegisterOtpMutation();
  const [googleLoginMutation, { isLoading: isGoogleLoggingIn }] =
    useGoogleLoginMutation();

  const isLoading =
    isLoggingIn || isSendingOtp || isGoogleLoggingIn || isSubmittingRegister || isGooglePending;

  // Sync tab with initialTab whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [initialTab, isOpen]);

  const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const isLoginFormValid =
    phoneOrEmail.trim().length > 0 && loginPassword.trim().length >= 6;

  const isRegisterFormValid =
    regFullName.trim().length >= 2 &&
    emailRegex.test(regEmail.trim()) &&
    phoneRegex.test(regPhone.trim()) &&
    regPassword.length >= 8 &&
    agreeTerms;

  // Thông báo lỗi ngay dưới từng ô (nút "Đăng ký" bị khóa khi biểu mẫu chưa hợp lệ,
  // nên người dùng cần biết ô nào chưa đạt yêu cầu)
  const regErrors = {
    name:
      regFullName.length > 0 && regFullName.trim().length < 2
        ? "Họ và tên phải có tối thiểu 2 ký tự"
        : "",
    email:
      regEmail.trim().length > 0 && !emailRegex.test(regEmail.trim())
        ? "Địa chỉ email không hợp lệ"
        : "",
    phone:
      regPhone.trim().length > 0 && !phoneRegex.test(regPhone.trim())
        ? "Số điện thoại không đúng định dạng di động Việt Nam (10 số, đầu 03, 05, 07, 08, 09)"
        : "",
    password:
      regPassword.length > 0 && regPassword.length < 8
        ? "Mật khẩu phải có độ dài tối thiểu 8 ký tự"
        : "",
  };
  const regInputClass = (hasError: boolean) =>
    `w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm font-medium bg-white border ${
      hasError ? "border-red-400" : "border-slate-300"
    } rounded-xl focus:border-[#e03c31] focus:ring-1 focus:ring-red-100 outline-none transition-all placeholder:text-slate-400 text-slate-900`;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneOrEmail.trim()) {
      toast.error("Vui lòng nhập số điện thoại hoặc email!");
      return;
    }
    if (!loginPassword.trim()) {
      toast.error("Vui lòng nhập mật khẩu!");
      return;
    }

    try {
      const res = await loginMutation({
        identifier: phoneOrEmail.trim(),
        password: loginPassword,
      }).unwrap();

      if (res?.data) {
        setAuthSession(
          res.data.user,
          res.data.accessToken,
          res.data.refreshToken
        );

        const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
        handleRoleBasedNavigation(res.data.user, router, currentPath);
        onClose();
      }
    } catch (err: any) {
      const errMsg =
        err?.data?.message ||
        "Thông tin tài khoản hoặc mật khẩu không chính xác!";
      toast.error(errMsg);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regFullName.trim().length < 2) {
      toast.error("Vui lòng nhập đầy đủ họ và tên (tối thiểu 2 ký tự)!");
      return;
    }
    if (!emailRegex.test(regEmail.trim())) {
      toast.error("Vui lòng nhập địa chỉ email hợp lệ!");
      return;
    }
    if (!phoneRegex.test(regPhone.trim())) {
      toast.error("Số điện thoại không đúng định dạng di động Việt Nam (10 số, đầu 03, 05, 07, 08, 09)!");
      return;
    }
    if (regPassword.length < 8) {
      toast.error("Mật khẩu phải có độ dài tối thiểu 8 ký tự!");
      return;
    }
    if (!agreeTerms) {
      toast.error("Vui lòng đồng ý với điều khoản sử dụng!");
      return;
    }

    setIsSubmittingRegister(true);
    try {
      // 1. ALWAYS pre-validate ALL fields (name, email, phone, password) with backend BEFORE sending OTP
      await sendRegisterOtpMutation({
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        phoneNumber: regPhone.trim(),
        password: regPassword,
      }).unwrap();

      // 2. Dispatch real SMS via Firebase Phone Auth to carrier network
      await sendFirebasePhoneOtp(regPhone.trim());

      toast.success("Mã xác thực đã được gửi về số điện thoại qua tin nhắn SMS!");
      setIsOtpOpen(true);
    } catch (err: any) {
      toast.error(getFriendlyAuthErrorMessage(err));
    } finally {
      setIsSubmittingRegister(false);
    }
  };

  // Real Google Sign-In via Google Identity Services / OAuth2
  const handleGoogleLogin = () => {
    if (isGooglePending) return; // guard chống double-click

    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      console.error(
        "Chưa cấu hình Google Client ID (NEXT_PUBLIC_GOOGLE_CLIENT_ID trong frontend/.env.local)"
      );
      toast.error(
        "Tính năng đăng nhập bằng Google tạm thời chưa khả dụng. Vui lòng thử lại sau ít phút!"
      );
      return;
    }

    if (typeof window === "undefined") return;

    const google = (window as any).google;
    if (!google?.accounts) {
      toast.error("Dịch vụ đăng nhập Google đang khởi tạo. Vui lòng tải lại trang hoặc thử lại sau giây lát!");
      return;
    }

    // Ưu tiên dùng Google OAuth2 Code/Token flow (client.requestAccessToken)
    // → Ổn định trên localhost, không bị lỗi FedCM "Check your internet connection"
    // Google One Tap (FedCM) không đáng tin trên localhost nên để làm fallback
    if (google.accounts.oauth2) {
      setIsGooglePending(true);

      // Safety timeout: nếu popup đóng mà không fire callback sau 5 phút → tự unlock
      // Cần thiết vì khi Google 500 trên consent page, callback có thể không bao giờ được gọi
      const pendingTimeoutId = setTimeout(() => {
        setIsGooglePending(false);
      }, 5 * 60 * 1000);

      const releasePending = () => {
        clearTimeout(pendingTimeoutId);
        setIsGooglePending(false);
      };

      const client = google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "email profile",
        // error_callback: xử lý khi popup đóng do lỗi (Google 500, popup bị chặn, v.v.)
        // Không có cái này → isGooglePending stuck mãi khi Google consent page trả 500
        error_callback: (error: any) => {
          releasePending();
          if (error?.type === "popup_failed_to_open") {
            toast.error(
              "Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng cho phép mở cửa sổ mới và thử lại!"
            );
          } else if (error?.type === "popup_closed") {
            // User tự đóng popup → không cần toast, chỉ unlock button
          } else {
            toast.error(
              "Đăng nhập bằng tài khoản Google gặp sự cố. Vui lòng thử lại sau ít phút!"
            );
          }
        },
        callback: async (tokenResponse: any) => {
          try {
            if (tokenResponse?.error) {
              if (tokenResponse.error !== "access_denied") {
                toast.error("Đăng nhập bằng tài khoản Google không thành công. Vui lòng thử lại!");
              }
              return;
            }
            if (tokenResponse?.access_token) {
              _lastGoogleAccessToken = tokenResponse.access_token;
              const res = await googleLoginMutation({
                idToken: tokenResponse.access_token,
              }).unwrap();
              if (res?.data) {
                setAuthSession(res.data.user, res.data.accessToken, res.data.refreshToken);

                const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
                handleRoleBasedNavigation(res.data.user, router, currentPath);
                onClose();
              }
            }
          } catch (err: any) {
            toast.error(
              (typeof err?.data?.message === "string" && err.data.message) ||
                "Đăng nhập bằng tài khoản Google không thành công. Vui lòng thử lại sau ít phút!"
            );
          } finally {
            releasePending();
          }
        },
      });

      try {
        client.requestAccessToken();
      } catch (err) {
        console.error("Google OAuth2 requestAccessToken error:", err);
        setIsGooglePending(false);
        toast.error("Không thể mở cửa sổ đăng nhập Google. Vui lòng thử lại!");
      }
      return;
    }

    // Fallback: Google One Tap (chỉ dùng khi oauth2 không có sẵn)
    if (google.accounts.id) {
      setIsGooglePending(true);
      google.accounts.id.cancel();
      google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          try {
            if (!response?.credential) return;
            const res = await googleLoginMutation({ idToken: response.credential }).unwrap();
            if (res?.data) {
              setAuthSession(res.data.user, res.data.accessToken, res.data.refreshToken);
              const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
              handleRoleBasedNavigation(res.data.user, router, currentPath);
              onClose();
            }
          } catch (err: any) {
            toast.error(
              (typeof err?.data?.message === "string" && err.data.message) ||
                "Đăng nhập bằng tài khoản Google không thành công. Vui lòng thử lại sau ít phút!"
            );
          } finally {
            setIsGooglePending(false);
          }
        },
      });
      google.accounts.id.prompt((notification: any) => {
        if (
          notification.isNotDisplayed() ||
          notification.isSkippedMoment() ||
          notification.isDismissedMoment()
        ) {
          setIsGooglePending(false);
        }
      });
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen && !isOtpOpen}
        onClose={onClose}
        maxWidth="3xl"
        hideHeader={true}
        className="p-0 overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-2xl relative"
      >
        {/* Close Button Top Right - Exactly like image 1 & 2 */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-20 text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[500px]">
          {/* Left Side: Brand Illustration */}
          <div className="hidden md:flex md:col-span-5 flex-col justify-between p-8 bg-slate-50 border-r border-slate-100 relative select-none">
            <div>
              {/* Logo */}
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-lg overflow-hidden bg-white border border-slate-200 p-1 shrink-0">
                  <Image
                    src="/logo.jpg"
                    alt="Trọ Mate"
                    width={32}
                    height={32}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="font-extrabold text-[15px] tracking-tight leading-none">
                    <span className="text-[#165037]">Trọ</span>
                    <span className="text-[#ECA110] ml-0.5">Mate</span>
                  </span>
                  <span className="text-[8.5px] font-semibold text-slate-400 tracking-wider mt-0.5">
                    TÌM & QUẢN LÝ PHÒNG TRỌ
                  </span>
                </div>
              </div>

              {/* Slogan */}
              <h3 className="text-2xl font-bold text-slate-800 leading-snug tracking-tight">
                Tìm phòng trọ<br />
                <span className="text-[#165037]">Trọ</span>{" "}
                <span className="text-[#ECA110]">Mate</span><br />
                dẫn lối
              </h3>
            </div>

            {/* Building Isometric Illustration */}
            <div className="relative w-full h-44 mt-4 flex items-end justify-center">
              <svg viewBox="0 0 300 200" className="w-full h-full" fill="none">
                <ellipse cx="60" cy="150" rx="35" ry="12" fill="#E2E8F0" opacity="0.6" />
                <ellipse cx="230" cy="160" rx="45" ry="15" fill="#E2E8F0" opacity="0.6" />
                <path d="M20 185C60 180 240 180 280 185" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="4 4" />
                <rect x="55" y="65" width="80" height="120" rx="4" fill="#334155" />
                <polygon points="55,65 95,40 135,65" fill="#e03c31" />
                <rect x="65" y="75" width="18" height="14" rx="2" fill="#94A3B8" />
                <rect x="95" y="75" width="18" height="14" rx="2" fill="#FEF08A" />
                <rect x="65" y="100" width="18" height="14" rx="2" fill="#FEF08A" />
                <rect x="95" y="100" width="18" height="14" rx="2" fill="#94A3B8" />
                <rect x="65" y="125" width="18" height="14" rx="2" fill="#94A3B8" />
                <rect x="95" y="125" width="18" height="14" rx="2" fill="#FEF08A" />
                <rect x="65" y="150" width="18" height="14" rx="2" fill="#FEF08A" />
                <rect x="95" y="150" width="18" height="14" rx="2" fill="#94A3B8" />
                <rect x="120" y="45" width="115" height="140" rx="6" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="2" />
                <polygon points="120,45 177,25 235,45" fill="#f87171" />
                <rect x="135" y="60" width="35" height="18" rx="2" fill="#93C5FD" />
                <rect x="180" y="60" width="35" height="18" rx="2" fill="#FDE047" />
                <rect x="135" y="90" width="35" height="18" rx="2" fill="#FDE047" />
                <rect x="180" y="90" width="35" height="18" rx="2" fill="#93C5FD" />
                <rect x="135" y="120" width="35" height="18" rx="2" fill="#93C5FD" />
                <rect x="180" y="120" width="35" height="18" rx="2" fill="#FDE047" />
                <rect x="160" y="155" width="30" height="30" rx="3" fill="#1E293B" />
                <rect x="164" y="160" width="10" height="25" fill="#38BDF8" opacity="0.8" />
                <rect x="176" y="160" width="10" height="25" fill="#38BDF8" opacity="0.8" />
                <circle cx="45" cy="165" r="14" fill="#10B981" />
                <rect x="43" y="165" width="4" height="20" fill="#78350F" />
                <circle cx="250" cy="160" r="18" fill="#059669" />
                <rect x="248" y="160" width="4" height="25" fill="#78350F" />
              </svg>
            </div>
          </div>

          {/* Right Side: Form Content */}
          <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white">
            <div className="max-w-sm w-full mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center mb-6 tracking-tight">
                {tab === "LOGIN" ? "Đăng nhập" : "Đăng ký tài khoản"}
              </h2>

              {tab === "LOGIN" ? (
                /* LOGIN FORM - Matches User Image 1 */
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      placeholder="Số điện thoại hoặc email"
                      value={phoneOrEmail}
                      onChange={(e) => setPhoneOrEmail(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-3 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl focus:border-[#e03c31] focus:ring-1 focus:ring-red-100 outline-none transition-all placeholder:text-slate-400 text-slate-900"
                    />
                  </div>

                  <div>
                    <div className="relative">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full pl-10 pr-10 py-3 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl focus:border-[#e03c31] focus:ring-1 focus:ring-red-100 outline-none transition-all placeholder:text-slate-400 text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div className="text-right mt-2">
                      <button
                        type="button"
                        onClick={() => setIsForgotOpen(true)}
                        className="text-xs font-bold text-slate-900 underline hover:text-[#e03c31] cursor-pointer"
                      >
                        Quên mật khẩu?
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!isLoginFormValid || isLoading}
                    className={`w-full py-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs select-none flex items-center justify-center gap-2 ${isLoginFormValid
                        ? "bg-[#e03c31] hover:bg-[#c82b21] text-white shadow-red-200"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                  >
                    {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
                  </button>
                </form>
              ) : (
                /* REGISTER FORM - Matches User Image 2 */
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      placeholder="Họ và tên của bạn"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      className={regInputClass(!!regErrors.name)}
                    />
                  </div>
                  {regErrors.name && (
                    <p className="-mt-2 pl-1 text-[11px] text-red-600">{regErrors.name}</p>
                  )}

                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      placeholder="Địa chỉ Email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className={regInputClass(!!regErrors.email)}
                    />
                  </div>
                  {regErrors.email && (
                    <p className="-mt-2 pl-1 text-[11px] text-red-600">{regErrors.email}</p>
                  )}

                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="tel"
                      placeholder="Số điện thoại đăng ký"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className={regInputClass(!!regErrors.phone)}
                    />
                  </div>
                  {regErrors.phone && (
                    <p className="-mt-2 pl-1 text-[11px] text-red-600">{regErrors.phone}</p>
                  )}

                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type="password"
                      placeholder="Thiết lập mật khẩu (tối thiểu 8 ký tự)"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className={regInputClass(!!regErrors.password)}
                    />
                  </div>
                  {regErrors.password && (
                    <p className="-mt-2 pl-1 text-[11px] text-red-600">{regErrors.password}</p>
                  )}

                  <div className="flex items-start gap-2 pt-0.5">
                    <input
                      type="checkbox"
                      id="terms-check"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-[#e03c31] focus:ring-[#e03c31] border-slate-300 cursor-pointer"
                    />
                    <label
                      htmlFor="terms-check"
                      className="text-[11px] text-slate-600 leading-tight cursor-pointer select-none"
                    >
                      Bằng việc tiếp tục, bạn đồng ý với{" "}
                      <span className="font-semibold text-slate-900 underline">
                        Điều khoản sử dụng
                      </span>{" "}
                      và{" "}
                      <span className="font-semibold text-slate-900 underline">
                        Chính sách bảo mật
                      </span>{" "}
                      của Trọ Mate.
                    </label>
                  </div>

                  {/* Clean Register Button: Spinner on submit */}
                  <button
                    type="submit"
                    disabled={!isRegisterFormValid || isLoading}
                    className={`w-full py-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs select-none flex items-center justify-center gap-2 ${isRegisterFormValid && !isLoading
                        ? "bg-[#e03c31] hover:bg-[#c82b21] text-white shadow-red-200"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                  >
                    {isSubmittingRegister ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Đang gửi mã xác thực...</span>
                      </>
                    ) : (
                      "Đăng ký"
                    )}
                  </button>
                </form>
              )}

              {/* Social Divider */}
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <span className="relative px-3 bg-white text-xs text-slate-400 font-medium">
                  {tab === "LOGIN" ? "Hoặc đăng nhập với" : "Hoặc"}
                </span>
              </div>

              {/* Google Sign-in Round Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                  className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all shadow-xs ${isLoading
                      ? "opacity-50 cursor-not-allowed border-slate-200 bg-slate-50"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                    }`}
                  title="Đăng nhập bằng tài khoản Google"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                    />
                  </svg>
                </button>
              </div>

              {/* Bottom Switcher */}
              <p className="text-center text-xs text-slate-600 mt-6">
                {tab === "LOGIN"
                  ? "Bạn chưa có tài khoản? "
                  : "Bạn đã có tài khoản? "}
                <button
                  type="button"
                  onClick={() => setTab(tab === "LOGIN" ? "REGISTER" : "LOGIN")}
                  className="font-bold text-slate-900 underline hover:text-[#e03c31] cursor-pointer"
                >
                  {tab === "LOGIN" ? "Đăng ký" : "Đăng nhập"}
                </button>
              </p>
            </div>
          </div>
        </div>
      </Modal>

      <ForgotPasswordModal
        isOpen={isForgotOpen}
        onClose={() => setIsForgotOpen(false)}
        initialPhone={phoneOrEmail}
        onSuccess={(phoneNumber) => {
          setIsForgotOpen(false);
          setTab("LOGIN");
          setPhoneOrEmail(phoneNumber);
          setLoginPassword("");
        }}
      />

      {/* Modern Redesigned OTP Modal */}
      <OTPModal
        isOpen={isOtpOpen}
        onClose={() => setIsOtpOpen(false)}
        phoneNumber={regPhone}
        registrationData={{
          fullName: regFullName,
          email: regEmail,
          phoneNumber: regPhone,
          password: regPassword,
        }}
        onSuccess={() => {
          setIsOtpOpen(false);
          onClose();
        }}
      />
    </>
  );
}

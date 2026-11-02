"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import {
  Camera,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  QrCode,
  Smartphone,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Save,
  KeyRound,
  CreditCard,
  Loader2,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  Mail,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useInvoice } from "@/context/InvoiceContext";
import {
  useChangePasswordMutation,
  useSetPasswordMutation,
  useUpdateProfileMutation,
} from "@/store/api/authApi";
import { useLookupBankAccountMutation } from "@/store/api/billingApi";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { toast } from "sonner";
import { uploadImage } from "@/lib/cloudinary";
import { PhoneVerificationModal } from "@/components/dashboard/PhoneVerificationModal";

const POPULAR_BANKS = [
  { value: "MB", label: "MB Bank - Ngân hàng TMCP Quân Đội" },
  { value: "VCB", label: "Vietcombank - Ngoại thương Việt Nam" },
  { value: "TCB", label: "Techcombank - Kỹ Thương Việt Nam" },
  { value: "ICB", label: "VietinBank - Công Thương Việt Nam" },
  { value: "BIDV", label: "BIDV - Đầu tư & Phát triển Việt Nam" },
  { value: "ACB", label: "ACB - Á Châu" },
  { value: "VPB", label: "VPBank - Việt Nam Thịnh Vượng" },
  { value: "TPB", label: "TPBank - Tiên Phong" },
  { value: "STB", label: "Sacombank - Sài Gòn Thương Tín" },
  { value: "AGR", label: "Agribank - Nông nghiệp & PTNT Việt Nam" },
  { value: "HDB", label: "HDBank - Phát triển TP.HCM" },
  { value: "OCB", label: "OCB - Phương Đông" },
  { value: "SHB", label: "SHB - Sài Gòn - Hà Nội" },
  { value: "VIB", label: "VIB - Quốc tế Việt Nam" },
  { value: "MSB", label: "MSB - Hàng Hải Việt Nam" },
  { value: "LPB", label: "LPBank - Lộc Phát Việt Nam" },
  { value: "SEAB", label: "SeABank - Đông Nam Á" },
  { value: "NAB", label: "Nam A Bank - Nam Á" },
  { value: "SCB", label: "SCB - Sài Gòn" },
  { value: "BAB", label: "Bac A Bank - Bắc Á" },
  { value: "BVB", label: "BVBank - Bản Việt" },
  { value: "VAB", label: "VietABank - Việt Á" },
  { value: "KLB", label: "KienlongBank - Kiên Long" },
  { value: "ABB", label: "ABBANK - An Bình" },
  { value: "VIETBANK", label: "VietBank - Việt Nam Thương Tín" },
  { value: "PVCB", label: "PVcomBank - Đại Chúng Việt Nam" },
  { value: "PGB", label: "PGBank - Thịnh vượng và Phát triển" },
  { value: "BAOVIET", label: "BaoViet Bank - Bảo Việt" },
  { value: "SAIGONBANK", label: "Saigonbank - Sài Gòn Công Thương" },
  { value: "COOPBANK", label: "Co-opBank - Hợp tác xã Việt Nam" },
  { value: "SHINHAN", label: "Shinhan Bank - Shinhan Việt Nam" },
  { value: "WOORI", label: "Woori Bank - Woori Việt Nam" },
  { value: "TIMO", label: "Timo - Ngân hàng số Timo" },
  { value: "CAKE", label: "CAKE - Ngân hàng số Cake by VPBank" },
  { value: "UBANK", label: "Ubank - Ngân hàng số Ubank by VPBank" },
];

export default function AccountSettingsPage() {
  const { user, updateProfile } = useAuth();
  const { updateBankConfig } = useInvoice();

  const [saveProfile, { isLoading: isSavingProfile }] = useUpdateProfileMutation();
  const [changePassword, { isLoading: isChangingPassword }] = useChangePasswordMutation();
  const [setPassword, { isLoading: isSettingPassword }] = useSetPasswordMutation();
  const [lookupBankAccount, { isLoading: isLookingUp }] = useLookupBankAccountMutation();

  const [activeTab, setActiveTab] = useState<"PROFILE" | "SECURITY">("PROFILE");

  // Profile Form State
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [taxCode, setTaxCode] = useState(user?.taxCode || "");
  const [phone, setPhone] = useState(user?.phoneNumber || "");
  const [email, setEmail] = useState(user?.email || "");
  const [invoiceName, setInvoiceName] = useState(user?.invoiceName || user?.fullName || "");
  const [invoiceEmail, setInvoiceEmail] = useState(user?.invoiceEmail || user?.email || "");
  const [companyName, setCompanyName] = useState(user?.companyName || "");
  const [avatar, setAvatar] = useState(user?.avatarUrl || "");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Phone Verification Modal State
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [phoneModalMode, setPhoneModalMode] = useState<"ADD" | "CHANGE">("CHANGE");

  // Email Change Modal State
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [emailChangeError, setEmailChangeError] = useState<string | null>(null);
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);

  // Bank Form State (Chỉ lấy từ database của user hiện tại, bắt buộc xác thực trước khi lưu)
  const [bankId, setBankId] = useState(user?.bankCode || "MB");
  const [accountNumber, setAccountNumber] = useState(user?.bankAccountNumber || "");
  const [accountHolderName, setAccountHolderName] = useState(
    user?.bankAccountHolder || ""
  );
  const [autoQrEnabled, setAutoQrEnabled] = useState(user?.bankAutoQr ?? true);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const [isLookupVerified, setIsLookupVerified] = useState(Boolean(user?.bankAccountNumber));
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isDebouncing, setIsDebouncing] = useState(false);

  const isCheckingAccount = isDebouncing || isLookingUp;

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // 2FA Security State
  const [twoFactorAuth, setTwoFactorAuth] = useState(true);

  const verifiedAccountRef = React.useRef<{
    bankId: string;
    accountNumber: string;
    holderName: string;
  } | null>(null);
  const initialSyncedUserId = React.useRef<string | null>(null);

  // Sync state when authenticated user data is fetched (chỉ sync 1 lần ban đầu theo userId)
  React.useEffect(() => {
    if (user && initialSyncedUserId.current !== user.id) {
      initialSyncedUserId.current = user.id;
      setFullName(user.fullName || "");
      setTaxCode(user.taxCode || "");
      setPhone(user.phoneNumber || "");
      setEmail(user.email || "");
      setInvoiceName(user.invoiceName || user.fullName || "");
      setInvoiceEmail(user.invoiceEmail || user.email || "");
      setCompanyName(user.companyName || "");
      setAvatar(user.avatarUrl || "");

      const initialBankCode = user.bankCode || "MB";
      setBankId(initialBankCode);
      const hasValidDbBank = Boolean(
        user.bankAccountNumber &&
        user.bankAccountNumber.trim().length >= 6 &&
        user.bankAccountHolder &&
        user.bankAccountHolder.trim().length >= 2
      );
      const initialAcc = hasValidDbBank ? user.bankAccountNumber || "" : "";
      const initialHolder = hasValidDbBank ? user.bankAccountHolder || "" : "";
      setAccountNumber(initialAcc);
      setAccountHolderName(initialHolder);
      setIsLookupVerified(hasValidDbBank);
      setLookupError(null);
      setAutoQrEnabled(user.bankAutoQr ?? true);

      if (hasValidDbBank) {
        verifiedAccountRef.current = {
          bankId: initialBankCode,
          accountNumber: initialAcc,
          holderName: initialHolder,
        };
      }
    }
  }, [user]);

  // Kiểm tra trạng thái xác thực SĐT và Mật khẩu (Smart Auth)
  const isPhoneVerified = Boolean(
    user?.phoneVerified || user?.isPhoneVerified || user?.hasVerifiedPhone || user?.phoneNumber
  );
  const hasPassword =
    user?.hasPassword !== undefined ? Boolean(user.hasPassword) : true;

  // ═══════════════════════════════════════════════════════════
  // Ý TƯỞNG 1.3: TÍNH ĐIỂM HOÀN THIỆN HỒ SƠ & CẤP ĐỘ TÍN NHIỆM
  // ═══════════════════════════════════════════════════════════
  const trustMetrics = useMemo(() => {
    let score = 0;
    const checks = {
      basicInfo: false,
      phoneVerified: false,
      bankConfigured: false,
    };

    // 1. Thông tin cơ bản: Có họ tên và email (+30 điểm)
    if (user?.fullName && user?.email) {
      score += 30;
      checks.basicInfo = true;
    }

    // 2. Xác thực SĐT qua OTP (+40 điểm) -> Đạt nhãn Đã xác thực
    if (isPhoneVerified) {
      score += 40;
      checks.phoneVerified = true;
    }

    // 3. Cấu hình VietQR Napas247 (+30 điểm) -> Đạt Chủ nhà tin cậy (Chỉ tính khi đã lưu vào hệ thống)
    if (Boolean(user?.bankAccountNumber?.trim())) {
      score += 30;
      checks.bankConfigured = true;
    }

    let levelLabel = "Cấp 1 — Khởi tạo";
    let levelBadge = "bg-slate-100 text-slate-700";
    if (score >= 100) {
      levelLabel = "Cấp 3 — Chủ nhà Tin cậy (100%)";
      levelBadge = "bg-emerald-100 text-emerald-800 border-emerald-300";
    } else if (score >= 70) {
      levelLabel = "Cấp 2 — Đã Xác Thực (70%)";
      levelBadge = "bg-blue-100 text-blue-800 border-blue-300";
    }

    return { score, checks, levelLabel, levelBadge };
  }, [user, isPhoneVerified, accountNumber]);

  // Calculate Password Strength
  const hasMinLen = newPassword.length >= 8;
  const hasUpperCase = /[A-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const strengthScore = [hasMinLen, hasUpperCase, hasNumber, hasSpecial].filter(Boolean).length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await saveProfile({
        fullName,
        avatarUrl: avatar || undefined,
      }).unwrap();
      updateProfile(response.data);
      toast.success("Đã cập nhật thông tin cá nhân thành công!");
    } catch {
      toast.error("Không thể cập nhật thông tin lúc này. Vui lòng thử lại.");
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Vui lòng chọn tệp hình ảnh hợp lệ.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện không được vượt quá 5MB.");
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const uploaded = await uploadImage(file, "tro-mate/avatars");
      setAvatar(uploaded.url);
      const response = await saveProfile({ avatarUrl: uploaded.url }).unwrap();
      updateProfile(response.data);
      toast.success("Đã cập nhật ảnh đại diện.");
    } catch (error: any) {
      toast.error(error?.message || "Không thể tải ảnh lên. Vui lòng thử lại.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmailInput.trim().toLowerCase();
    if (!cleanEmail) {
      setEmailChangeError("Vui lòng nhập địa chỉ email mới");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmailChangeError("Định dạng email không hợp lệ (ví dụ: example@domain.com)");
      return;
    }
    if (cleanEmail === (email || "").toLowerCase()) {
      setEmailChangeError("Email mới phải khác với email hiện tại");
      return;
    }

    setIsUpdatingEmail(true);
    setEmailChangeError(null);
    try {
      const response = await saveProfile({ email: cleanEmail }).unwrap();
      updateProfile(response.data);
      setEmail(cleanEmail);
      setIsEmailModalOpen(false);
      toast.success("Cập nhật địa chỉ email định danh thành công!");
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || "Không thể cập nhật email. Vui lòng thử lại.";
      setEmailChangeError(msg);
      toast.error(msg);
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  // Ý TƯỞNG 1.1: XỬ LÝ MẬT KHẨU THÔNG MINH (SMART AUTH)
  // ═══════════════════════════════════════════════════════════
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (hasPassword && !currentPassword) {
      toast.error("Vui lòng nhập mật khẩu hiện tại!");
      return;
    }
    if (hasPassword && currentPassword.length < 8) {
      toast.error("Mật khẩu hiện tại phải có tối thiểu 8 ký tự!");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Mật khẩu mới phải có tối thiểu 8 ký tự!");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp!");
      return;
    }

    try {
      if (!hasPassword) {
        // Tài khoản Google chưa có pass -> Gọi API thiết lập mật khẩu lần đầu
        await setPassword({ newPassword }).unwrap();
        updateProfile({ hasPassword: true });
        toast.success("Thiết lập mật khẩu mới thành công! Giờ bạn có thể đăng nhập bằng mật khẩu.");
      } else {
        // Tài khoản đã có pass -> Gọi API đổi mật khẩu thông thường
        await changePassword({ currentPassword, newPassword }).unwrap();
        toast.success("Đổi mật khẩu tài khoản thành công!");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      const rawMsg = error?.data?.message || error?.message;
      let displayMsg = "Không thể cập nhật mật khẩu. Vui lòng thử lại.";
      if (Array.isArray(rawMsg) && rawMsg.length > 0) {
        displayMsg = rawMsg[0];
      } else if (typeof rawMsg === "string") {
        displayMsg = rawMsg;
      }
      toast.error(displayMsg);
    }
  };

  const handleBankChange = (newBankId: string) => {
    setBankId(newBankId);
    if (
      verifiedAccountRef.current?.bankId !== newBankId ||
      verifiedAccountRef.current?.accountNumber !== accountNumber.trim()
    ) {
      setIsLookupVerified(false);
      setAccountHolderName("");
    } else {
      setIsLookupVerified(true);
      setAccountHolderName(verifiedAccountRef.current.holderName);
      setLookupError(null);
    }
  };

  const handleAccountNumberChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, "");
    setAccountNumber(clean);
    if (
      verifiedAccountRef.current?.accountNumber !== clean ||
      verifiedAccountRef.current?.bankId !== bankId
    ) {
      setIsLookupVerified(false);
      if (clean.length < 6) {
        setAccountHolderName("");
      }
    } else {
      setIsLookupVerified(true);
      setAccountHolderName(verifiedAccountRef.current.holderName);
      setLookupError(null);
    }
  };

  // Tự động kiểm tra và nhận diện STK thật/ảo liên tục khi người dùng nhập
  React.useEffect(() => {
    const cleanAccNo = accountNumber.trim();

    // 1. Nếu cặp (bankId, cleanAccNo) này ĐÃ ĐƯỢC XÁC THỰC THÀNH CÔNG -> giữ nguyên, không xóa, không gọi lại API
    if (
      verifiedAccountRef.current &&
      verifiedAccountRef.current.bankId === bankId &&
      verifiedAccountRef.current.accountNumber === cleanAccNo &&
      cleanAccNo.length >= 6
    ) {
      setIsLookupVerified(true);
      setAccountHolderName(verifiedAccountRef.current.holderName);
      setLookupError(null);
      setIsDebouncing(false);
      return;
    }

    // 2. Nếu trùng khớp với tài khoản DB của user
    if (
      cleanAccNo.length >= 6 &&
      user?.bankAccountNumber &&
      user.bankAccountNumber.length >= 6 &&
      user?.bankAccountHolder &&
      cleanAccNo === user.bankAccountNumber &&
      bankId === (user.bankCode || "MB")
    ) {
      verifiedAccountRef.current = {
        bankId,
        accountNumber: cleanAccNo,
        holderName: user.bankAccountHolder || "",
      };
      setIsLookupVerified(true);
      setLookupError(null);
      setAccountHolderName(user.bankAccountHolder || "");
      setIsDebouncing(false);
      return;
    }

    if (!cleanAccNo) {
      setIsLookupVerified(false);
      setLookupError(null);
      setAccountHolderName("");
      setIsDebouncing(false);
      return;
    }

    if (cleanAccNo.length < 6) {
      setIsLookupVerified(false);
      setLookupError("Số tài khoản ngân hàng phải có tối thiểu 6 chữ số");
      setAccountHolderName("");
      setIsDebouncing(false);
      return;
    }

    // Nhận diện STK ảo: Lặp lại 1 chữ số duy nhất
    if (/^(\d)\1+$/.test(cleanAccNo)) {
      setIsLookupVerified(false);
      setLookupError("Số tài khoản không hợp lệ (STK ảo gồm các số lặp lại)");
      setAccountHolderName("");
      setIsDebouncing(false);
      return;
    }

    // Nhận diện STK ảo: Dãy số tiến hoặc lùi liên tiếp
    const sequentialPatterns = [
      "0123456789",
      "123456789",
      "12345678",
      "123456",
      "987654321",
      "87654321",
    ];
    if (sequentialPatterns.some((p) => cleanAccNo.includes(p))) {
      setIsLookupVerified(false);
      setLookupError("Số tài khoản không hợp lệ (STK ảo dạng dãy số liên tiếp)");
      setAccountHolderName("");
      setIsDebouncing(false);
      return;
    }

    // Nhận diện STK ảo: Chỉ gồm 1 hoặc 2 chữ số khác nhau trong chuỗi dài
    if (new Set(cleanAccNo.split("")).size <= 2 && cleanAccNo.length >= 8) {
      setIsLookupVerified(false);
      setLookupError("Số tài khoản không hợp lệ (STK ảo nghi ngờ số rác)");
      setAccountHolderName("");
      setIsDebouncing(false);
      return;
    }

    // Thoả mãn các điều kiện định dạng ban đầu -> Tự động gọi API tra cứu (Debounce 450ms)
    setIsLookupVerified(false);
    setIsDebouncing(true);
    setLookupError(null);
    const timer = setTimeout(async () => {
      try {
        const res = await lookupBankAccount({
          bankCode: bankId,
          accountNumber: cleanAccNo,
        }).unwrap();

        if (res?.accountName) {
          const verifiedName = res.accountName.toUpperCase().trim();
          verifiedAccountRef.current = {
            bankId,
            accountNumber: cleanAccNo,
            holderName: verifiedName,
          };
          setAccountHolderName(verifiedName);
          setIsLookupVerified(true);
          setLookupError(null);
        } else {
          setIsLookupVerified(false);
          setAccountHolderName("");
          setLookupError("Không tìm thấy thông tin chủ tài khoản từ ngân hàng!");
        }
      } catch (err: any) {
        setIsLookupVerified(false);
        setAccountHolderName("");
        const errMsg =
          err?.data?.message ||
          "Số tài khoản không tồn tại hoặc không hợp lệ tại ngân hàng này!";
        setLookupError(errMsg);
      } finally {
        setIsDebouncing(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
    };
  }, [accountNumber, bankId, lookupBankAccount]);

  const handleSaveBankConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingBank || isCheckingAccount) {
      return;
    }
    if (!accountNumber.trim()) {
      toast.error("Vui lòng nhập số tài khoản ngân hàng!");
      return;
    }
    if (!isLookupVerified || !accountHolderName.trim()) {
      toast.error("Vui lòng nhập số tài khoản ngân hàng hợp lệ trước khi lưu!");
      return;
    }

    const bankObj = POPULAR_BANKS.find((b) => b.value === bankId);
    const bankName = bankObj?.label || bankId;
    const cleanHolder = accountHolderName.trim().toUpperCase();
    const cleanAccNo = accountNumber.trim();

    setIsSavingBank(true);
    try {
      const res = await saveProfile({
        bankCode: bankId,
        bankName,
        bankAccountNumber: cleanAccNo,
        bankAccountHolder: cleanHolder,
        bankAutoQr: autoQrEnabled,
      }).unwrap();

      if (res?.data) {
        updateProfile(res.data);
      }

      updateBankConfig({
        bankId,
        bankName,
        accountNumber: cleanAccNo,
        accountHolderName: cleanHolder,
        autoQrEnabled,
      });

      localStorage.setItem(
        "tromate_saved_bank_account",
        JSON.stringify({
          bankCode: bankId,
          bankName,
          accountNumber: cleanAccNo,
          accountHolderName: cleanHolder,
        })
      );

      toast.success(
        "Đã lưu tài khoản ngân hàng vào hệ thống! Bạn có thể sử dụng tài khoản này để rút tiền."
      );
    } catch (err: any) {
      toast.error(
        err?.data?.message || "Không thể lưu thông tin ngân hàng vào hệ thống. Vui lòng thử lại!"
      );
    } finally {
      setIsSavingBank(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Quản lý tài khoản
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Cập nhật hồ sơ cá nhân, xác minh bảo mật và cấu hình tài khoản ngân hàng nhận tiền
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          Ý TƯỞNG 1.3: THANH THƯỚC ĐO TÍN NHIỆM & HOÀN THIỆN HỒ SƠ
          ═══════════════════════════════════════════════════════════ */}
      <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Mức độ hoàn thiện hồ sơ: {trustMetrics.score}%
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${trustMetrics.levelBadge}`}
                >
                  {trustMetrics.levelLabel}
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Hồ sơ đạt 100% giúp tăng độ tin cậy và được ưu tiên đề xuất cho khách tìm phòng
              </p>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 via-blue-500 to-emerald-500"
            style={{ width: `${trustMetrics.score}%` }}
          />
        </div>

        {/* 3 Verification Checklist Items */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
          <div
            className={`p-2.5 rounded-lg border flex items-center gap-2 ${
              trustMetrics.checks.basicInfo
                ? "bg-emerald-50/60 border-emerald-200 text-emerald-800"
                : "bg-white border-slate-200 text-slate-500"
            }`}
          >
            {trustMetrics.checks.basicInfo ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-slate-300 shrink-0" />
            )}
            <span className="font-medium">1. Họ tên & Email</span>
          </div>

          <div
            className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
              trustMetrics.checks.phoneVerified
                ? "bg-emerald-50/60 border-emerald-200 text-emerald-800"
                : "bg-amber-50/60 border-amber-200 text-amber-800"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {trustMetrics.checks.phoneVerified ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span className="font-medium truncate">2. Xác thực SĐT qua OTP</span>
            </div>
            {!trustMetrics.checks.phoneVerified && (
              <button
                type="button"
                onClick={() => {
                  setPhoneModalMode("ADD");
                  setIsPhoneModalOpen(true);
                }}
                className="text-[11px] font-bold text-[#e03c31] hover:underline shrink-0"
              >
                Xác minh ngay
              </button>
            )}
          </div>

          <div
            className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
              trustMetrics.checks.bankConfigured
                ? "bg-emerald-50/60 border-emerald-200 text-emerald-800"
                : "bg-white border-slate-200 text-slate-500"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {trustMetrics.checks.bankConfigured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span className="font-medium truncate">3. Tài khoản VietQR nhận tiền</span>
            </div>
            {!trustMetrics.checks.bankConfigured && (
              <button
                type="button"
                onClick={() => setActiveTab("SECURITY")}
                className="text-[11px] font-bold text-[#e03c31] hover:underline shrink-0"
              >
                Cài đặt
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs sm:text-sm font-bold text-slate-500 gap-6">
        <button
          onClick={() => setActiveTab("PROFILE")}
          className={`pb-3 border-b-2 transition-colors cursor-pointer ${
            activeTab === "PROFILE"
              ? "border-[#e03c31] text-[#e03c31]"
              : "border-transparent hover:text-slate-900"
          }`}
        >
          Chỉnh sửa thông tin
        </button>
        <button
          onClick={() => setActiveTab("SECURITY")}
          className={`pb-3 border-b-2 transition-colors cursor-pointer ${
            activeTab === "SECURITY"
              ? "border-[#e03c31] text-[#e03c31]"
              : "border-transparent hover:text-slate-900"
          }`}
        >
          Cài đặt bảo mật & Ngân hàng
        </button>
      </div>

      {/* Tab 1: Profile Information */}
      {activeTab === "PROFILE" && (
        <form onSubmit={handleSaveProfile} className="space-y-6 animate-in fade-in duration-150 w-full">
          {/* Avatar Upload Card */}
          <div className="flex items-center gap-5 p-4 sm:p-5 bg-slate-50/80 rounded-xl border border-slate-200">
            <label
              htmlFor="avatar-upload"
              className="relative group cursor-pointer shrink-0"
              aria-label="Tải ảnh đại diện"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-slate-200 relative bg-slate-100 flex items-center justify-center text-slate-400 shadow-2xs">
                {avatar ? (
                  <Image src={avatar} alt={fullName} fill className="object-cover" />
                ) : (
                  <Camera className="w-7 h-7 text-slate-400" />
                )}
              </div>
              <div className="absolute inset-0 rounded-full bg-black/45 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold">
                <Camera className="w-4 h-4 mb-0.5" />
                <span>Tải ảnh</span>
              </div>
            </label>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                  {fullName || "Người dùng Trọ Mới"}
                </h4>
                <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0">
                  ✓ Đã xác thực
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Ảnh đại diện giúp khách thuê và đối tác nhận diện uy tín khi giao dịch
              </p>
              <label
                htmlFor="avatar-upload"
                className={`mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#e03c31] hover:underline cursor-pointer ${
                  isUploadingAvatar ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                {isUploadingAvatar ? "Đang tải ảnh lên..." : "Thay đổi ảnh đại diện"}
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={handleAvatarChange}
                disabled={isUploadingAvatar}
              />
            </div>
          </div>

          {/* Card 1: Thông tin cá nhân */}
          <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <div className="w-7 h-7 rounded-lg bg-red-100 text-[#e03c31] flex items-center justify-center">
                <Building2 className="w-3.5 h-3.5" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-wider">
                1. Thông tin cá nhân
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên hiển thị *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nhập họ và tên đầy đủ"
                  required
                  className="w-full text-xs font-medium px-3.5 py-2.5 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Vai trò trên hệ thống
                </label>
                <input
                  type="text"
                  value={user?.role === "LANDLORD" || user?.isLandlord ? "Chủ nhà / Đối tác cho thuê" : "Khách tìm trọ"}
                  disabled
                  className="w-full text-xs font-semibold px-3.5 py-2.5 bg-slate-100 rounded-lg border border-slate-200 text-slate-600 cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Thông tin liên hệ & Đăng nhập */}
          <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                <Smartphone className="w-3.5 h-3.5" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-wider">
                2. Thông tin liên hệ & Đăng nhập
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Số điện thoại chính */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Số điện thoại chính
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={phone || "Chưa có số điện thoại"}
                      disabled
                      className="w-full text-xs font-semibold px-3 py-2.5 bg-slate-100 rounded-lg border border-slate-200 text-slate-700 cursor-not-allowed"
                    />
                    {isPhoneVerified && (
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10.5px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        ✓ Đã xác thực
                      </span>
                    )}
                  </div>

                  {phone ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPhoneModalMode("CHANGE");
                        setIsPhoneModalOpen(true);
                      }}
                      className="text-xs shrink-0 border-slate-300 text-slate-700 hover:text-[#e03c31] hover:border-[#e03c31]"
                    >
                      Đổi số
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setPhoneModalMode("ADD");
                        setIsPhoneModalOpen(true);
                      }}
                      className="text-xs shrink-0 bg-[#e03c31] hover:bg-[#c82b21] font-bold"
                    >
                      Liên kết OTP
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {isPhoneVerified
                    ? "Số điện thoại bảo mật nhận mã OTP xác thực"
                    : "Xác thực số điện thoại để tăng độ uy tín tài khoản"}
                </p>
              </div>

              {/* Email liên hệ */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email định danh tài khoản
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="email"
                      value={email || "Chưa có email"}
                      disabled
                      className="w-full text-xs font-semibold px-3 py-2.5 bg-slate-100 rounded-lg border border-slate-200 text-slate-700 cursor-not-allowed"
                    />
                    {email && (
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10.5px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        ✓ Đã liên kết
                      </span>
                    )}
                  </div>

                  <Button
                    id="btn-open-email-modal"
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setNewEmailInput("");
                      setEmailChangeError(null);
                      setIsEmailModalOpen(true);
                    }}
                    className="text-xs shrink-0 border-slate-300 text-slate-700 hover:text-[#e03c31] hover:border-[#e03c31]"
                  >
                    Đổi email
                  </Button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Dùng để đăng nhập và nhận thông báo biến động số dư
                </p>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-1">
            <Button
              type="submit"
              disabled={isSavingProfile}
              variant="primary"
              size="md"
              className="bg-[#e03c31] hover:bg-[#c93228] font-bold px-6 text-xs shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4 mr-1.5" /> Lưu thay đổi hồ sơ
            </Button>
          </div>
        </form>
      )}

      {/* Tab 2: Security & Bank Settings */}
      {activeTab === "SECURITY" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-150">
          {/* CỘT TRÁI (6 Cột): Form Mật khẩu thông minh (Smart Auth) */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-200">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-[#e03c31] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {!hasPassword ? "Thiết lập mật khẩu đăng nhập lần đầu" : "Đổi mật khẩu tài khoản"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {!hasPassword
                      ? "Bạn đang đăng nhập bằng Google. Đặt mật khẩu riêng để bảo vệ tài khoản"
                      : "Nên đổi mật khẩu định kỳ 6 tháng một lần"}
                  </p>
                </div>
              </div>

              {!hasPassword && (
                <div className="mb-4 p-3 bg-blue-50/80 border border-blue-200 rounded-lg text-xs text-blue-800">
                  <p className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Tài khoản Google
                  </p>
                  <p className="text-[11px] text-blue-700 mt-0.5">
                    Sau khi thiết lập mật khẩu, bạn có thể đăng nhập bằng cả Google hoặc Email/SĐT + Mật khẩu.
                  </p>
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                {/* Mật khẩu hiện tại (CHỈ HIỂN THỊ KHI ĐÃ CÓ MẬT KHẨU) */}
                {hasPassword && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700">Mật khẩu hiện tại *</label>
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          toast.info("Vui lòng đăng xuất và chọn 'Quên mật khẩu' tại màn hình đăng nhập.");
                        }}
                        className="text-[11px] text-[#e03c31] font-semibold hover:underline"
                      >
                        Quên mật khẩu?
                      </a>
                    </div>
                    <div className="relative">
                      <input
                        type={showCurrentPass ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Nhập mật khẩu đang sử dụng"
                        required
                        className="w-full text-xs font-medium px-3 py-2.5 pr-10 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPass(!showCurrentPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Mật khẩu mới */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {!hasPassword ? "Mật khẩu mới muốn đặt *" : "Mật khẩu mới *"}
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPass ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nhập tối thiểu 8 ký tự"
                      required
                      className="w-full text-xs font-medium px-3 py-2.5 pr-10 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Password Strength Meter */}
                  {newPassword.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Độ mạnh mật khẩu:</span>
                        <span
                          className={`font-bold ${
                            strengthScore <= 2
                              ? "text-rose-600"
                              : strengthScore === 3
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {strengthScore <= 2 ? "Yếu" : strengthScore === 3 ? "Trung bình" : "Rất an toàn"}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 h-1.5">
                        <div
                          className={`rounded-full ${
                            strengthScore >= 1
                              ? strengthScore <= 2
                                ? "bg-rose-500"
                                : "bg-emerald-500"
                              : "bg-slate-200"
                          }`}
                        />
                        <div
                          className={`rounded-full ${
                            strengthScore >= 2
                              ? strengthScore <= 2
                                ? "bg-rose-500"
                                : "bg-emerald-500"
                              : "bg-slate-200"
                          }`}
                        />
                        <div
                          className={`rounded-full ${
                            strengthScore >= 3 ? "bg-emerald-500" : "bg-slate-200"
                          }`}
                        />
                        <div
                          className={`rounded-full ${
                            strengthScore >= 4 ? "bg-emerald-500" : "bg-slate-200"
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Nhập lại mật khẩu */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Xác nhận mật khẩu mới *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPass ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại chính xác mật khẩu mới"
                      required
                      className={`w-full text-xs font-medium px-3 py-2.5 pr-10 bg-white rounded-lg border outline-none ${
                        confirmPassword && confirmPassword !== newPassword
                          ? "border-rose-400 focus:border-rose-500"
                          : "border-slate-300 focus:border-[#e03c31]"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Checklist tiêu chí an toàn */}
                <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    {hasMinLen ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    )}
                    <span className={hasMinLen ? "text-emerald-800 font-medium" : "text-slate-500"}>
                      Tối thiểu 8 ký tự
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {hasUpperCase ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    )}
                    <span className={hasUpperCase ? "text-emerald-800 font-medium" : "text-slate-500"}>
                      Có ít nhất 1 chữ in hoa (A-Z)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {hasNumber ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    )}
                    <span className={hasNumber ? "text-emerald-800 font-medium" : "text-slate-500"}>
                      Có ít nhất 1 chữ số (0-9)
                    </span>
                  </div>
                </div>

                <Button
                  id="btn-submit-change-password"
                  type="submit"
                  disabled={isChangingPassword || isSettingPassword}
                  variant="primary"
                  size="md"
                  className="w-full bg-[#e03c31] font-bold text-xs cursor-pointer"
                >
                  {isChangingPassword || isSettingPassword ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Đang cập nhật...
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 mr-1.5" />{" "}
                      {!hasPassword ? "Lưu mật khẩu mới" : "Cập nhật mật khẩu mới"}
                    </>
                  )}
                </Button>
              </form>
            </div>
          </div>

          {/* CỘT PHẢI (6 Cột): Ngân hàng VietQR nhận tiền & Bảo mật 2 lớp */}
          <div className="lg:col-span-6 space-y-6">
            {/* Card 1: Cấu hình Tài khoản Ngân Hàng VietQR */}
            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">
                      Tài khoản Ngân hàng nhận tiền (VietQR)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Tự động sinh mã VietQR Napas 247 trên hóa đơn phòng
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveBankConfig} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ngân hàng thụ hưởng *
                  </label>
                  <CustomDropdown
                    value={bankId}
                    options={POPULAR_BANKS}
                    onChange={handleBankChange}
                    variant="filter-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Số tài khoản *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => handleAccountNumberChange(e.target.value)}
                        placeholder="VD: 0336329220"
                        required
                        className={`w-full text-xs font-bold px-3 py-2.5 bg-white rounded-lg border outline-none pr-9 transition-colors ${
                          lookupError
                            ? "border-rose-400 focus:border-rose-500 bg-rose-50/20"
                            : isLookupVerified && accountNumber
                            ? "border-emerald-400 focus:border-emerald-500 bg-emerald-50/10"
                            : "border-slate-300 focus:border-[#e03c31]"
                        }`}
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                        {isCheckingAccount ? (
                          <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                        ) : isLookupVerified && accountNumber ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : lookupError ? (
                          <XCircle className="w-4 h-4 text-rose-500" />
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tên chủ tài khoản *
                    </label>
                    <input
                      type="text"
                      value={accountHolderName}
                      readOnly
                      placeholder={isCheckingAccount ? "Đang tra cứu từ ngân hàng..." : "Tự động hiển thị khi nhập đúng STK"}
                      className={`w-full text-xs font-bold uppercase px-3 py-2.5 rounded-lg border outline-none transition-colors ${
                        isLookupVerified && accountHolderName && !isCheckingAccount
                          ? "bg-slate-50 border-emerald-300 text-emerald-950 font-mono tracking-wider cursor-not-allowed"
                          : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                    />
                  </div>
                </div>

                {isCheckingAccount && (
                  <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5 bg-slate-100/80 px-3 py-1.5 rounded-lg border border-slate-200">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-slate-400" />
                    Đang tra cứu tên chủ tài khoản qua Napas 24/7...
                  </p>
                )}

                {isLookupVerified && !lookupError && !isCheckingAccount && accountNumber && accountHolderName && (
                  <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1.5 bg-emerald-50/80 px-3 py-1.5 rounded-lg border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Đã xác thực Napas 24/7: <strong className="font-bold text-emerald-950">{accountHolderName}</strong>
                  </p>
                )}

                {lookupError && !isCheckingAccount && (
                  <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1.5 bg-rose-50/80 px-3 py-1.5 rounded-lg border border-rose-200">
                    <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    {lookupError}
                  </p>
                )}

                {/* Khi đang tra cứu/load: Cho button chìm đi hoàn toàn, vô hiệu hóa để tránh bấm nhầm gây lỗi */}
                {isCheckingAccount && (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="w-full font-bold text-xs mt-2 py-2.5 px-4 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-75 pointer-events-none select-none flex items-center justify-center gap-1.5 transition-all shadow-none"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                    Đang kiểm tra tài khoản ngân hàng...
                  </button>
                )}

                {/* Nút chỉ hiện ra khi đã load và xác thực Napas 24/7 thành công */}
                {isLookupVerified && !isCheckingAccount && (
                  <Button
                    type="submit"
                    disabled={isSavingBank}
                    variant="primary"
                    size="md"
                    className="w-full font-bold text-xs mt-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer select-none flex items-center justify-center gap-1.5"
                  >
                    {isSavingBank ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Đang lưu vào hệ thống...
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-3.5 h-3.5 mr-1.5" /> Lưu tài khoản ngân hàng nhận tiền
                      </>
                    )}
                  </Button>
                )}

                {!isLookupVerified && !lookupError && !isCheckingAccount && (
                  <p className="text-[11px] text-slate-500 text-center font-normal pt-1">
                    * Nhập số tài khoản ngân hàng hợp lệ để hệ thống tự động xác thực Napas 24/7 trước khi lưu.
                  </p>
                )}
              </form>
            </div>
            {/* Card 2: Vùng quản lý tài khoản nâng cao */}
            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Vùng quản lý tài khoản nâng cao
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toast.info("Đã gửi yêu cầu tạm khóa tài khoản tới Ban Quản Trị")}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-300 bg-white px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Tạm khóa tài khoản
                </button>
                <button
                  type="button"
                  onClick={() =>
                    toast.error("Vui lòng liên hệ Hotline 1900 6868 nếu muốn xóa tài khoản vĩnh viễn")
                  }
                  className="text-xs font-semibold text-rose-600 hover:text-rose-800 border border-rose-200 bg-rose-50/60 px-3 py-1.5 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  Yêu cầu xóa tài khoản
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal xác thực & Đổi số điện thoại qua OTP */}
      <PhoneVerificationModal
        isOpen={isPhoneModalOpen}
        onClose={() => setIsPhoneModalOpen(false)}
        mode={phoneModalMode}
        currentPhone={phone}
        onSuccess={(newPhone) => {
          setPhone(newPhone);
        }}
      />

      {/* Modal Thay đổi Email định danh */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    Thay đổi Email định danh
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Cập nhật email đăng nhập và nhận thông báo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleUpdateEmail} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Email hiện tại
                </label>
                <div className="px-3.5 py-2.5 bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 border border-slate-200">
                  {email || "Chưa thiết lập"}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Địa chỉ email mới <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={newEmailInput}
                    onChange={(e) => {
                      setNewEmailInput(e.target.value);
                      if (emailChangeError) setEmailChangeError(null);
                    }}
                    placeholder="vidu: email.moi@gmail.com"
                    autoFocus
                    required
                    className="w-full text-xs font-medium pl-10 pr-3.5 py-2.5 bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#e03c31]/20 focus:border-[#e03c31] text-slate-800 transition-all placeholder:text-slate-400"
                  />
                </div>
                {emailChangeError && (
                  <p className="text-[11px] text-red-600 font-medium mt-1.5 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {emailChangeError}
                  </p>
                )}
              </div>

              <div className="p-3 bg-amber-50/70 border border-amber-200/70 rounded-xl">
                <p className="text-[11.5px] text-amber-800 leading-relaxed">
                  💡 <strong>Lưu ý:</strong> Sau khi cập nhật thành công, bạn sẽ sử dụng địa chỉ email mới này để đăng nhập vào tài khoản và nhận các hóa đơn, thông báo hệ thống.
                </p>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEmailModalOpen(false)}
                  disabled={isUpdatingEmail}
                  className="text-xs border-slate-300 text-slate-700"
                >
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isUpdatingEmail || !newEmailInput.trim()}
                  className="text-xs bg-[#e03c31] hover:bg-[#c82b21] font-bold"
                >
                  {isUpdatingEmail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Đang cập nhật...
                    </>
                  ) : (
                    "Lưu thay đổi"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

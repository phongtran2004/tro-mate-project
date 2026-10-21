"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useInvoice } from "@/context/InvoiceContext";
import { useChangePasswordMutation, useUpdateProfileMutation } from "@/store/api/authApi";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { toast } from "sonner";
import { uploadImage } from "@/lib/cloudinary";

const POPULAR_BANKS = [
  { value: "MB", label: "MB Bank - Ngân hàng TMCP Quân Đội" },
  { value: "VCB", label: "Vietcombank - Ngoại thương Việt Nam" },
  { value: "TCB", label: "Techcombank - Kỹ Thương Việt Nam" },
  { value: "ICB", label: "VietinBank - Công Thương Việt Nam" },
  { value: "BIDV", label: "BIDV - Đầu tư & Phát triển Việt Nam" },
  { value: "ACB", label: "ACB - Á Châu" },
  { value: "VPB", label: "VPBank - Việt Nam Thịnh Vượng" },
  { value: "TPB", label: "TPBank - Tiên Phong" },
];

export default function AccountSettingsPage() {
  const { user, updateProfile } = useAuth();
  const { bankConfig, updateBankConfig } = useInvoice();
  const [saveProfile, { isLoading: isSavingProfile }] = useUpdateProfileMutation();
  const [changePassword, { isLoading: isChangingPassword }] = useChangePasswordMutation();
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

  // Sync state when authenticated user data is fetched
  React.useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setTaxCode(user.taxCode || "");
      setPhone(user.phoneNumber || "");
      setEmail(user.email || "");
      setInvoiceName(user.invoiceName || user.fullName || "");
      setInvoiceEmail(user.invoiceEmail || user.email || "");
      setCompanyName(user.companyName || "");
      setAvatar(user.avatarUrl || "");

      // Đồng bộ thông tin ngân hàng đã lưu trong database
      if (user.bankCode) setBankId(user.bankCode);
      else if (bankConfig.bankId) setBankId(bankConfig.bankId);

      if (user.bankAccountNumber) setAccountNumber(user.bankAccountNumber);
      else if (bankConfig.accountNumber) setAccountNumber(bankConfig.accountNumber);

      if (user.bankAccountHolder) setAccountHolderName(user.bankAccountHolder);
      else if (bankConfig.accountHolderName) setAccountHolderName(bankConfig.accountHolderName);
      else if (user.fullName) setAccountHolderName(user.fullName.toUpperCase());

      if (user.bankAutoQr !== undefined && user.bankAutoQr !== null) setAutoQrEnabled(user.bankAutoQr);
      else if (bankConfig.autoQrEnabled !== undefined) setAutoQrEnabled(bankConfig.autoQrEnabled);
    }
  }, [user]);

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Bank Form State
  const [bankId, setBankId] = useState(bankConfig.bankId || "MB");
  const [accountNumber, setAccountNumber] = useState(bankConfig.accountNumber || "");
  const [accountHolderName, setAccountHolderName] = useState(bankConfig.accountHolderName || user?.fullName?.toUpperCase() || "");
  const [autoQrEnabled, setAutoQrEnabled] = useState(bankConfig.autoQrEnabled ?? true);

  // 2FA Security State
  const [twoFactorAuth, setTwoFactorAuth] = useState(true);

  // Calculate Password Strength
  const hasMinLen = newPassword.length >= 8;
  const hasUpperCase = /[A-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const strengthScore = [hasMinLen, hasUpperCase, hasNumber, hasSpecial].filter(Boolean).length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await saveProfile({ fullName, avatarUrl: avatar || undefined }).unwrap();
      updateProfile(response.data);
    } catch {
      toast.error("Không thể cập nhật thông tin lúc này. Vui lòng thử lại.");
      return;
    }
    toast.success("Đã cập nhật thông tin cá nhân thành công!");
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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Vui lòng nhập mật khẩu hiện tại!");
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
      await changePassword({ currentPassword, newPassword }).unwrap();
      toast.success("Đổi mật khẩu tài khoản thành công!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast.error(error?.data?.message || "Không thể đổi mật khẩu. Vui lòng thử lại.");
    }
  };

  const [isSavingBank, setIsSavingBank] = useState(false);

  const handleSaveBankConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountNumber.trim()) {
      toast.error("Vui lòng nhập số tài khoản ngân hàng!");
      return;
    }
    if (!accountHolderName.trim()) {
      toast.error("Vui lòng nhập tên chủ tài khoản ngân hàng!");
      return;
    }

    const bankObj = POPULAR_BANKS.find((b) => b.value === bankId);
    const bankName = bankObj?.label || bankId;
    const cleanHolder = accountHolderName.trim().toUpperCase();
    const cleanAccNo = accountNumber.trim();

    setIsSavingBank(true);
    try {
      // 1. Lưu thông tin tài khoản ngân hàng vào Database qua API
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

      // 2. Đồng bộ sang InvoiceContext
      updateBankConfig({
        bankId,
        bankName,
        accountNumber: cleanAccNo,
        accountHolderName: cleanHolder,
        autoQrEnabled,
      });

      // 3. Đồng bộ vào localStorage để modal rút tiền nhận diện ngay
      localStorage.setItem(
        "tromate_saved_bank_account",
        JSON.stringify({
          bankCode: bankId,
          bankName,
          accountNumber: cleanAccNo,
          accountHolderName: cleanHolder,
        })
      );

      toast.success("Đã lưu tài khoản ngân hàng vào hệ thống! Bạn có thể sử dụng tài khoản này để rút tiền.");
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể lưu thông tin ngân hàng vào hệ thống. Vui lòng thử lại!");
    } finally {
      setIsSavingBank(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Quản lý tài khoản</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Cập nhật hồ sơ cá nhân, thiết lập tài khoản ngân hàng nhận tiền và bảo mật đăng nhập
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs sm:text-sm font-bold text-slate-500 gap-6">
        <button
          onClick={() => setActiveTab("PROFILE")}
          className={`pb-3 border-b-2 transition-colors cursor-pointer ${activeTab === "PROFILE" ? "border-[#e03c31] text-[#e03c31]" : "border-transparent hover:text-slate-900"
            }`}
        >
          Chỉnh sửa thông tin
        </button>
        <button
          onClick={() => setActiveTab("SECURITY")}
          className={`pb-3 border-b-2 transition-colors cursor-pointer ${activeTab === "SECURITY" ? "border-[#e03c31] text-[#e03c31]" : "border-transparent hover:text-slate-900"
            }`}
        >
          Cài đặt bảo mật & Ngân hàng
        </button>
      </div>

      {/* Tab 1: Profile Information */}
      {activeTab === "PROFILE" && (
        <form onSubmit={handleSaveProfile} className="space-y-6 animate-in fade-in duration-150 max-w-4xl">
          {/* Avatar Upload */}
          <div className="flex items-center gap-5 p-4 bg-slate-50 rounded-xl border border-slate-200">
            <label
              htmlFor="avatar-upload"
              className="relative group cursor-pointer"
              aria-label="Tải ảnh đại diện"
            >
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-slate-200 relative bg-slate-100 flex items-center justify-center text-slate-400">
                {avatar ? (
                  <Image src={avatar} alt={fullName} fill className="object-cover" />
                ) : (
                  <Camera className="w-6 h-6 text-slate-400" />
                )}
              </div>
              <div className="absolute inset-0 rounded-full bg-black/40 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold">
                <Camera className="w-3.5 h-3.5 mb-0.5" />
                <span>Tải ảnh</span>
              </div>
            </label>
            <div>
              <h4 className="font-bold text-sm text-slate-800">{fullName}</h4>
              <p className="text-xs text-slate-500 mt-0.5">Ảnh đại diện giúp khách thuê và chủ nhà nhận diện uy tín</p>
              <label
                htmlFor="avatar-upload"
                className={`mt-2 inline-block text-xs font-semibold text-[#e03c31] hover:underline cursor-pointer ${isUploadingAvatar ? "pointer-events-none opacity-60" : ""}`}
              >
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

          {/* Section: Thông tin cá nhân */}
          <div className="space-y-3">
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-wider text-slate-500">
              1. Thông tin cá nhân
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Họ và tên *"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Mã số thuế cá nhân"
                value={taxCode}
                onChange={(e) => setTaxCode(e.target.value)}
                placeholder="VD: 0318291044"
              />
            </div>
          </div>

          {/* Section: Thông tin liên hệ */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-wider text-slate-500">
              2. Thông tin liên hệ & Đăng nhập
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <Input
                  label="Số điện thoại chính"
                  value={phone}
                  disabled
                  className="bg-slate-100 cursor-not-allowed text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => toast.info("Liên hệ hotline 1900 6868 để cập nhật số điện thoại chính")}
                  className="text-xs text-[#e03c31] font-semibold mt-1.5 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm số điện thoại phụ
                </button>
              </div>

              <Input
                label="Email liên hệ *"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Section: Thông tin xuất hóa đơn */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-wider text-slate-500">
              3. Thông tin xuất hóa đơn VAT
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Tên người nhận hóa đơn"
                value={invoiceName}
                onChange={(e) => setInvoiceName(e.target.value)}
              />
              <Input
                label="Email nhận hóa đơn điện tử"
                type="email"
                value={invoiceEmail}
                onChange={(e) => setInvoiceEmail(e.target.value)}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Tên đơn vị / Công ty (nếu có)"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Công ty TNHH Bất Động Sản..."
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" disabled={isSavingProfile} variant="primary" size="md" className="bg-[#e03c31] font-bold px-6 text-xs">
              <Save className="w-4 h-4 mr-1.5" /> Lưu thay đổi hồ sơ
            </Button>
          </div>
        </form>
      )}

      {/* Tab 2: Security & Bank Settings - Bố Cục 2 Cột Cân Đối Hoàn Hảo */}
      {activeTab === "SECURITY" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-150">
          {/* CỘT TRÁI (6 Cột): Form Đổi Mật Khẩu với Strength Meter */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-200">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-[#e03c31] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Đổi mật khẩu tài khoản</h3>
                  <p className="text-[11px] text-slate-500">Nên đổi mật khẩu định kỳ 6 tháng một lần</p>
                </div>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4">
                {/* Mật khẩu hiện tại */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">Mật khẩu hiện tại *</label>
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        toast.info("Mã xác thực khôi phục mật khẩu đã được gửi đến SĐT của bạn.");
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

                {/* Mật khẩu mới */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu mới *</label>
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
                          className={`font-bold ${strengthScore <= 2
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
                          className={`rounded-full ${strengthScore >= 1 ? (strengthScore <= 2 ? "bg-rose-500" : "bg-emerald-500") : "bg-slate-200"
                            }`}
                        />
                        <div
                          className={`rounded-full ${strengthScore >= 2 ? (strengthScore <= 2 ? "bg-rose-500" : "bg-emerald-500") : "bg-slate-200"
                            }`}
                        />
                        <div
                          className={`rounded-full ${strengthScore >= 3 ? "bg-emerald-500" : "bg-slate-200"
                            }`}
                        />
                        <div
                          className={`rounded-full ${strengthScore >= 4 ? "bg-emerald-500" : "bg-slate-200"
                            }`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Nhập lại mật khẩu */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Xác nhận mật khẩu mới *</label>
                  <div className="relative">
                    <input
                      type={showConfirmPass ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại chính xác mật khẩu mới"
                      required
                      className={`w-full text-xs font-medium px-3 py-2.5 pr-10 bg-white rounded-lg border outline-none ${confirmPassword && confirmPassword !== newPassword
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

                <Button type="submit" disabled={isChangingPassword} variant="primary" size="md" className="w-full bg-[#e03c31] font-bold text-xs">
                  <Lock className="w-3.5 h-3.5 mr-1.5" /> Cập nhật mật khẩu mới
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
                    <h3 className="font-bold text-sm text-slate-900">Tài khoản Ngân hàng nhận tiền (VietQR)</h3>
                    <p className="text-[11px] text-slate-500">Tự động sinh mã VietQR Napas 247 trên hóa đơn phòng</p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveBankConfig} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ngân hàng thụ hưởng *</label>
                  <CustomDropdown
                    value={bankId}
                    options={POPULAR_BANKS}
                    onChange={setBankId}
                    variant="filter-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Số tài khoản *</label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ""))}
                      placeholder="VD: 0336329220"
                      required
                      className="w-full text-xs font-bold px-3 py-2 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tên chủ tài khoản *</label>
                    <input
                      type="text"
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value.toUpperCase())}
                      placeholder="TRAN PHONG"
                      required
                      className="w-full text-xs font-bold uppercase px-3 py-2 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <ToggleSwitch
                    checked={autoQrEnabled}
                    onChange={setAutoQrEnabled}
                    label="Tự động đính kèm mã QR VietQR khi gửi hóa đơn qua Zalo"
                    subLabel="Khách thuê chỉ cần quét QR là tự động điền đúng số tiền và nội dung gạch nợ"
                    size="sm"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSavingBank}
                  variant="outline"
                  size="sm"
                  className="w-full font-bold text-xs mt-2 border-emerald-300 text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                >
                  {isSavingBank ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Đang lưu vào hệ thống...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-3.5 h-3.5 mr-1.5" /> Lưu thông tin tài khoản VietQR & Rút tiền
                    </>
                  )}
                </Button>
              </form>
            </div>

            {/* Card 2: Bảo mật 2 lớp & Vùng nguy hiểm */}
            <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Xác thực đăng nhập 2 lớp (2FA)</h3>
                  <p className="text-[11px] text-slate-500">Bảo vệ an toàn số dư ví và dữ liệu khách thuê</p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Bảo mật bằng mã xác thực qua Zalo / SMS</p>
                  <p className="text-[11px] text-slate-500">Yêu cầu gửi mã xác nhận khi đăng nhập trên thiết bị hoặc trình duyệt mới</p>
                </div>
                <ToggleSwitch
                  checked={twoFactorAuth}
                  onChange={(checked) => {
                    setTwoFactorAuth(checked);
                    toast.success(checked ? "Đã bật bảo mật 2 lớp qua tin nhắn xác thực" : "Đã tắt bảo mật 2 lớp");
                  }}
                  size="sm"
                />
              </div>

              <div className="pt-3 border-t border-slate-200">
                <h4 className="text-xs font-bold text-rose-800 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Vùng quản lý tài khoản nâng cao
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toast.info("Đã gửi yêu cầu tạm khóa tài khoản tới Ban Quản Trị")}
                    className="text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-300 bg-white px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    Tạm khóa tài khoản
                  </button>
                  <button
                    type="button"
                    onClick={() => toast.error("Vui lòng liên hệ Hotline 1900 6868 nếu muốn xóa tài khoản vĩnh viễn")}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-800 border border-rose-200 bg-rose-50/60 px-3 py-1.5 rounded-lg hover:bg-rose-100 transition-colors"
                  >
                    Yêu cầu xóa tài khoản
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

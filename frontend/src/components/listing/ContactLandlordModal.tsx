"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Phone,
  Calendar,
  MessageSquare,
  CheckCircle2,
  Copy,
  Send,
  ExternalLink,
  ShieldAlert,
  LogIn,
  Clock,
} from "lucide-react";
import { LandlordContact } from "@/types/listing";
import { useAuth } from "@/context/AuthContext";
import {
  useCreateLeadMutation,
  useCreateAppointmentMutation,
} from "@/store/api/leadApi";
import { toast } from "sonner";

interface ContactLandlordModalProps {
  isOpen: boolean;
  onClose: () => void;
  landlord: LandlordContact;
  listingTitle: string;
  listingId: string;
  initialTab?: "PHONE" | "APPOINTMENT" | "ZALO";
}

const TIME_PRESETS = ["09:00", "11:30", "14:00", "17:30", "19:00"];

export function ContactLandlordModal({
  isOpen,
  onClose,
  landlord,
  listingTitle,
  listingId,
  initialTab = "PHONE",
}: ContactLandlordModalProps) {
  const { user, isAuthenticated, isPhoneVerified, openAuthModal } = useAuth();
  const [createLead] = useCreateLeadMutation();
  const [createAppointment] = useCreateAppointmentMutation();

  const [tab, setTab] = useState<"PHONE" | "APPOINTMENT" | "ZALO">(initialTab);
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("18:00");
  const [notes, setNotes] = useState("Tôi muốn hẹn xem phòng trực tiếp.");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync initialTab whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Pre-fill user data & default tomorrow date when opening modal
  useEffect(() => {
    if (isOpen) {
      if (user) {
        setCustomerName(user.fullName || "");
        setPhoneNumber(user.phoneNumber || "");
      }
      // Default to tomorrow's date
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split("T")[0];
      setAppointmentDate((prev) => prev || tomorrowStr);
    }
  }, [isOpen, user]);

  const minDateStr = new Date().toISOString().split("T")[0];

  // Track lead interest when user clicks phone / zalo
  const trackInterest = async (actionNote: string) => {
    if (!isAuthenticated) return;
    try {
      await createLead({
        listingId,
        label: customerName || user?.fullName || "Khách quan tâm",
        note: actionNote,
      }).unwrap();
    } catch {
      // Quiet background tracking - do not block user
    }
  };

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(landlord.phoneNumber);
    toast.success(`Đã sao chép số điện thoại: ${landlord.phoneNumber}`);
    trackInterest("Khách sao chép số điện thoại");
  };

  const handleOpenZalo = () => {
    const zaloNum = landlord.zaloNumber || landlord.phoneNumber;
    window.open(`https://zalo.me/${zaloNum}`, "_blank");
    trackInterest("Khách mở chat Zalo");
  };

  const handleAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      toast.error("Vui lòng đăng nhập để đặt lịch hẹn xem phòng!");
      openAuthModal("LOGIN");
      return;
    }

    if (!isPhoneVerified) {
      toast.error(
        "Tài khoản chưa xác thực số điện thoại. Vui lòng xác thực SĐT trong trang cá nhân để đặt lịch!"
      );
      return;
    }

    if (!customerName.trim() || !phoneNumber.trim()) {
      toast.error("Vui lòng nhập họ tên và số điện thoại liên hệ của bạn!");
      return;
    }

    if (!appointmentDate) {
      toast.error("Vui lòng chọn ngày xem phòng!");
      return;
    }

    // Validate future date & time
    const [year, month, day] = appointmentDate.split("-").map(Number);
    const [hour, minute] = appointmentTime.split(":").map(Number);
    const scheduledDate = new Date(year, month - 1, day, hour || 0, minute || 0);

    if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      toast.error("Thời gian hẹn xem phòng phải ở thời điểm tương lai!");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Tạo hoặc cập nhật lead (quan tâm) phía Backend
      const leadRes = await createLead({
        listingId,
        label: customerName.trim(),
        note: notes.trim() || "Đặt lịch xem phòng qua website",
      }).unwrap();

      const leadId = leadRes?.data?.id || leadRes?.id;
      if (!leadId) {
        throw new Error("Không thể khởi tạo thông tin khách hàng tiềm năng");
      }

      // 2. Tạo lịch hẹn (ViewingAppointment) phía Backend
      await createAppointment({
        leadId,
        scheduledAt: scheduledDate.toISOString(),
        note: notes.trim() || undefined,
      }).unwrap();

      toast.success(
        "🎉 Đặt lịch hẹn xem phòng thành công! Chủ nhà sẽ sớm xác nhận qua điện thoại."
      );
      onClose();
    } catch (err: any) {
      console.error("Lỗi khi đặt lịch hẹn xem phòng:", err);
      const errorMsg =
        err?.data?.message ||
        err?.message ||
        "Có lỗi xảy ra khi đặt lịch hẹn. Vui lòng thử lại sau.";
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="md" title="Liên hệ Chủ trọ">
      <div className="space-y-4">
        {/* Landlord Header Info */}
        <div className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
          <div className="w-12 h-12 rounded-full overflow-hidden relative bg-slate-200 shrink-0">
            {landlord.avatar ? (
              <Image
                src={landlord.avatar}
                alt={landlord.name}
                fill
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-slate-600">
                {landlord.name.charAt(0)}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="font-bold text-sm text-slate-900 truncate">
                {landlord.name}
              </h4>
              {landlord.isVerified && (
                <span className="inline-flex items-center gap-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-1.5 py-0.5 rounded">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Đã xác thực
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Chủ trọ · {landlord.activeListingsCount || 1} tin đang đăng
            </p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("PHONE")}
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              tab === "PHONE"
                ? "bg-white text-teal-700 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Phone className="w-3.5 h-3.5" /> Gọi điện
          </button>
          <button
            type="button"
            onClick={() => setTab("ZALO")}
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              tab === "ZALO"
                ? "bg-white text-blue-600 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Zalo
          </button>
          <button
            type="button"
            onClick={() => setTab("APPOINTMENT")}
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              tab === "APPOINTMENT"
                ? "bg-white text-[#e03c31] shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Đặt lịch
          </button>
        </div>

        {/* Tab 1: Phone */}
        {tab === "PHONE" && (
          <div className="p-4 bg-teal-50/60 rounded-xl border border-teal-200 text-center space-y-3">
            <p className="text-xs text-teal-800">
              Số điện thoại chính chủ của chủ nhà:
            </p>
            <div className="text-xl sm:text-2xl font-bold text-teal-700 tracking-wider">
              {landlord.phoneNumber}
            </div>
            <div className="flex gap-2 justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyPhone}
                className="text-xs border-teal-300 text-teal-800 hover:bg-teal-100"
              >
                <Copy className="w-3.5 h-3.5 mr-1" /> Sao chép số
              </Button>
              <a
                href={`tel:${landlord.phoneNumber}`}
                onClick={() => trackInterest("Khách bấm Gọi ngay")}
                className="inline-flex items-center justify-center gap-1.5 bg-[#00897b] hover:bg-[#00796b] text-white text-xs font-bold px-4 py-2 rounded-lg shadow-xs transition-colors"
              >
                <Phone className="w-3.5 h-3.5" /> Gọi ngay
              </a>
            </div>
          </div>
        )}

        {/* Tab 2: Zalo */}
        {tab === "ZALO" && (
          <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-200 text-center space-y-3">
            <p className="text-xs text-blue-800">
              Nhắn tin trao đổi trực tiếp với chủ trọ qua Zalo:
            </p>
            <p className="text-xs text-slate-600">
              Hỏi thêm video phòng thực tế, thương lượng giá hoặc nhận định vị chỉ đường.
            </p>
            <Button
              variant="primary"
              size="md"
              onClick={handleOpenZalo}
              className="bg-blue-600 hover:bg-blue-700 text-xs font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> Mở Zalo Chat ngay
            </Button>
          </div>
        )}

        {/* Tab 3: Appointment Booking Form */}
        {tab === "APPOINTMENT" && (
          <div className="space-y-3">
            {/* Auth Guard Banner */}
            {!isAuthenticated ? (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-rose-800">
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Đăng nhập để đặt lịch hẹn xem phòng với chủ trọ</span>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => openAuthModal("LOGIN")}
                  className="bg-[#e03c31] hover:bg-rose-700 text-xs px-2.5 py-1"
                >
                  Đăng nhập
                </Button>
              </div>
            ) : !isPhoneVerified ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-amber-900">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>Cần xác thực SĐT tài khoản trước khi đặt lịch hẹn xem phòng</span>
                </div>
                <Link
                  href="/ho-so"
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] px-2.5 py-1 rounded-lg transition-colors shrink-0"
                >
                  Xác thực SĐT
                </Link>
              </div>
            ) : null}

            <form onSubmit={handleAppointmentSubmit} className="space-y-3">
              <Input
                label="Họ và tên của bạn *"
                placeholder="Nguyễn Văn A"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />

              <Input
                label="Số điện thoại Zalo của bạn *"
                placeholder="0987654321"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                required
              />

              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Ngày xem phòng *"
                  type="date"
                  min={minDateStr}
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  required
                />
                <Input
                  label="Khung giờ xem *"
                  type="time"
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  required
                />
              </div>

              {/* Time Presets */}
              <div>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 mb-1.5">
                  <Clock className="w-3 h-3" />
                  <span>Khung giờ gợi ý:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TIME_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAppointmentTime(preset)}
                      className={`text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        appointmentTime === preset
                          ? "bg-rose-50 border-[#e03c31] text-[#e03c31] font-bold"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú thêm cho chủ trọ:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="VD: Mình muốn xem phòng vào buổi chiều sau giờ làm..."
                  rows={2}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full bg-[#e03c31] hover:bg-rose-700 font-bold text-xs mt-2 cursor-pointer shadow-xs"
                isLoading={isSubmitting}
                disabled={!isAuthenticated || !isPhoneVerified}
              >
                <Send className="w-4 h-4 mr-1.5" /> Xác nhận Đặt lịch xem phòng
              </Button>
            </form>
          </div>
        )}

        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 flex items-start gap-2 text-amber-900 text-[11px] leading-relaxed">
          <span className="text-sm">⚠️</span>
          <span>
            <strong>Lưu ý an toàn:</strong> Không nên chuyển khoản tiền cọc khi chưa trực tiếp xem phòng và xác minh hợp đồng chính chủ.
          </span>
        </div>
      </div>
    </Modal>
  );
}



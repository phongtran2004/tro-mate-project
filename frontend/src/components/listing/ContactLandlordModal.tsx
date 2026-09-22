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
  ShieldCheck,
  LogIn,
  Clock,
} from "lucide-react";
import { LandlordContact } from "@/types/listing";
import { useAuth } from "@/context/AuthContext";
import {
  useCreateLeadMutation,
  useCreateAppointmentMutation,
  useGetMyLeadsQuery,
  useGetBusySlotsQuery,
} from "@/store/api/leadApi";
import { toast } from "sonner";
import { VerifiedBadge } from "@/components/common/Badge";
import { ZaloIcon } from "@/components/common/ZaloIcon";
import { VerifyPhoneModal } from "@/components/auth/VerifyPhoneModal";

interface ContactLandlordModalProps {
  isOpen: boolean;
  onClose: () => void;
  landlord: LandlordContact;
  listingTitle: string;
  listingId: string;
  initialTab?: "PHONE" | "APPOINTMENT" | "ZALO";
}

const MORNING_SLOTS = [
  "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
];
const AFTERNOON_SLOTS = [
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30",
];

export function ContactLandlordModal({
  isOpen,
  onClose,
  landlord,
  listingTitle,
  listingId,
  initialTab = "PHONE",
}: ContactLandlordModalProps) {
  const { user, isAuthenticated, isPhoneVerified, openAuthModal } = useAuth();
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [createLead] = useCreateLeadMutation();
  const [createAppointment] = useCreateAppointmentMutation();

  // Check if current user is the owner of this listing
  const isOwner = Boolean(
    user && (
      user.id === landlord?.id ||
      (user.phoneNumber && landlord?.phoneNumber && user.phoneNumber === landlord.phoneNumber)
    )
  );

  // Query existing leads for the current user as a renter to detect active appointments
  const { data: myLeads } = useGetMyLeadsQuery(
    { scope: "renter" },
    { skip: !isAuthenticated || isOwner }
  );
  const myLeadForThisRoom = myLeads?.find(
    (l) => l.listingId === listingId && (!l.userId || l.userId === user?.id)
  );
  const isAppointmentPast = Boolean(
    myLeadForThisRoom?.appointmentScheduledAt &&
    new Date(myLeadForThisRoom.appointmentScheduledAt).getTime() < Date.now()
  );

  const isRentedRoom = Boolean(
    myLeadForThisRoom &&
    myLeadForThisRoom.status === "RENTED"
  );
  const isConfirmedAppointment = Boolean(
    myLeadForThisRoom &&
    !isRentedRoom &&
    !isAppointmentPast &&
    (myLeadForThisRoom.status === "APPOINTMENT" ||
      myLeadForThisRoom.appointmentStatus === "CONFIRMED") &&
    myLeadForThisRoom.status !== "REJECTED"
  );
  const isPendingAppointment = Boolean(
    myLeadForThisRoom &&
    !isRentedRoom &&
    !isConfirmedAppointment &&
    !isAppointmentPast &&
    (myLeadForThisRoom.appointmentStatus === "PENDING_CONFIRM" ||
      Boolean(myLeadForThisRoom.appointmentTime)) &&
    myLeadForThisRoom.status !== "REJECTED"
  );
  const isPastAppointment = Boolean(
    myLeadForThisRoom &&
    !isRentedRoom &&
    isAppointmentPast &&
    myLeadForThisRoom.status !== "REJECTED"
  );

  const [tab, setTab] = useState<"PHONE" | "APPOINTMENT" | "ZALO">(initialTab);
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("09:00");
  const [notes, setNotes] = useState("Tôi muốn hẹn xem phòng trực tiếp.");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Query busy slots for the selected date on this listing
  const { data: busyData } = useGetBusySlotsQuery(
    { listingId, date: appointmentDate },
    { skip: !appointmentDate },
  );
  const busyTimes = busyData?.busyTimes || [];

  // Check if a time slot is within ±30 minutes of any confirmed busy slot
  const isSlotBusy = (timeStr: string) => {
    if (!appointmentDate || busyTimes.length === 0) return false;
    const [h, m] = timeStr.split(":").map(Number);
    const candidateMinutes = h * 60 + m;
    return busyTimes.some((btStr: string) => {
      const bt = new Date(btStr);
      const busyMinutes = bt.getHours() * 60 + bt.getMinutes();
      return Math.abs(candidateMinutes - busyMinutes) < 30;
    });
  };

  // Check if time slot is in the past if selected date is today
  const isSlotInPast = (timeStr: string) => {
    if (!appointmentDate) return false;
    const todayStr = new Date().toISOString().split("T")[0];
    if (appointmentDate !== todayStr) return false;
    const [h, m] = timeStr.split(":").map(Number);
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return h * 60 + m <= nowMinutes + 15;
  };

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
    const rawNum = landlord.zaloNumber || landlord.phoneNumber;
    const cleanNum = rawNum ? rawNum.replace(/\D/g, "") : "";
    if (cleanNum) {
      window.open(`https://zalo.me/${cleanNum}`, "_blank");
      trackInterest("Khách mở chat Zalo");
    }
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
        "Tài khoản chưa xác thực số điện thoại. Vui lòng xác thực SĐT để đặt lịch!",
      );
      setIsVerifyOpen(true);
      return;
    }

    if (isRentedRoom) {
      toast.info(
        "Bạn đã chốt thuê phòng này. Vui lòng liên hệ chủ nhà trực tiếp để được hỗ trợ.",
      );
      return;
    }

    if (isConfirmedAppointment) {
      toast.error(
        "Lịch hẹn của bạn đã được chủ nhà xác nhận. Vui lòng liên hệ chủ nhà để đổi giờ hoặc hủy lịch cũ trước khi đặt lại.",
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

    // Kiểm tra xung đột khung giờ ngay ở Client trước khi submit
    if (isSlotBusy(appointmentTime)) {
      toast.error(
        "Khung giờ này chủ nhà đã có lịch hẹn được xác nhận với khách khác. Vui lòng chọn khung giờ cách ít nhất 30 phút!",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Tạo hoặc cập nhật lead (quan tâm) phía Backend
      const leadRes = await createLead({
        listingId,
        label: customerName.trim(),
        note: notes.trim() || "Đặt lịch xem phòng qua website",
        status: "NEW",
      }).unwrap();

      const leadId = leadRes?.data?.id || leadRes?.id;
      if (!leadId) {
        throw new Error("Không thể khởi tạo thông tin khách hàng tiềm năng");
      }

      // 2. Tạo hoặc Cập nhật dời lịch hẹn (ViewingAppointment) phía Backend
      await createAppointment({
        leadId,
        scheduledAt: scheduledDate.toISOString(),
        note: notes.trim() || undefined,
      }).unwrap();

      if (isPendingAppointment) {
        toast.success(
          "🎉 Đã cập nhật ngày giờ hẹn xem phòng mới thành công! Chủ nhà sẽ nhận được thông báo.",
        );
      } else {
        toast.success(
          "🎉 Đặt lịch hẹn xem phòng thành công! Chủ nhà sẽ sớm xác nhận qua điện thoại.",
        );
      }
      onClose();
    } catch (err: any) {
      console.error("Lỗi khi đặt lịch hẹn xem phòng:", err);
      const errorMsg =
        (typeof err?.data?.message === "string" && err.data.message) ||
        "Có lỗi xảy ra khi đặt lịch hẹn. Vui lòng thử lại sau.";
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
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
                <VerifiedBadge size="xs" label="Đã xác thực" />
              )}
            </div>
            <p className="text-xs text-slate-500">
              Chủ trọ · {landlord.activeListingsCount || 1} tin đang đăng
            </p>
          </div>
        </div>

        {isOwner ? (
          <div className="p-6 text-center bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
            <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h5 className="font-bold text-sm text-slate-900">Đây là bài đăng của bạn</h5>
              <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                Bạn đang đăng nhập bằng tài khoản chủ nhà của tin đăng này. Bạn không thể tự gửi liên hệ hoặc đặt lịch hẹn với chính mình.
              </p>
            </div>
            <div className="flex justify-center gap-2.5 pt-2">
              <Link
                href="/quan-ly/tin-dang"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors"
              >
                Quản lý tin đăng
              </Link>
              <Link
                href="/quan-ly/khach-hang"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#e03c31] hover:bg-[#c93228] text-white text-xs font-bold rounded-lg transition-colors"
              >
                Xem khách hẹn (CRM)
              </Link>
            </div>
          </div>
        ) : (
          <>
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
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === "ZALO"
                ? "bg-white text-blue-600 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ZaloIcon className="w-3.5 h-3.5" /> Zalo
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

            {!isAuthenticated ? (
              <div className="space-y-3 py-1">
                <div className="text-xl sm:text-2xl font-bold text-teal-700 tracking-wider">
                  {landlord.phoneNumber.slice(0, 4)} {landlord.phoneNumber.slice(4, 7)} ***
                </div>
                <p className="text-xs text-slate-500">
                  Vui lòng đăng nhập tài khoản để xem đầy đủ số điện thoại và gọi cho chủ trọ.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openAuthModal("LOGIN")}
                  className="bg-[#00897b] hover:bg-[#00796b] text-white text-xs font-bold px-4 py-2 inline-flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" /> Đăng nhập để xem số
                </Button>
              </div>
            ) : !isPhoneVerified ? (
              <div className="space-y-3 py-1">
                <div className="text-xl sm:text-2xl font-bold text-teal-700 tracking-wider">
                  {landlord.phoneNumber.slice(0, 4)} {landlord.phoneNumber.slice(4, 7)} ***
                </div>
                <p className="text-xs text-slate-500">
                  Tài khoản của bạn cần hoàn tất xác thực số điện thoại để liên hệ trực tiếp với chủ trọ.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsVerifyOpen(true)}
                  className="bg-[#00897b] hover:bg-[#00796b] text-white text-xs font-bold px-4 py-2 inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Xác thực số điện thoại ngay
                </Button>
              </div>
            ) : (
              <>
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
              </>
            )}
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

            {!isAuthenticated ? (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-slate-500">
                  Vui lòng đăng nhập tài khoản để chat Zalo với chủ trọ.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => openAuthModal("LOGIN")}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" /> Đăng nhập để chat Zalo
                </Button>
              </div>
            ) : !isPhoneVerified ? (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-slate-500">
                  Tài khoản của bạn cần xác thực số điện thoại để mở Zalo Chat và kết nối với chủ bài đăng.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setIsVerifyOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" /> Xác thực số điện thoại ngay
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={handleOpenZalo}
                className="bg-blue-600 hover:bg-blue-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ZaloIcon className="w-4 h-4" /> Mở Zalo Chat ngay
              </Button>
            )}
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
                <button
                  type="button"
                  onClick={() => setIsVerifyOpen(true)}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] px-2.5 py-1 rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  Xác thực ngay
                </button>
              </div>
            ) : null}

            {/* Case 0: ĐÃ CHỐT THUÊ (RENTED) -> Khách đang là người thuê phòng này */}
            {isRentedRoom ? (
              <div className="space-y-3.5 py-1">
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-center space-y-2">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-sm text-emerald-900">
                    Bạn đã chốt thuê phòng trọ này!
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
                    Phòng trọ đã được chốt thuê thành công. Nếu bạn cần hỗ trợ về phòng ở, chi phí hoặc dịch vụ, vui lòng liên hệ trực tiếp chủ nhà qua số điện thoại hoặc Zalo.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Chủ nhà:</span>
                    <strong className="text-slate-900">{landlord.name}</strong>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Số điện thoại:</span>
                    <strong className="text-slate-900">{landlord.phoneNumber}</strong>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex gap-2">
                    <a
                      href={`tel:${landlord.phoneNumber}`}
                      onClick={() => trackInterest("Khách bấm Gọi ngay")}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-[#00897b] hover:bg-[#00796b] text-white font-bold text-xs shadow-2xs transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" /> Gọi điện chủ nhà
                    </a>
                    <a
                      href={`https://zalo.me/${landlord.zaloNumber || landlord.phoneNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => trackInterest("Khách mở chat Zalo")}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors"
                    >
                      <ZaloIcon className="w-3.5 h-3.5" /> Nhắn tin Zalo
                    </a>
                  </div>
                </div>

                <Button
                  disabled
                  className="w-full bg-slate-100 border border-slate-200 text-slate-500 font-bold text-xs py-2.5 cursor-not-allowed opacity-80"
                >
                  ✓ Bạn đang là khách thuê của phòng này
                </Button>
              </div>
            ) : isConfirmedAppointment ? (
              <div className="space-y-3.5 py-1">
                <div className="p-3.5 bg-emerald-50/90 rounded-xl border border-emerald-200 flex items-start gap-3">
                  <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5 text-left flex-1 min-w-0">
                    <h4 className="font-bold text-xs text-emerald-900">
                      Lịch hẹn xem phòng đã xác nhận!
                    </h4>
                    <p className="text-xs font-semibold text-emerald-800">
                      Thời gian: {myLeadForThisRoom?.appointmentTime}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed pt-0.5">
                      Chủ trọ đã sắp xếp thời gian đón bạn. Vui lòng đến đúng giờ để xem phòng thuận tiện.
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Chủ nhà tiếp đón:</span>
                    <strong className="text-slate-900">{landlord.name}</strong>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Số điện thoại:</span>
                    <strong className="text-slate-900">{landlord.phoneNumber}</strong>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex gap-2">
                    <a
                      href={`tel:${landlord.phoneNumber}`}
                      onClick={() => trackInterest("Khách bấm Gọi ngay")}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-[#00897b] hover:bg-[#00796b] text-white font-bold text-xs shadow-2xs transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" /> Gọi điện chủ nhà
                    </a>
                    <a
                      href={`https://zalo.me/${landlord.zaloNumber || landlord.phoneNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => trackInterest("Khách mở chat Zalo")}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors"
                    >
                      <ZaloIcon className="w-3.5 h-3.5" /> Nhắn tin Zalo
                    </a>
                  </div>
                </div>

                <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-800 leading-relaxed">
                  💡 Nếu bạn có việc bận đột xuất cần đổi giờ hẹn hoặc hủy lịch, vui lòng gọi điện hoặc nhắn Zalo trực tiếp cho chủ trọ để hai bên cùng thống nhất.
                </div>

                <Button
                  disabled
                  className="w-full bg-slate-100 border border-slate-200 text-slate-500 font-bold text-xs py-2.5 cursor-not-allowed opacity-80"
                >
                  ✓ Bạn đã có lịch hẹn xem phòng này
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {isPendingAppointment && (
                  <div className="p-3 bg-amber-50/90 border border-amber-300 rounded-xl text-xs space-y-1 text-amber-900">
                    <div className="flex items-center gap-1.5 font-bold">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Yêu cầu hẹn xem hiện tại: {myLeadForThisRoom?.appointmentTime}</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Yêu cầu của bạn đang chờ chủ nhà xác nhận. Nếu bạn muốn thay đổi sang khung giờ khác, hãy chọn ngày và giờ mới bên dưới:
                    </p>
                  </div>
                )}

                {isPastAppointment && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1 text-slate-700">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800">
                      <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>
                        {myLeadForThisRoom?.status === "APPOINTMENT" ||
                        myLeadForThisRoom?.appointmentStatus === "CONFIRMED"
                          ? `Lịch hẹn xem phòng lúc ${myLeadForThisRoom?.appointmentTime} đã qua`
                          : `Yêu cầu hẹn lúc ${myLeadForThisRoom?.appointmentTime} đã quá hạn`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Bạn có thể chọn ngày và giờ mới bên dưới để đặt lịch hẹn xem phòng mới với chủ trọ:
                    </p>
                  </div>
                )}

            <form onSubmit={handleAppointmentSubmit} className="space-y-3">
              <Input
                label="Họ và tên của bạn *"
                placeholder="Nguyễn Văn A"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />

              <Input
                label="Số điện thoại liên hệ *"
                placeholder="0987654321"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                required
              />

              <Input
                label="Ngày xem phòng *"
                type="date"
                min={minDateStr}
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                required
              />

              {/* Lưới chọn khung giờ chẵn 30 phút */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                  <span>
                    Khung giờ xem phòng: <strong className="text-[#e03c31] ml-1">{appointmentTime}</strong>
                  </span>
                  {busyTimes.length > 0 && (
                    <span className="text-[11px] text-slate-400 font-normal">
                      (Chủ nhà có lịch bận trong ngày)
                    </span>
                  )}
                </div>

                <div className="space-y-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                  {/* Buổi Sáng */}
                  <div>
                    <span className="text-[11px] font-medium text-slate-500 block mb-1">
                      Buổi Sáng:
                    </span>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1">
                      {MORNING_SLOTS.map((slot) => {
                        const busy = isSlotBusy(slot);
                        const past = isSlotInPast(slot);
                        const disabled = busy || past;
                        const isSelected = appointmentTime === slot;

                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={disabled}
                            onClick={() => setAppointmentTime(slot)}
                            title={
                              busy
                                ? "Chủ nhà đã có lịch hẹn ở khung giờ này (±30p)"
                                : past
                                ? "Khung giờ đã qua"
                                : undefined
                            }
                            className={`py-1 rounded text-xs font-semibold transition-colors text-center border ${
                              disabled
                                ? "bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed opacity-50"
                                : isSelected
                                ? "bg-[#e03c31] border-[#e03c31] text-white shadow-xs cursor-pointer"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Buổi Chiều & Tối */}
                  <div>
                    <span className="text-[11px] font-medium text-slate-500 block mb-1">
                      Buổi Chiều & Tối:
                    </span>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1">
                      {AFTERNOON_SLOTS.map((slot) => {
                        const busy = isSlotBusy(slot);
                        const past = isSlotInPast(slot);
                        const disabled = busy || past;
                        const isSelected = appointmentTime === slot;

                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={disabled}
                            onClick={() => setAppointmentTime(slot)}
                            title={
                              busy
                                ? "Chủ nhà đã có lịch hẹn ở khung giờ này (±30p)"
                                : past
                                ? "Khung giờ đã qua"
                                : undefined
                            }
                            className={`py-1 rounded text-xs font-semibold transition-colors text-center border ${
                              disabled
                                ? "bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed opacity-50"
                                : isSelected
                                ? "bg-[#e03c31] border-[#e03c31] text-white shadow-xs cursor-pointer"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú thêm (không bắt buộc):
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="VD: Mình muốn xem phòng sau giờ tan làm..."
                  rows={2}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full bg-[#e03c31] hover:bg-[#c93228] font-bold text-xs mt-2 cursor-pointer shadow-xs"
                isLoading={isSubmitting}
                disabled={!isAuthenticated || !isPhoneVerified}
              >
                <Send className="w-4 h-4 mr-1.5" />
                {isPendingAppointment
                  ? "Dời giờ yêu cầu xem phòng"
                  : "Xác nhận Đặt lịch xem phòng"}
              </Button>
            </form>
              </div>
            )}
          </div>
        )}
          </>
        )}

        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 flex items-start gap-2 text-amber-900 text-[11px] leading-relaxed">
          <span className="text-sm">⚠️</span>
          <span>
            <strong>Lưu ý an toàn:</strong> Không nên chuyển khoản tiền cọc khi chưa trực tiếp
            xem phòng và xác minh thông tin chính chủ.
          </span>
        </div>
      </div>
    </Modal>

    {/* In-place Phone Verification Modal */}
    <VerifyPhoneModal
      isOpen={isVerifyOpen}
      onClose={() => setIsVerifyOpen(false)}
      onSuccess={() => {
        setIsVerifyOpen(false);
      }}
      actionType={tab}
    />
  </>
  );
}



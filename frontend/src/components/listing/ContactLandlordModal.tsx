"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Phone, Calendar, MessageSquare, CheckCircle2, Copy, Send, ExternalLink } from "lucide-react";
import { LandlordContact } from "@/types/listing";
import { useLeads } from "@/context/LeadContext";
import { toast } from "sonner";

interface ContactLandlordModalProps {
  isOpen: boolean;
  onClose: () => void;
  landlord: LandlordContact;
  listingTitle: string;
  listingId: string;
}

export function ContactLandlordModal({
  isOpen,
  onClose,
  landlord,
  listingTitle,
  listingId,
}: ContactLandlordModalProps) {
  const { addLead } = useLeads();
  const [tab, setTab] = useState<"PHONE" | "APPOINTMENT" | "ZALO">("PHONE");
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("18:00");
  const [notes, setNotes] = useState("Tôi muốn hẹn xem phòng trực tiếp.");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(landlord.phoneNumber);
    toast.success(`Đã sao chép số điện thoại: ${landlord.phoneNumber}`);
  };

  const handleOpenZalo = () => {
    const zaloNum = landlord.zaloNumber || landlord.phoneNumber;
    window.open(`https://zalo.me/${zaloNum}`, "_blank");
  };

  const handleAppointmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !phoneNumber) {
      toast.error("Vui lòng nhập họ tên và số điện thoại của bạn!");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      addLead({
        customerName,
        phoneNumber,
        listingId,
        listingTitle,
        source: "DIRECT_FORM",
        status: "APPOINTMENT",
        appointmentStatus: "PENDING_CONFIRM",
        notes: `${notes} (Hẹn ngày: ${appointmentDate || "Sớm nhất"} lúc ${appointmentTime})`,
        appointmentTime: appointmentDate ? `${appointmentDate} ${appointmentTime}` : `${new Date().toISOString().split("T")[0]} ${appointmentTime}`,
      });

      setIsSubmitting(false);
      toast.success("Đã gửi yêu cầu đặt lịch hẹn xem phòng tới chủ trọ!");
      onClose();
    }, 600);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title="Liên hệ Chủ trọ"
    >
      <div className="space-y-4">
        {/* Landlord Header Info */}
        <div className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
          <div className="w-12 h-12 rounded-full overflow-hidden relative bg-slate-200 shrink-0">
            {landlord.avatar ? (
              <Image src={landlord.avatar} alt={landlord.name} fill className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-slate-600">
                {landlord.name.charAt(0)}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="font-bold text-sm text-slate-900 truncate">{landlord.name}</h4>
              {landlord.isVerified && (
                <span className="inline-flex items-center gap-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-1.5 py-0.2 rounded">
                  <CheckCircle2 className="w-3 h-3" /> Đã xác thực
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Chủ nhà · {landlord.activeListingsCount || 1} tin đang đăng
            </p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("PHONE")}
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${tab === "PHONE" ? "bg-white text-teal-700 shadow-xs font-bold" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            <Phone className="w-3.5 h-3.5" /> Gọi điện
          </button>
          <button
            type="button"
            onClick={() => setTab("ZALO")}
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${tab === "ZALO" ? "bg-white text-blue-600 shadow-xs font-bold" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Zalo
          </button>
          <button
            type="button"
            onClick={() => setTab("APPOINTMENT")}
            className={`py-1.5 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${tab === "APPOINTMENT" ? "bg-white text-[#e03c31] shadow-xs font-bold" : "text-slate-600 hover:text-slate-900"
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
              Hỏi thêm video phòng thực tế, thương lượng giá hoặc gửi định vị đường đi.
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
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                required
              />
              <Input
                label="Khung giờ mong muốn"
                type="time"
                value={appointmentTime}
                onChange={(e) => setAppointmentTime(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú thêm:</label>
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
              className="w-full bg-[#e03c31] font-bold text-xs mt-2"
              isLoading={isSubmitting}
            >
              <Send className="w-4 h-4 mr-1.5" /> Xác nhận Đặt lịch xem phòng
            </Button>
          </form>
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


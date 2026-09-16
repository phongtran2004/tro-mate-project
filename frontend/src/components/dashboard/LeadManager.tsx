"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Users,
  Search,
  Phone,
  MessageSquare,
  FileSpreadsheet,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  CheckCircle2,
  ExternalLink,
  Check,
  CalendarClock,
  Building,
  Heart,
  Share2,
  Sparkles,
  Key,
  Home,
  Filter,
  MoreVertical,
} from "lucide-react";
import { useLeads } from "@/context/LeadContext";
import { useProperty } from "@/context/PropertyContext";
import { CustomerLead, LeadStatus, AppointmentStatus, InteractionLogItem } from "@/types/lead";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { formatPrice } from "@/lib/utils";
import { toast } from "sonner";

const MORNING_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
];
const AFTERNOON_SLOTS = [
  "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00",
];
const STANDARD_TIME_SLOTS = [...MORNING_SLOTS, ...AFTERNOON_SLOTS];

export function LeadManager() {
  const {
    leads,
    updateLeadStatus,
    updateAppointmentStatus,
    rescheduleAppointment,
    updateLeadNotes,
    deleteLead,
  } = useLeads();

  const { properties, assignTenant } = useProperty();

  const [mainView, setMainView] = useState<"ALL_LEADS" | "APPOINTMENTS">("ALL_LEADS");
  const [activeTab, setActiveTab] = useState<LeadStatus | "ALL">("ALL");
  const [appointmentFilter, setAppointmentFilter] = useState<AppointmentStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");

  // Reschedule Modal State
  const [rescheduleLead, setRescheduleLead] = useState<CustomerLead | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState(STANDARD_TIME_SLOTS[0]);

  const openReschedule = (lead: CustomerLead) => {
    setRescheduleLead(lead);

    // 1. Lấy ngày hẹn hiện tại của khách (nếu có), mặc định là ngày mai
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    const currentDate = lead.appointmentScheduledAt
      ? new Date(lead.appointmentScheduledAt).toISOString().split("T")[0]
      : tomorrowStr;

    // 2. Lấy giờ hẹn hiện tại của khách nếu hợp lệ trong danh sách slot chuẩn, ngược lại lấy slot đầu tiên
    const currentTime = lead.appointmentTime?.split(" ")[0] || "";
    const validTime = STANDARD_TIME_SLOTS.includes(currentTime)
      ? currentTime
      : STANDARD_TIME_SLOTS[0];

    setNewDate(currentDate);
    setNewTime(validTime);
  };

  // Rent Room Modal State
  const [rentingLead, setRentingLead] = useState<CustomerLead | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(properties[0]?.id || "");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [rentStartDate, setRentStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [rentDepositAmount, setRentDepositAmount] = useState(3500000);

  // Filter Leads
  const filteredLeads = leads.filter((lead) => {
    const matchesTab = activeTab === "ALL" || lead.status === activeTab;
    const matchesSearch =
      !searchQuery ||
      lead.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.phoneNumber.includes(searchQuery) ||
      lead.listingTitle.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  // Filter Appointments
  const appointmentLeads = leads.filter((lead) => {
    const hasAppt = !!lead.appointmentTime;
    const matchesStatus =
      appointmentFilter === "ALL" || lead.appointmentStatus === appointmentFilter;
    const matchesSearch =
      !searchQuery ||
      lead.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.phoneNumber.includes(searchQuery) ||
      lead.listingTitle.toLowerCase().includes(searchQuery.toLowerCase());
    return hasAppt && matchesStatus && matchesSearch;
  });

  // Vacant rooms
  const targetProp = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const vacantRooms = targetProp?.rooms.filter((r) => r.status === "VACANT") || [];

  const handleSaveNotes = (id: string) => {
    updateLeadNotes(id, notesDraft);
    setEditingNotesId(null);
  };

  const handleExportExcel = () => {
    toast.success("Đã xuất danh sách khách hàng ra file Excel (.xlsx)");
  };

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleLead || !newDate) {
      toast.error("Vui lòng chọn ngày hẹn mới!");
      return;
    }

    const [year, month, day] = newDate.split("-").map(Number);
    const [hour, minute] = (newTime || "18:00").split(":").map(Number);
    const scheduledDate = new Date(year, month - 1, day, hour || 0, minute || 0);

    if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      toast.error("Thời gian hẹn mới phải ở thời điểm tương lai!");
      return;
    }

    const formattedVi = scheduledDate.toLocaleDateString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    rescheduleAppointment(rescheduleLead.id, formattedVi, scheduledDate.toISOString());
    setRescheduleLead(null);
  };

  const handleOpenRentModal = (lead: CustomerLead) => {
    setRentingLead(lead);
    setRentDepositAmount(lead.listingPrice || 3500000);
    if (properties.length > 0) {
      setSelectedPropertyId(properties[0].id);
      const firstVacant = properties[0].rooms.find((r) => r.status === "VACANT");
      if (firstVacant) setSelectedRoomId(firstVacant.id);
    }
  };

  const handleConfirmRentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rentingLead || !selectedPropertyId || !selectedRoomId) {
      toast.error("Vui lòng chọn phòng trống để bàn giao!");
      return;
    }

    const room = targetProp?.rooms.find((r) => r.id === selectedRoomId);

    assignTenant(selectedPropertyId, selectedRoomId, {
      id: `tenant-${Date.now()}`,
      fullName: rentingLead.customerName,
      phone: rentingLead.phoneNumber,
      startDate: rentStartDate,
      depositAmount: rentDepositAmount,
      monthlyRent: room?.basePrice || rentDepositAmount,
      numberOfResidents: 1,
    });

    updateLeadStatus(rentingLead.id, "RENTED");

    toast.success(
      `Đã chốt hợp đồng và bàn giao phòng ${room?.roomNumber} cho khách ${rentingLead.customerName} thành công!`
    );
    setRentingLead(null);
  };

  return (
    <div className="space-y-4">
      {/* 1. Title & Top Actions (Đồng bộ chuẩn Quản lý tin đăng) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Quản lý khách hàng
        </h1>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#e03c31] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Xuất file Excel</span>
          </button>
        </div>
      </div>

      {/* 2. Search Input & Filter Bar (Đồng bộ chuẩn Quản lý tin đăng) */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Nhập tên khách, số điện thoại, hoặc tiêu đề tin phòng..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
          />
        </div>
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
          <button
            onClick={() => setMainView("ALL_LEADS")}
            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
              mainView === "ALL_LEADS"
                ? "bg-white text-slate-900 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Tất cả khách ({leads.length})
          </button>
          <button
            onClick={() => setMainView("APPOINTMENTS")}
            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
              mainView === "APPOINTMENTS"
                ? "bg-white text-slate-900 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#e03c31]" />
            <span>Lịch hẹn ({leads.filter((l) => l.appointmentTime).length})</span>
          </button>
        </div>
      </div>

      {/* 3. Status Tabs Bar (Đồng bộ chuẩn Quản lý tin đăng) */}
      {mainView === "ALL_LEADS" ? (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: "ALL", label: "Tất cả", count: leads.length },
            { id: "NEW", label: "Mới liên hệ", count: leads.filter((l) => l.status === "NEW").length },
            { id: "CONTACTED", label: "Đã tư vấn", count: leads.filter((l) => l.status === "CONTACTED").length },
            { id: "APPOINTMENT", label: "Đã hẹn xem", count: leads.filter((l) => l.status === "APPOINTMENT").length },
            { id: "RENTED", label: "Đã chốt thuê", count: leads.filter((l) => l.status === "RENTED").length },
            { id: "REJECTED", label: "Hủy / Từ chối", count: leads.filter((l) => l.status === "REJECTED").length },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === t.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: "ALL", label: "Tất cả lịch hẹn" },
            { id: "CONFIRMED", label: "Đã xác nhận" },
            { id: "PENDING_CONFIRM", label: "Chờ xác nhận" },
            { id: "COMPLETED", label: "Đã xem xong" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setAppointmentFilter(t.id as any)}
              className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                appointmentFilter === t.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* 4. Cards List (Đồng bộ chuẩn Quản lý tin đăng) */}
      {mainView === "ALL_LEADS" ? (
        <div className="space-y-3.5">
          {filteredLeads.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-400">
              <Users className="w-12 h-12 mx-auto mb-2 text-slate-300" />
              <p className="font-bold text-sm text-slate-600">Không có khách hàng nào trong mục này</p>
            </div>
          ) : (
            filteredLeads.map((lead) => {
              const isRented = lead.status === "RENTED";
              const isAppointment = lead.status === "APPOINTMENT";
              const isContacted = lead.status === "CONTACTED";
              const isNew = lead.status === "NEW";

              return (
                <div
                  key={lead.id}
                  className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 transition-all hover:border-slate-300 space-y-3.5"
                >
                  {/* Top Bar: Customer Info + Status */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-red-100 text-[#e03c31] font-bold text-sm flex items-center justify-center shrink-0">
                        {lead.customerName.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm sm:text-base text-slate-900">
                            {lead.customerName}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                              isNew
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : isContacted
                                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                : isAppointment
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : isRented
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {lead.status === "NEW" && "MỚI LIÊN HỆ"}
                            {lead.status === "CONTACTED" && "ĐÃ TƯ VẤN"}
                            {lead.status === "APPOINTMENT" && "ĐÃ HẸN XEM"}
                            {lead.status === "RENTED" && "ĐÃ CHỐT THUÊ"}
                            {lead.status === "REJECTED" && "HỦY / KHÔNG PHÙ HỢP"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                          <span className="font-bold text-slate-800">{lead.phoneNumber}</span>
                          {lead.email && <span className="hidden sm:inline">· {lead.email}</span>}
                          <span>· Nguồn: <strong className="text-slate-700 font-semibold">{lead.source}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Change Status Dropdown */}
                    <div className="flex items-center gap-2">
                      <CustomDropdown
                        value={lead.status}
                        options={[
                          { label: "Mới liên hệ", value: "NEW" },
                          { label: "Đã tư vấn", value: "CONTACTED" },
                          { label: "Đã hẹn xem", value: "APPOINTMENT" },
                          { label: "Đã chốt thuê (Bàn giao phòng)", value: "RENTED" },
                          { label: "Không phù hợp / Hủy", value: "REJECTED" },
                        ]}
                        onChange={(val) => {
                          if (val === "RENTED") {
                            handleOpenRentModal(lead);
                          } else {
                            updateLeadStatus(lead.id, val as LeadStatus);
                          }
                        }}
                        variant="filter-white"
                        className="w-48 text-xs"
                      />
                    </div>
                  </div>

                  {/* Middle Content */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                    {/* Left 7 cols: Article & Interaction Activity */}
                    <div className="lg:col-span-7 bg-slate-50 p-3 rounded-lg border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex items-start gap-3">
                        <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden shrink-0 border border-slate-200 bg-slate-100">
                          <Image
                            src={lead.listingImage || "/images/room-fallback.svg"}
                            alt={lead.listingTitle}
                            fill
                            className="object-cover hover:scale-105 transition-transform"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-500">Bài viết quan tâm:</span>
                            {lead.listingPrice && (
                              <span className="font-bold text-[#e03c31]">
                                {formatPrice(lead.listingPrice)}
                              </span>
                            )}
                          </div>

                          <Link
                            href={`/phong-tro/${lead.listingId}`}
                            target="_blank"
                            className="font-bold text-slate-800 hover:text-[#e03c31] line-clamp-2 block text-xs"
                          >
                            {lead.listingTitle} ↗
                          </Link>
                        </div>
                      </div>

                      <div className="pt-1.5 border-t border-slate-200 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] text-slate-400 font-semibold">Hoạt động:</span>
                        {(lead.interactionLogs || []).slice(0, 3).map((log) => (
                          <span
                            key={log.id}
                            className="bg-white text-slate-700 px-2 py-0.5 rounded border border-slate-200 text-[10px] font-medium"
                          >
                            {log.actionLabel}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Right 5 cols: Notes & Appointment */}
                    <div className="lg:col-span-5 flex flex-col justify-between gap-2 text-xs">
                      <div className="p-3 bg-white rounded-lg border border-slate-200 flex-1">
                        {editingNotesId === lead.id ? (
                          <div className="space-y-1.5">
                            <textarea
                              value={notesDraft}
                              onChange={(e) => setNotesDraft(e.target.value)}
                              rows={2}
                              className="w-full text-xs p-2 bg-slate-50 rounded border border-slate-300 outline-none"
                            />
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setEditingNotesId(null)}
                                className="text-xs h-7"
                              >
                                Hủy
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleSaveNotes(lead.id)}
                                className="bg-[#e03c31] text-xs h-7 font-bold"
                              >
                                Lưu
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-slate-600 line-clamp-2">
                              <strong className="text-slate-800 font-semibold">Ghi chú: </strong>
                              {lead.notes}
                            </p>
                            <button
                              onClick={() => {
                                setEditingNotesId(lead.id);
                                setNotesDraft(lead.notes);
                              }}
                              className="text-slate-400 hover:text-slate-700 p-1 shrink-0 cursor-pointer"
                              title="Sửa ghi chú"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {lead.appointmentTime && (
                        <div className="p-2 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 flex items-center justify-between text-[11px] font-bold">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            Hẹn xem: {lead.appointmentTime}
                          </span>
                          <button
                            onClick={() => openReschedule(lead)}
                            className="text-amber-800 hover:underline cursor-pointer"
                          >
                            Đổi lịch
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Action Strip */}
                  <div className="pt-2 flex items-center justify-between gap-2 flex-wrap border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${lead.phoneNumber}`}
                        className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-600" /> Gọi {lead.phoneNumber}
                      </a>
                      <a
                        href={`https://zalo.me/${lead.phoneNumber}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> Nhắn Zalo
                      </a>
                    </div>

                    <div>
                      {!isRented ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenRentModal(lead)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs h-8"
                        >
                          <Key className="w-3.5 h-3.5 mr-1" /> Chốt hợp đồng & Bàn giao phòng
                        </Button>
                      ) : (
                        <Link
                          href="/quan-ly/day-tro"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-300 transition-colors"
                        >
                          <Home className="w-3.5 h-3.5 text-emerald-600" /> Đã chốt thuê · Xem sơ đồ phòng ➔
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* View Lịch Hẹn */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {appointmentLeads.length === 0 ? (
            <div className="col-span-2 p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-400">
              <CalendarClock className="w-12 h-12 mx-auto mb-2 text-slate-300" />
              <p className="font-bold text-sm text-slate-600">Không có lịch hẹn xem phòng nào</p>
            </div>
          ) : (
            appointmentLeads.map((lead) => (
              <div
                key={lead.id}
                className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>{lead.appointmentTime}</span>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        lead.appointmentStatus === "CONFIRMED"
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : lead.appointmentStatus === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : lead.appointmentStatus === "CANCELLED"
                          ? "bg-slate-100 text-slate-600 border border-slate-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {lead.appointmentStatus === "CONFIRMED"
                        ? "ĐÃ XÁC NHẬN"
                        : lead.appointmentStatus === "COMPLETED"
                        ? "ĐÃ XEM PHÒNG"
                        : lead.appointmentStatus === "CANCELLED"
                        ? "ĐÃ HỦY HẸN"
                        : "CHỜ XÁC NHẬN"}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{lead.customerName}</h4>
                    <p className="text-xs text-slate-500 font-semibold">{lead.phoneNumber}</p>
                  </div>

                  <div className="flex items-center gap-2.5 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="relative w-12 h-12 rounded-md overflow-hidden shrink-0 border border-slate-200 bg-slate-100">
                      <Image
                        src={lead.listingImage || "/images/room-fallback.svg"}
                        alt={lead.listingTitle}
                        fill
                        className="object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                        }}
                      />
                    </div>
                    <p className="text-xs text-slate-700 font-medium line-clamp-2 flex-1">
                      {lead.listingTitle}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${lead.phoneNumber}`}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-800 p-2 rounded-lg text-xs"
                      title="Gọi điện"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={`https://zalo.me/${lead.phoneNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-blue-50 hover:bg-blue-100 text-blue-700 p-2 rounded-lg text-xs"
                      title="Nhắn Zalo"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {lead.appointmentStatus === "PENDING_CONFIRM" && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => updateAppointmentStatus(lead.id, "CONFIRMED")}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold h-8 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" /> Xác nhận lịch
                      </Button>
                    )}

                    {lead.appointmentStatus === "CONFIRMED" && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => updateAppointmentStatus(lead.id, "COMPLETED")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold h-8 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" /> Đã xem phòng
                      </Button>
                    )}

                    {lead.appointmentStatus === "COMPLETED" && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleOpenRentModal(lead)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold h-8 cursor-pointer"
                      >
                        <Key className="w-3.5 h-3.5 mr-1" /> Bàn giao phòng
                      </Button>
                    )}

                    {lead.appointmentStatus !== "COMPLETED" && lead.appointmentStatus !== "CANCELLED" && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openReschedule(lead)}
                          className="text-xs h-8 cursor-pointer"
                        >
                          Đổi lịch
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateAppointmentStatus(lead.id, "CANCELLED")}
                          className="text-xs h-8 text-rose-600 hover:bg-rose-50 border-rose-200 cursor-pointer"
                        >
                          Hủy hẹn
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal Reschedule */}
      <Modal
        isOpen={!!rescheduleLead}
        onClose={() => setRescheduleLead(null)}
        title="Đổi Lịch Hẹn Xem Phòng"
        maxWidth="md"
      >
        {rescheduleLead && (
          <form onSubmit={handleRescheduleSubmit} className="space-y-4">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <p className="text-slate-600">
                Khách hàng: <strong className="text-slate-900">{rescheduleLead.customerName}</strong> ({rescheduleLead.phoneNumber})
              </p>
              {rescheduleLead.listingTitle && (
                <p className="text-slate-500 mt-1 truncate">
                  Phòng: <span className="font-medium text-slate-700">{rescheduleLead.listingTitle}</span>
                </p>
              )}
            </div>

            <div>
              <Input
                label="Ngày hẹn mới *"
                type="date"
                min={new Date().toISOString().split("T")[0]}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
            </div>

            {/* Lưới chọn khung giờ chẵn 30 phút đồng bộ hệ thống */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                <span>
                  Khung giờ hẹn mới: <strong className="text-[#e03c31] ml-1 text-sm">{newTime}</strong>
                </span>
                <span className="text-[11px] text-slate-400 font-normal">
                  (Khung giờ 30 phút chuẩn hóa)
                </span>
              </div>

              <div className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
                {/* Buổi Sáng */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                    Buổi Sáng:
                  </span>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {MORNING_SLOTS.map((slot) => {
                      const isSelected = newTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setNewTime(slot)}
                          className={`py-1.5 rounded-lg text-xs font-semibold transition-all text-center border cursor-pointer ${
                            isSelected
                              ? "bg-[#e03c31] border-[#e03c31] text-white shadow-xs font-bold"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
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
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                    Buổi Chiều & Tối:
                  </span>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {AFTERNOON_SLOTS.map((slot) => {
                      const isSelected = newTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setNewTime(slot)}
                          className={`py-1.5 rounded-lg text-xs font-semibold transition-all text-center border cursor-pointer ${
                            isSelected
                              ? "bg-[#e03c31] border-[#e03c31] text-white shadow-xs font-bold"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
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

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" size="sm" onClick={() => setRescheduleLead(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31] hover:bg-[#c93228] font-bold">
                Lưu lịch hẹn mới
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Rent Assignment */}
      <Modal
        isOpen={!!rentingLead}
        onClose={() => setRentingLead(null)}
        title="Bàn Giao & Chốt Hợp Đồng Thuê Phòng"
        maxWidth="md"
      >
        {rentingLead && (
          <form onSubmit={handleConfirmRentSubmit} className="space-y-4">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <p className="font-bold text-slate-900">
                Khách thuê: {rentingLead.customerName} ({rentingLead.phoneNumber})
              </p>
              <p className="text-slate-500 mt-0.5 line-clamp-1">
                Quan tâm: {rentingLead.listingTitle}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1. Chọn Dãy trọ / Tòa nhà *
                </label>
                <CustomDropdown
                  value={selectedPropertyId}
                  options={properties.map((p) => ({ label: p.name, value: p.id }))}
                  onChange={(val) => {
                    setSelectedPropertyId(val);
                    const prop = properties.find((p) => p.id === val);
                    const firstVacant = prop?.rooms.find((r) => r.status === "VACANT");
                    if (firstVacant) setSelectedRoomId(firstVacant.id);
                  }}
                  variant="filter-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  2. Chọn Phòng trống để bàn giao *
                </label>
                {vacantRooms.length === 0 ? (
                  <p className="text-xs text-rose-600 font-bold bg-rose-50 p-2.5 rounded-lg border border-rose-200">
                    Dãy trọ này hiện không còn phòng trống! Vui lòng chọn dãy trọ khác.
                  </p>
                ) : (
                  <CustomDropdown
                    value={selectedRoomId}
                    options={vacantRooms.map((r) => ({
                      label: `${r.roomNumber} (Tầng ${r.floor} · ${formatPrice(r.basePrice)})`,
                      value: r.id,
                    }))}
                    onChange={(val) => setSelectedRoomId(val)}
                    variant="filter-white"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Ngày bắt đầu ở"
                  type="date"
                  value={rentStartDate}
                  onChange={(e) => setRentStartDate(e.target.value)}
                  required
                />
                <Input
                  label="Tiền cọc giữ phòng (VNĐ)"
                  type="number"
                  value={rentDepositAmount}
                  onChange={(e) => setRentDepositAmount(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setRentingLead(null)}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={vacantRooms.length === 0}
                variant="primary"
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                <Key className="w-3.5 h-3.5 mr-1" /> Xác nhận bàn giao phòng
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

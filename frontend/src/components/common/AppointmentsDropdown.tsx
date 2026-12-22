"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarCheck, Clock, Phone, ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useGetMyLeadsQuery } from "@/store/api/leadApi";
import { formatPrice } from "@/lib/utils";
import { ZaloIcon } from "@/components/common/ZaloIcon";

export function AppointmentsDropdown() {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  const { data: myRenterLeads = [], isLoading } = useGetMyLeadsQuery(
    { scope: "renter" },
    { skip: !isAuthenticated }
  );

  // Lấy các bài đăng mà người dùng có lịch hẹn
  const appointments = myRenterLeads.filter((l) => Boolean(l.appointmentTime));

  const handleOpen = () => {
    if (!isAuthenticated) {
      openAuthModal("LOGIN");
      return;
    }
    setIsOpen(!isOpen);
  };

  return (
    <div className="sm:relative">
      <button
        type="button"
        onClick={handleOpen}
        className="relative p-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        title="Lịch hẹn xem phòng của tôi"
        aria-label="Lịch hẹn xem phòng"
      >
        <CalendarCheck className="w-5 h-5" />
        {isAuthenticated && appointments.length > 0 && (
          <span className="absolute top-1 right-1 bg-[#e03c31] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white">
            {appointments.length > 9 ? "9+" : appointments.length}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
          <div className="absolute left-2 right-2 top-full sm:left-auto sm:right-0 sm:top-auto mt-2 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 z-40 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
            {/* Header đồng bộ với SavedDropdown & NotificationDropdown */}
            <div className="p-3.5 pb-2 border-b border-slate-100 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900">Lịch hẹn xem phòng</h4>
              <span className="text-[11px] font-semibold text-slate-400">
                {appointments.length} phòng đã hẹn
              </span>
            </div>

            {/* Danh sách lịch hẹn */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {isLoading ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Đang tải danh sách lịch hẹn...
                </div>
              ) : appointments.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                  <CalendarCheck className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="font-medium text-slate-600">Bạn chưa đặt lịch hẹn xem phòng nào</p>
                  <p className="text-[11px] text-slate-400">
                    Khi đặt lịch xem phòng với chủ trọ, thông tin ngày giờ sẽ hiển thị tại đây.
                  </p>
                </div>
              ) : (
                appointments.slice(0, 4).map((item) => {
                  const cleanPhone = (item.landlord?.phoneNumber || item.phoneNumber || "").replace(/\D/g, "");
                  const landlordName = item.landlord?.name || "Chủ bài đăng";

                  return (
                    <div key={item.id} className="p-3 hover:bg-slate-50/80 transition-colors space-y-2">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-12 rounded-lg overflow-hidden relative bg-slate-100 shrink-0 border border-slate-200">
                          <Image
                            src={item.listingImage || "/images/room-fallback.svg"}
                            alt={item.listingTitle}
                            fill
                            className="object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/phong-tro/${item.listingId}`}
                            onClick={() => setIsOpen(false)}
                            className="font-bold text-xs text-slate-800 line-clamp-1 hover:text-[#e03c31]"
                          >
                            {item.listingTitle}
                          </Link>
                          {item.listingPrice && (
                            <p className="text-xs font-bold text-[#e03c31] mt-0.5">
                              {formatPrice(item.listingPrice)}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Dải thông tin ngày giờ & liên hệ chủ trọ */}
                      <div className="flex items-center justify-between gap-1.5 pt-1 text-[11px]">
                        <span className="text-slate-600 flex items-center gap-1 font-semibold">
                          <Clock className="w-3 h-3 text-[#e03c31]" />
                          {item.appointmentTime}
                        </span>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            item.appointmentStatus === "CONFIRMED"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : item.appointmentStatus === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : item.appointmentStatus === "CANCELLED"
                              ? "bg-slate-100 text-slate-500 border border-slate-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {item.appointmentStatus === "CONFIRMED"
                            ? "Đã xác nhận"
                            : item.appointmentStatus === "COMPLETED"
                            ? "Đã xem phòng"
                            : item.appointmentStatus === "CANCELLED"
                            ? "Đã hủy"
                            : "Chờ duyệt"}
                        </span>
                      </div>

                      {/* Hàng gọi/Zalo chủ nhà */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                        <span className="truncate max-w-[150px]" title={landlordName}>
                          Chủ trọ: <strong className="text-slate-700">{landlordName}</strong>
                        </span>
                        {cleanPhone && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={`tel:${cleanPhone}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
                              title={`Gọi cho ${landlordName}`}
                            >
                              <Phone className="w-3 h-3 text-emerald-600" />
                              <span>Gọi</span>
                            </a>
                            <a
                              href={`https://zalo.me/${cleanPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition-colors"
                              title={`Nhắn Zalo với ${landlordName}`}
                            >
                              <ZaloIcon className="w-3 h-3" />
                              <span>Zalo</span>
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer đồng bộ chuẩn với SavedDropdown */}
            <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
              <Link
                href="/tin-da-luu?tab=APPOINTMENTS"
                onClick={() => setIsOpen(false)}
                className="text-xs text-[#e03c31] font-bold hover:underline flex items-center justify-center gap-1"
              >
                Xem tất cả ({appointments.length}) <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

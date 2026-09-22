"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Heart,
  Clock,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
  Phone,
  ExternalLink,
} from "lucide-react";
import { useSaved } from "@/context/SavedContext";
import { useAuth } from "@/context/AuthContext";
import { useGetMyLeadsQuery } from "@/store/api/leadApi";
import { ListingCard } from "@/components/listing/ListingCard";
import { AuthRequiredState } from "@/components/common/AuthRequiredState";
import { ZaloIcon } from "@/components/common/ZaloIcon";
import { formatPrice } from "@/lib/utils";

const PAGE_SIZE = 8;

function SavedListingsContent() {
  const searchParams = useSearchParams();
  const { savedListings, viewHistory } = useSaved();
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<"SAVED" | "APPOINTMENTS" | "HISTORY">("SAVED");

  // Fetch lịch hẹn người dùng đã đặt
  const { data: myRenterLeads = [], isLoading: isLeadsLoading } = useGetMyLeadsQuery(
    { scope: "renter" },
    { skip: !isAuthenticated }
  );
  const appointments = myRenterLeads.filter((l) => Boolean(l.appointmentTime));

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "APPOINTMENTS") {
      setActiveTab("APPOINTMENTS");
    } else if (tabParam === "HISTORY") {
      setActiveTab("HISTORY");
    } else if (tabParam === "SAVED") {
      setActiveTab("SAVED");
    }
  }, [searchParams]);

  // Pagination states
  const [savedPage, setSavedPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);

  // ── 1. Unauthenticated Guard ──
  if (!isAuthenticated) {
    return (
      <AuthRequiredState
        title="Yêu cầu đăng nhập tài khoản"
        description="Tính năng lưu tin phòng trọ, xem lịch hẹn và lịch sử phòng đã xem chỉ dành riêng cho thành viên đã đăng nhập tài khoản Trọ Mate."
      />
    );
  }

  // ── 2. Authenticated State: Calculate Pagination ──
  const totalSavedPages = Math.max(1, Math.ceil(savedListings.length / PAGE_SIZE));
  const currentSavedPage = Math.min(savedPage, totalSavedPages);
  const pagedSavedListings = savedListings.slice(
    (currentSavedPage - 1) * PAGE_SIZE,
    currentSavedPage * PAGE_SIZE,
  );

  const totalHistoryPages = Math.max(1, Math.ceil(viewHistory.length / PAGE_SIZE));
  const currentHistoryPage = Math.min(historyPage, totalHistoryPages);
  const pagedHistoryListings = viewHistory.slice(
    (currentHistoryPage - 1) * PAGE_SIZE,
    currentHistoryPage * PAGE_SIZE,
  );

  const handleTabChange = (tab: "SAVED" | "APPOINTMENTS" | "HISTORY") => {
    setActiveTab(tab);
    setSavedPage(1);
    setHistoryPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Quản lý tin lưu & Lịch hẹn xem phòng
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Xem lại các phòng trọ bạn đã yêu thích, lịch hẹn đi xem phòng và lịch sử các phòng đã duyệt
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs sm:text-sm font-semibold overflow-x-auto">
        <button
          onClick={() => handleTabChange("SAVED")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === "SAVED"
              ? "border-[#e03c31] text-[#e03c31] font-bold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>Tin đã lưu ({savedListings.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("APPOINTMENTS")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === "APPOINTMENTS"
              ? "border-[#e03c31] text-[#e03c31] font-bold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Lịch hẹn xem phòng ({appointments.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("HISTORY")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === "HISTORY"
              ? "border-[#e03c31] text-[#e03c31] font-bold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Lịch sử đã xem ({viewHistory.length})</span>
        </button>
      </div>

      {/* Content: TAB 1 - TIN ĐÃ LƯU */}
      {activeTab === "SAVED" && (
        savedListings.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
            <Heart className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="font-bold text-base text-slate-800">Bạn chưa lưu tin đăng phòng trọ nào</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Bấm vào biểu tượng trái tim ở các tin đăng phòng trọ để lưu lại và so sánh giá dễ dàng.
            </p>
            <Link
              href="/phong-tro"
              className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              Khám phá phòng trọ ngay <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {pagedSavedListings.map((item) => (
                <ListingCard key={item.id} listing={item} layout="grid" />
              ))}
            </div>

            {/* Pagination for Saved */}
            {totalSavedPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-500">
                  Hiển thị {(currentSavedPage - 1) * PAGE_SIZE + 1} -{" "}
                  {Math.min(currentSavedPage * PAGE_SIZE, savedListings.length)} trong số{" "}
                  <span className="font-semibold text-slate-700">{savedListings.length}</span> tin đã lưu
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setSavedPage((p) => Math.max(1, p - 1))}
                    disabled={currentSavedPage === 1}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-600" />
                  </button>

                  {Array.from({ length: totalSavedPages }).map((_, idx) => {
                    const pageNum = idx + 1;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setSavedPage(pageNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          currentSavedPage === pageNum
                            ? "bg-[#e03c31] text-white font-bold"
                            : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => setSavedPage((p) => Math.min(totalSavedPages, p + 1))}
                    disabled={currentSavedPage === totalSavedPages}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Trang sau"
                  >
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* Content: TAB 2 - LỊCH HẸN XEM PHÒNG */}
      {activeTab === "APPOINTMENTS" && (
        appointments.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
            <CalendarCheck className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="font-bold text-base text-slate-800">Bạn chưa đặt lịch hẹn xem phòng nào</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Khi tìm thấy phòng ưng ý, bấm vào &quot;Hẹn xem phòng&quot; tại trang chi tiết để đặt lịch trực tiếp với chủ trọ.
            </p>
            <Link
              href="/phong-tro"
              className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              Tìm phòng để đặt lịch ngay <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {appointments.map((item) => {
              const cleanPhone = (item.landlord?.phoneNumber || item.phoneNumber || "").replace(/\D/g, "");
              const landlordName = item.landlord?.name || "Chủ bài đăng";

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3 hover:border-slate-300 transition-all"
                >
                  {/* Top Bar */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <Clock className="w-3.5 h-3.5 text-[#e03c31]" />
                      <span>{item.appointmentTime}</span>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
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
                        ? "Đã xác nhận lịch"
                        : item.appointmentStatus === "COMPLETED"
                        ? "Đã xem phòng xong"
                        : item.appointmentStatus === "CANCELLED"
                        ? "Đã hủy hẹn"
                        : "Chờ chủ nhà xác nhận"}
                    </span>
                  </div>

                  {/* Room details */}
                  <div className="flex items-start gap-3">
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0 border border-slate-200 bg-slate-100">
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
                    <div className="flex-1 min-w-0 space-y-1">
                      <Link
                        href={`/phong-tro/${item.listingId}`}
                        className="font-bold text-sm text-slate-900 hover:text-[#e03c31] line-clamp-2"
                      >
                        {item.listingTitle}
                      </Link>
                      {item.listingPrice && (
                        <p className="font-bold text-sm text-[#e03c31]">
                          {formatPrice(item.listingPrice)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Landlord Contact Bar */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-xs">
                    <span className="text-slate-600">
                      Chủ trọ: <strong className="text-slate-800">{landlordName}</strong>
                    </span>

                    <div className="flex items-center gap-1.5">
                      {cleanPhone && (
                        <>
                          <a
                            href={`tel:${cleanPhone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-600" /> Gọi
                          </a>
                          <a
                            href={`https://zalo.me/${cleanPhone}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs transition-colors"
                          >
                            <ZaloIcon className="w-3.5 h-3.5" /> Zalo
                          </a>
                        </>
                      )}
                      <Link
                        href={`/phong-tro/${item.listingId}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-700 font-medium text-xs transition-colors"
                      >
                        <span>Chi tiết</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Content: TAB 3 - LỊCH SỬ ĐÃ XEM */}
      {activeTab === "HISTORY" && (
        viewHistory.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
            <Clock className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="font-bold text-base text-slate-800">Chưa có lịch sử xem phòng</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Các phòng trọ bạn bấm vào xem chi tiết sẽ được tự động lưu vào đây để bạn dễ dàng tìm lại.
            </p>
            <Link
              href="/phong-tro"
              className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              Xem danh sách phòng trọ <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {pagedHistoryListings.map((item) => (
                <ListingCard key={item.id} listing={item} layout="grid" />
              ))}
            </div>

            {/* Pagination for History */}
            {totalHistoryPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-500">
                  Hiển thị {(currentHistoryPage - 1) * PAGE_SIZE + 1} -{" "}
                  {Math.min(currentHistoryPage * PAGE_SIZE, viewHistory.length)} trong số{" "}
                  <span className="font-semibold text-slate-700">{viewHistory.length}</span> tin đã xem gần nhất
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    disabled={currentHistoryPage === 1}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-600" />
                  </button>

                  {Array.from({ length: totalHistoryPages }).map((_, idx) => {
                    const pageNum = idx + 1;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setHistoryPage(pageNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          currentHistoryPage === pageNum
                            ? "bg-[#e03c31] text-white font-bold"
                            : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                    disabled={currentHistoryPage === totalHistoryPages}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Trang sau"
                  >
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

export default function SavedListingsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-slate-400 text-sm">
          Đang tải thông tin...
        </div>
      }
    >
      <SavedListingsContent />
    </Suspense>
  );
}

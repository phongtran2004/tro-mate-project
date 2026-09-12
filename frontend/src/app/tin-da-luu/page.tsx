"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, Clock, ArrowRight, Lock, LogIn, ChevronLeft, ChevronRight, UserPlus } from "lucide-react";
import { useSaved } from "@/context/SavedContext";
import { useAuth } from "@/context/AuthContext";
import { ListingCard } from "@/components/listing/ListingCard";
import { Button } from "@/components/ui/Button";

const PAGE_SIZE = 8;

export default function SavedListingsPage() {
  const { savedListings, viewHistory } = useSaved();
  const { isAuthenticated, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<"SAVED" | "HISTORY">("SAVED");

  // Pagination states
  const [savedPage, setSavedPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);

  // ── 1. Unauthenticated Guard ──
  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center mx-auto shadow-inner">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Yêu cầu đăng nhập tài khoản
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Tính năng lưu tin phòng trọ và xem lại lịch sử các phòng đã duyệt chỉ dành riêng cho thành viên đã đăng nhập tài khoản Trọ Mate.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              onClick={() => openAuthModal("LOGIN")}
              className="w-full sm:w-auto bg-[#e03c31] hover:bg-[#c82b21] text-white px-6 py-2.5 text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" /> Đăng nhập ngay
            </Button>
            <Button
              variant="outline"
              onClick={() => openAuthModal("REGISTER")}
              className="w-full sm:w-auto border-slate-300 text-slate-700 hover:bg-slate-50 px-6 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" /> Đăng ký tài khoản
            </Button>
          </div>

          <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400">
            Trọ Mate • Nền tảng tìm kiếm và quản lý phòng trọ minh bạch, tiện lợi
          </div>
        </div>
      </div>
    );
  }

  // ── 2. Authenticated State: Calculate Pagination ──
  // Saved listings pagination
  const totalSavedPages = Math.max(1, Math.ceil(savedListings.length / PAGE_SIZE));
  const currentSavedPage = Math.min(savedPage, totalSavedPages);
  const pagedSavedListings = savedListings.slice(
    (currentSavedPage - 1) * PAGE_SIZE,
    currentSavedPage * PAGE_SIZE,
  );

  // History listings (strictly limited to 20 recent items in SavedContext)
  const totalHistoryPages = Math.max(1, Math.ceil(viewHistory.length / PAGE_SIZE));
  const currentHistoryPage = Math.min(historyPage, totalHistoryPages);
  const pagedHistoryListings = viewHistory.slice(
    (currentHistoryPage - 1) * PAGE_SIZE,
    currentHistoryPage * PAGE_SIZE,
  );

  const handleTabChange = (tab: "SAVED" | "HISTORY") => {
    setActiveTab(tab);
    setSavedPage(1);
    setHistoryPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Tin đăng đã lưu & Lịch sử xem
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Xem lại các phòng trọ bạn đã yêu thích hoặc 20 tin đã xem gần đây
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs sm:text-sm font-semibold">
        <button
          onClick={() => handleTabChange("SAVED")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === "SAVED"
              ? "border-[#e03c31] text-[#e03c31] font-bold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>Tin đã lưu ({savedListings.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("HISTORY")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === "HISTORY"
              ? "border-[#e03c31] text-[#e03c31] font-bold"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Lịch sử đã xem ({viewHistory.length})</span>
        </button>
      </div>

      {/* Content */}
      {activeTab === "SAVED" ? (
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
            {/* Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {pagedSavedListings.map((item) => (
                <ListingCard key={item.id} listing={item} layout="grid" />
              ))}
            </div>

            {/* Pagination for Saved Listings */}
            {totalSavedPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-500">
                  Hiển thị {(currentSavedPage - 1) * PAGE_SIZE + 1} -{" "}
                  {Math.min(currentSavedPage * PAGE_SIZE, savedListings.length)} trong tổng số{" "}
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
      ) : (
        <div className="space-y-6">
          {viewHistory.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
              <Clock className="w-12 h-12 mx-auto text-slate-300" />
              <h3 className="font-bold text-base text-slate-800">Chưa có lịch sử xem phòng trọ</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Khi bạn xem chi tiết các phòng trọ, danh sách các phòng đã xem gần đây sẽ xuất hiện tại đây.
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
              {/* Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {pagedHistoryListings.map((item) => (
                  <ListingCard key={item.id} listing={item} layout="grid" />
                ))}
              </div>

              {/* Pagination for History Listings */}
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
          )}
        </div>
      )}
    </div>
  );
}



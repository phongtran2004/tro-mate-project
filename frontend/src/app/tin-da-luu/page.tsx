"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, Clock, Trash2, ArrowRight } from "lucide-react";
import { useSaved } from "@/context/SavedContext";
import { ListingCard } from "@/components/listing/ListingCard";
import { Button } from "@/components/ui/Button";

export default function SavedListingsPage() {
  const { savedListings, viewHistory, clearHistory } = useSaved();
  const [activeTab, setActiveTab] = useState<"SAVED" | "HISTORY">("SAVED");

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Tin đăng đã lưu & Lịch sử xem
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Xem lại các phòng trọ bạn đã yêu thích hoặc đã duyệt qua gần đây
          </p>
        </div>

        {activeTab === "HISTORY" && viewHistory.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearHistory}
            className="text-xs text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1" /> Xóa lịch sử đã xem
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs sm:text-sm font-semibold">
        <button
          onClick={() => setActiveTab("SAVED")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${activeTab === "SAVED"
              ? "border-[#e03c31] text-[#e03c31] font-bold"
              : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
        >
          <Heart className="w-4 h-4" />
          <span>Tin đã lưu ({savedListings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("HISTORY")}
          className={`pb-3 px-4 border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${activeTab === "HISTORY"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {savedListings.map((item) => (
              <ListingCard key={item.id} listing={item} layout="grid" />
            ))}
          </div>
        )
      ) : viewHistory.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200 space-y-3">
          <Clock className="w-12 h-12 mx-auto text-slate-300" />
          <h3 className="font-bold text-base text-slate-800">Chưa có lịch sử xem phòng trọ</h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {viewHistory.map((item) => (
            <ListingCard key={item.id} listing={item} layout="grid" />
          ))}
        </div>
      )}
    </div>
  );
}


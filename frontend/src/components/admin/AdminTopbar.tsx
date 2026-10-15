"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search, Bell, ExternalLink } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function AdminTopbar() {
  const { user } = useAuth();
  const [searchValue, setSearchValue] = useState("");

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      {/* Cột trái: Quick Search */}
      <div className="flex items-center gap-4">
        <div className="relative w-64 sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Tìm nhanh mã GD (MEM-...), email, SĐT..."
            className="h-9 w-full rounded-md border border-slate-200 bg-[#f8fafc] pl-9 pr-12 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none transition-all"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Cột phải: Tác vụ nhanh & Thông báo */}
      <div className="flex items-center gap-3">
        <Link
          href="/"
          target="_blank"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
        >
          <span>Xem sàn tìm phòng</span>
          <ExternalLink className="size-3.5 text-slate-400" />
        </Link>

        <button
          type="button"
          aria-label="Thông báo hệ thống"
          className="relative flex size-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer shadow-xs transition-colors"
        >
          <Bell className="size-4" />
          <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#e03c31] opacity-75"></span>
            <span className="relative inline-flex size-2.5 rounded-full bg-[#e03c31]"></span>
          </span>
        </button>
      </div>
    </header>
  );
}

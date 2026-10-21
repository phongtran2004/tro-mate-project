"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Bell } from "lucide-react";

export function AdminTopbar() {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Shortcut Ctrl+K / Cmd+K để focus vào ô tìm kiếm toàn cục
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchValue.trim()) return;
    router.push(`/admin/tin-dang?search=${encodeURIComponent(searchValue.trim())}`);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6">
      {/* Cột trái: Logo Brand Trọ Mate đồng bộ toàn hệ thống */}
      <div className="flex items-center gap-6">
        <Link href="/admin" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg overflow-hidden relative shadow-xs">
            <Image src="/logo.jpg" alt="Trọ Mate" width={32} height={32} className="object-cover" priority />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-base tracking-tight text-slate-900 leading-none">
              Trọ<span className="text-[#e03c31]">Mate</span>
            </span>
            <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase">Cổng Quản Trị</span>
          </div>
        </Link>
      </div>

      {/* Cột giữa: Quick Global Search */}
      <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center flex-1 max-w-md mx-6">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Tìm kiếm tin đăng, chủ trọ, mã tin..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-[#f8fafc] pl-10 pr-12 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#e03c31] focus:bg-white focus:outline-none transition-all"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
            Ctrl K
          </kbd>
        </div>
      </form>

      {/* Cột phải: Chỉ giữ lại Chuông thông báo gọn gàng */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Thông báo hệ thống"
          className="relative flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer shadow-xs transition-colors"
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

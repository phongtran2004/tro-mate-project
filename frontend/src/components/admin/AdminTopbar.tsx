"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Bell,
  X,
  Loader2,
  Home,
  User,
  ArrowRight,
  Phone,
} from "lucide-react";
import {
  useGetAdminListingsQuery,
  useGetAdminUsersQuery,
  AdminListing,
  AdminUser,
} from "@/store/api/adminApi";
import { formatPrice, cn } from "@/lib/utils";

const VIP_LABELS: Record<string, { label: string; className: string }> = {
  VIP_DIAMOND: { label: "Kim Cương", className: "bg-rose-50 text-rose-700 border-rose-200" },
  VIP_GOLD: { label: "VIP Vàng", className: "bg-amber-50 text-amber-700 border-amber-200" },
  VIP_SILVER: { label: "VIP Bạc", className: "bg-slate-100 text-slate-700 border-slate-200" },
  NORMAL: { label: "Thường", className: "bg-slate-50 text-slate-500 border-slate-200" },
};

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  PUBLISHED: { label: "Hiển thị", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "Chờ duyệt", className: "bg-amber-50 text-amber-700 border-amber-200" },
  REJECTED: { label: "Từ chối", className: "bg-rose-50 text-rose-700 border-rose-200" },
  HIDDEN: { label: "Tạm ẩn", className: "bg-slate-100 text-slate-600 border-slate-200" },
  EXPIRED: { label: "Hết hạn", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  DRAFT: { label: "Nháp", className: "bg-zinc-50 text-zinc-500 border-zinc-200" },
};

export function AdminTopbar() {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchValue.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchValue]);

  // Query search API
  const { data: listingsData, isFetching: isFetchingListings } = useGetAdminListingsQuery(
    { search: debouncedQuery, limit: 4 },
    { skip: !debouncedQuery }
  );

  const { data: usersData, isFetching: isFetchingUsers } = useGetAdminUsersQuery(
    { search: debouncedQuery, limit: 4 },
    { skip: !debouncedQuery }
  );

  const isLoading = isFetchingListings || isFetchingUsers;
  const listings = listingsData?.items || [];
  const users = usersData?.items || [];
  const hasResults = listings.length > 0 || users.length > 0;

  // Shortcut Ctrl+K / Cmd+K to focus search input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === "Escape") {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchValue.trim()) return;
    setIsOpen(false);
    router.push(`/admin/tin-dang?search=${encodeURIComponent(searchValue.trim())}`);
  };

  const handleSelectListing = (listing: AdminListing) => {
    setIsOpen(false);
    router.push(`/admin/tin-dang?search=${encodeURIComponent(listing.id.slice(0, 8))}`);
  };

  const handleSelectUser = (user: AdminUser) => {
    setIsOpen(false);
    const query = user.phoneNumber?.number || user.fullName;
    router.push(`/admin/nguoi-dung?search=${encodeURIComponent(query)}`);
  };

  const handleViewAllListings = () => {
    setIsOpen(false);
    router.push(`/admin/tin-dang?search=${encodeURIComponent(searchValue.trim())}`);
  };

  const handleViewAllUsers = () => {
    setIsOpen(false);
    router.push(`/admin/nguoi-dung?search=${encodeURIComponent(searchValue.trim())}`);
  };

  const handleClear = () => {
    setSearchValue("");
    setDebouncedQuery("");
    inputRef.current?.focus();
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

      {/* Cột giữa: Quick Global Search with Live Popover */}
      <div ref={containerRef} className="hidden sm:flex items-center flex-1 max-w-xl mx-6 relative">
        <form onSubmit={handleSearchSubmit} className="w-full">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={searchValue}
              onFocus={() => {
                if (searchValue.trim().length > 0) setIsOpen(true);
              }}
              onChange={(e) => {
                setSearchValue(e.target.value);
                if (e.target.value.trim().length > 0) {
                  setIsOpen(true);
                } else {
                  setIsOpen(false);
                }
              }}
              placeholder="Tìm kiếm tin đăng, chủ trọ, mã tin, SĐT..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-[#f8fafc] pl-10 pr-20 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#e03c31] focus:bg-white focus:outline-none transition-all shadow-2xs"
            />

            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {isLoading && (
                <Loader2 className="size-3.5 animate-spin text-slate-400" />
              )}
              {searchValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="p-0.5 text-slate-400 hover:text-slate-600 rounded transition-colors cursor-pointer"
                  title="Xóa tìm kiếm"
                >
                  <X className="size-3.5" />
                </button>
              )}
              <kbd className="pointer-events-none hidden md:inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                Ctrl K
              </kbd>
            </div>
          </div>
        </form>

        {/* Live Search Results Dropdown */}
        {isOpen && searchValue.trim().length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-2 z-50 rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden divide-y divide-slate-100 max-h-[75vh] flex flex-col">
            {/* Header info bar */}
            <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50/80 text-[11px] text-slate-500 font-medium">
              <span>
                Kết quả tìm kiếm cho:{" "}
                <strong className="text-slate-900 font-semibold">&ldquo;{debouncedQuery || searchValue}&rdquo;</strong>
              </span>
              {isLoading ? (
                <span className="inline-flex items-center gap-1 text-[#e03c31]">
                  <Loader2 className="size-3 animate-spin" /> Đang tra cứu...
                </span>
              ) : (
                <span>
                  {(listingsData?.total || 0) + (usersData?.total || 0)} kết quả
                </span>
              )}
            </div>

            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {/* Tin đăng Section */}
              {listings.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Home className="size-3.5 text-slate-500" /> Tin đăng ({listingsData?.total || 0})
                    </span>
                    <button
                      type="button"
                      onClick={handleViewAllListings}
                      className="text-[#e03c31] hover:underline normal-case font-medium text-xs flex items-center gap-0.5 cursor-pointer"
                    >
                      Xem tất cả <ArrowRight className="size-3" />
                    </button>
                  </div>

                  <div className="space-y-1 mt-1">
                    {listings.map((item) => {
                      const vip = VIP_LABELS[item.vipTier] || VIP_LABELS.NORMAL;
                      const status = STATUS_LABELS[item.status] || STATUS_LABELS.PENDING;
                      const coverImage = item.images?.[0]?.imageUrl;

                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelectListing(item)}
                          className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group"
                        >
                          {/* Thumbnail */}
                          <div className="relative size-11 rounded-md bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                            {coverImage ? (
                              <Image
                                src={coverImage}
                                alt={item.title}
                                fill
                                sizes="44px"
                                className="object-cover group-hover:scale-105 transition-transform"
                              />
                            ) : (
                              <div className="size-full flex items-center justify-center text-slate-300">
                                <Home className="size-5" />
                              </div>
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-900 truncate group-hover:text-[#e03c31] transition-colors">
                                {item.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-[11px] font-bold text-[#e03c31]">
                                {formatPrice(item.rentalPrice)}
                              </span>
                              <span className="text-[10px] text-slate-400">·</span>
                              <span className="text-[11px] text-slate-500 truncate">
                                Mã: <span className="font-mono text-slate-700">#{item.id.slice(0, 8)}</span>
                              </span>
                              {item.poster && (
                                <>
                                  <span className="text-[10px] text-slate-400">·</span>
                                  <span className="text-[11px] text-slate-500 truncate">
                                    {item.poster.fullName}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Badges */}
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold border", vip.className)}>
                              {vip.label}
                            </span>
                            <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-medium border", status.className)}>
                              {status.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Thành viên Section */}
              {users.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <User className="size-3.5 text-slate-500" /> Thành viên & Chủ trọ ({usersData?.total || 0})
                    </span>
                    <button
                      type="button"
                      onClick={handleViewAllUsers}
                      className="text-[#e03c31] hover:underline normal-case font-medium text-xs flex items-center gap-0.5 cursor-pointer"
                    >
                      Xem tất cả <ArrowRight className="size-3" />
                    </button>
                  </div>

                  <div className="space-y-1 mt-1">
                    {users.map((user) => {
                      const isAdmin = user.role === "ADMIN";
                      const isLandlord =
                        !isAdmin &&
                        (user.listingsCount > 0 || (user.propertiesCount != null && user.propertiesCount > 0));

                      return (
                        <div
                          key={user.id}
                          onClick={() => handleSelectUser(user)}
                          className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group"
                        >
                          {/* Avatar */}
                          <div className="size-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0 overflow-hidden">
                            {user.avatarUrl ? (
                              <Image
                                src={user.avatarUrl}
                                alt={user.fullName}
                                width={36}
                                height={36}
                                className="object-cover"
                              />
                            ) : (
                              user.fullName?.charAt(0) || "U"
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-900 truncate group-hover:text-[#e03c31] transition-colors">
                                {user.fullName}
                              </span>
                              {user.status === "BANNED" && (
                                <span className="text-[10px] px-1.5 py-0.2 bg-rose-50 text-rose-600 border border-rose-200 rounded font-medium">
                                  Bị khóa
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              {user.phoneNumber?.number && (
                                <span className="text-[11px] font-mono text-slate-600 flex items-center gap-1">
                                  <Phone className="size-2.5 text-slate-400" />
                                  {user.phoneNumber.number}
                                </span>
                              )}
                              {user.email && (
                                <>
                                  <span className="text-[10px] text-slate-400">·</span>
                                  <span className="text-[11px] text-slate-500 truncate">{user.email}</span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Role Badge */}
                          <div className="shrink-0">
                            {isAdmin ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-white border border-slate-700">
                                Quản trị viên
                              </span>
                            ) : isLandlord ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                                Chủ trọ
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-50 text-slate-600 border border-slate-200">
                                Khách thuê
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* No results */}
              {!isLoading && !hasResults && debouncedQuery && (
                <div className="py-8 px-4 text-center">
                  <p className="text-xs text-slate-600 font-medium">
                    Không tìm thấy tin đăng hoặc thành viên nào với từ khóa{" "}
                    <strong className="text-slate-900">&ldquo;{debouncedQuery}&rdquo;</strong>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Nhấn phím <kbd className="font-mono bg-slate-100 px-1 py-0.5 rounded border border-slate-200">Enter</kbd> để tìm kiếm chi tiết trong trang Tin đăng.
                  </p>
                </div>
              )}
            </div>

            {/* Quick Actions Footer */}
            <div className="px-3.5 py-2 bg-slate-50/90 flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleViewAllListings}
                  className="font-medium text-slate-700 hover:text-[#e03c31] transition-colors cursor-pointer"
                >
                  Tìm trong Tin đăng ↵
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={handleViewAllUsers}
                  className="font-medium text-slate-700 hover:text-[#e03c31] transition-colors cursor-pointer"
                >
                  Tìm trong Người dùng
                </button>
              </div>

              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                <span>[Esc] Đóng</span>
              </div>
            </div>
          </div>
        )}
      </div>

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

"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ArrowRight, Clock } from "lucide-react";
import { useSaved } from "@/context/SavedContext";
import { useAuth } from "@/context/AuthContext";
import { timeAgo, formatPrice } from "@/lib/utils";

export function SavedDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const { savedListings } = useSaved();
  const { isAuthenticated, openAuthModal } = useAuth();

  const handleOpen = () => {
    if (!isAuthenticated) {
      openAuthModal("LOGIN");
      return;
    }
    setIsOpen(!isOpen);
  };

  const count = savedListings.length;

  return (
    <div className="sm:relative">
      <button
        type="button"
        onClick={handleOpen}
        className="relative p-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
        title="Tin đăng đã lưu"
        aria-label="Tin đăng đã lưu"
      >
        <Heart className="w-5 h-5" />
        {isAuthenticated && count > 0 && (
          <span className="absolute top-1 right-1 bg-[#e03c31] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
          <div className="absolute left-2 right-2 top-full sm:left-auto sm:right-0 sm:top-auto mt-2 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 z-40 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="p-3.5 pb-2 border-b border-slate-100 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900">Tin đăng đã lưu</h4>
              <span className="text-[11px] font-semibold text-slate-400">
                {savedListings.length} tin đã lưu
              </span>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {savedListings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-1.5">
                  <Heart className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="font-medium text-slate-600">Bạn chưa lưu tin đăng nào</p>
                  <p className="text-[11px] text-slate-400">
                    Bấm vào biểu tượng trái tim ở các tin đăng để lưu lại và theo dõi.
                  </p>
                </div>
              ) : (
                savedListings.slice(0, 4).map((listing) => (
                  <Link
                    key={listing.id}
                    href={`/phong-tro/${listing.slug}`}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 p-3 hover:bg-slate-50/80 transition-colors group"
                  >
                    <div className="w-14 h-12 rounded-lg overflow-hidden relative bg-slate-100 shrink-0 border border-slate-100">
                      <Image
                        src={listing.images[0] || "/images/room-fallback.svg"}
                        alt={listing.title}
                        fill
                        className="object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-slate-800 line-clamp-1 group-hover:text-[#e03c31]">
                        {listing.title}
                      </p>
                      <div className="flex items-center justify-between gap-1 mt-1">
                        <span className="text-xs font-bold text-[#e03c31]">
                          {formatPrice(listing.price?.monthly)}
                        </span>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {timeAgo(listing.postedAt || listing.createdAt)}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>

            <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
              <Link
                href="/tin-da-luu"
                onClick={() => setIsOpen(false)}
                className="text-xs text-[#e03c31] font-bold hover:underline flex items-center justify-center gap-1"
              >
                Xem tất cả ({savedListings.length}) <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

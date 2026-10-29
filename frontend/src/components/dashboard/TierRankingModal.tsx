"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useSearchListingsQuery } from "@/store/api/listingApi";
import { VIPTier, RoomListing } from "@/types/listing";
import { formatCurrency } from "@/lib/utils";
import { VipBadge } from "@/components/common/Badge";
import {
  BarChart2,
  ExternalLink,
  Zap,
  Clock,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

interface TierRankingModalProps {
  isOpen: boolean;
  onClose: () => void;
  vipTier: VIPTier;
  currentListingId: string;
  currentListingTitle: string;
}

const TIER_NAMES: Record<string, string> = {
  VIP_DIAMOND: "VIP Kim Cương",
  VIP_GOLD: "VIP Vàng",
  VIP_SILVER: "VIP Bạc",
  NORMAL: "Tin Thường",
};

export const TierRankingModal: React.FC<TierRankingModalProps> = ({
  isOpen,
  onClose,
  vipTier,
  currentListingId,
  currentListingTitle,
}) => {
  const { data, isLoading } = useSearchListingsQuery(
    { vipTier, limit: 10 },
    { skip: !isOpen }
  );

  const listings: RoomListing[] = data?.items || [];
  const tierLabel = TIER_NAMES[vipTier] || "Cùng Hạng";

  // Tìm vị trí của tin hiện tại trong danh sách
  const currentRankIndex = listings.findIndex((l) => l.id === currentListingId);
  const currentRank = currentRankIndex !== -1 ? currentRankIndex + 1 : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-base">
                Top 10 Tin Đăng Hạng {tierLabel}
              </span>
              <VipBadge tier={vipTier} size="xs" />
            </div>
            <p className="text-xs font-normal text-slate-500 mt-0.5">
              Thứ tự hiển thị thực tế của các tin đăng cùng phân hạng trên sàn
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Banner vị trí của bài đăng hiện tại */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
          <div className="min-w-0 pr-3">
            <span className="text-slate-400 block text-[11px]">Tin đang kiểm tra:</span>
            <p className="font-bold text-slate-800 truncate">{currentListingTitle}</p>
          </div>
          <div className="shrink-0 text-right">
            <span className="text-slate-400 block text-[11px]">Thứ hạng hiện tại:</span>
            <span className="font-extrabold text-sm text-[#e03c31]">
              {currentRank ? `#${currentRank} / Top 10` : "Ngoài Top 10"}
            </span>
          </div>
        </div>

        {/* Danh sách 10 tin cùng hạng */}
        <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Đang tải danh sách tin cùng hạng...
            </div>
          ) : listings.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Chưa có tin đăng nào thuộc phân hạng này.
            </div>
          ) : (
            listings.map((item, index) => {
              const rank = index + 1;
              const isCurrent = item.id === currentListingId;
              const coverImage =
                item.images && item.images.length > 0 && !item.images[0].startsWith("blob:")
                  ? item.images[0]
                  : "/logo.jpg";

              return (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isCurrent
                      ? "bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-500/20 shadow-xs"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Rank Number */}
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                        rank === 1
                          ? "bg-amber-500 text-white shadow-xs"
                          : rank === 2
                          ? "bg-slate-200 text-slate-700"
                          : rank === 3
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      #{rank}
                    </div>

                    {/* Image */}
                    <div className="w-12 h-12 rounded-lg overflow-hidden relative bg-slate-100 shrink-0 border border-slate-200">
                      <Image
                        src={coverImage}
                        alt={item.title}
                        fill
                        className="object-cover"
                        unoptimized={coverImage.startsWith("http")}
                      />
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/phong-tro/${item.slug}`}
                          target="_blank"
                          className="font-bold text-xs text-slate-900 hover:text-[#e03c31] transition-colors truncate block group"
                        >
                          <span>{item.title}</span>
                          <ExternalLink className="w-2.5 h-2.5 inline-block ml-1 opacity-0 group-hover:opacity-100 text-slate-400" />
                        </Link>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 flex-wrap">
                        <span className="font-bold text-[#e03c31]">
                          {formatCurrency(item.price?.monthly || 0)}/th
                        </span>
                        {item.area > 0 && <span>· {item.area}m²</span>}
                        <span>· {item.location?.district || ""}, {item.location?.province || ""}</span>
                      </div>
                    </div>
                  </div>

                  {/* Badges / Tag */}
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Tin của bạn
                      </span>
                    ) : null}

                    {item.isSpotlight && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#e03c31] text-white">
                        <Zap className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                        Đang đẩy
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Mẹo:</strong> Bài đăng có <strong>Đẩy tin (Spotlight)</strong> hoặc thời gian làm mới gần nhất sẽ được xếp lên đầu nhóm cùng hạng.
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={onClose} className="shrink-0 text-xs h-7">
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
};

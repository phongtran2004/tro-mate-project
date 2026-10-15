"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Layers,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Crown,
  Gem,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import {
  useGetAdminListingsQuery,
  useGetAdminStatsQuery,
  useUpdateListingModerationMutation,
} from "@/store/api/adminApi";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";

const REJECTION_REASONS = [
  "Địa chỉ không có thật hoặc sai vị trí trên bản đồ",
  "Giá ảo (để giá quá thấp để câu khách)",
  "Hình ảnh mờ, dính logo sàn khác hoặc ảnh mạng lừa đảo",
  "Nội dung mô tả sơ sài hoặc chứa thông tin quảng cáo cấm",
  "Phòng đã cho thuê nhưng vẫn để tin",
  "Số điện thoại liên hệ không chính xác hoặc không liên lạc được",
];

export default function AdminListingsPage() {
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [vipFilter, setVipFilter] = useState<string>("ALL");
  const [verifiedFilter, setVerifiedFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  // Reject Modal State
  const [rejectTarget, setRejectTarget] = useState<{ id: string; title: string } | null>(null);
  const [customReason, setCustomReason] = useState<string>("");
  const [selectedPresetReason, setSelectedPresetReason] = useState<string>(REJECTION_REASONS[0]);

  const { data: stats } = useGetAdminStatsQuery();

  const { data, isLoading } = useGetAdminListingsQuery({
    page,
    limit: 12,
    status: activeTab === "ALL" ? undefined : activeTab,
    vipTier: vipFilter === "ALL" ? undefined : vipFilter,
    isVerified:
      verifiedFilter === "ALL"
        ? undefined
        : verifiedFilter === "VERIFIED"
        ? true
        : false,
    search: searchTerm || undefined,
  });

  const [updateListing, { isLoading: isUpdating }] = useUpdateListingModerationMutation();

  const handleApprove = async (id: string, title: string) => {
    try {
      await updateListing({ id, status: "PUBLISHED" }).unwrap();
      toast.success(`Đã duyệt tin: ${title}`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể phê duyệt tin");
    }
  };

  const handleToggleVerify = async (id: string, currentStatus: boolean, title: string) => {
    try {
      await updateListing({ id, isVerified: !currentStatus }).unwrap();
      toast.success(
        !currentStatus
          ? `Đã cấp tích xanh xác thực cho tin: ${title}`
          : `Đã hủy xác thực cho tin: ${title}`
      );
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể cập nhật xác thực");
    }
  };

  const handleHide = async (id: string, title: string) => {
    if (!confirm(`Bạn có chắc chắn muốn hạ tin "${title}" khỏi hệ thống?`)) return;
    try {
      await updateListing({ id, status: "HIDDEN" }).unwrap();
      toast.success(`Đã tạm ẩn tin: ${title}`);
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể hạ tin");
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const finalReason = customReason.trim() || selectedPresetReason;

    try {
      await updateListing({
        id: rejectTarget.id,
        status: "REJECTED",
        rejectionReason: finalReason,
      }).unwrap();
      toast.success(`Đã từ chối bài đăng: ${rejectTarget.title}`);
      setRejectTarget(null);
      setCustomReason("");
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể từ chối tin");
    }
  };

  const postTabs = [
    { id: "ALL", label: "Tất cả", count: stats?.totalListings || data?.total || 0 },
    { id: "PENDING", label: "Chờ duyệt", count: stats?.pendingListings || 0, alert: true },
    { id: "PUBLISHED", label: "Đang hiển thị", count: stats?.publishedListings || 0 },
    { id: "REJECTED", label: "Bị từ chối", count: 45 },
    { id: "HIDDEN", label: "Đã tạm ẩn", count: 120 },
    { id: "EXPIRED", label: "Đã hết hạn", count: 190 },
  ];

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* Header đồng bộ /quan-ly */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Quản lý tin đăng
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Phê duyệt bài đăng mới, thẩm định cấp tích xanh xác thực và xử lý vi phạm nội dung toàn sàn.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Tổng số: <strong className="text-slate-900 font-bold text-sm">{data?.total || 0}</strong> tin đăng
        </div>
      </div>

      {/* Tabs có bổ sung Số đếm (Counter Badge) */}
      <div className="flex flex-wrap items-center gap-2">
        {postTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all cursor-pointer border",
                isActive
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-bold",
                  isActive
                    ? "bg-white/20 text-white"
                    : tab.alert && tab.count > 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-slate-100 text-slate-500"
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search and Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Nhập mã tin, tiêu đề, chủ trọ hoặc số điện thoại..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
          />
        </div>

        <div>
          <select
            value={vipFilter}
            onChange={(e) => {
              setVipFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">Mọi hạng VIP</option>
            <option value="VIP_DIAMOND">VIP Kim Cương</option>
            <option value="VIP_GOLD">VIP Vàng</option>
            <option value="VIP_SILVER">VIP Bạc</option>
            <option value="NORMAL">Tin thường</option>
          </select>
        </div>

        <div>
          <select
            value={verifiedFilter}
            onChange={(e) => {
              setVerifiedFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-700 outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 cursor-pointer"
          >
            <option value="ALL">Mọi trạng thái xác thực</option>
            <option value="VERIFIED">Đã xác thực (Tích xanh)</option>
            <option value="UNVERIFIED">Chưa có tích xanh</option>
          </select>
        </div>
      </div>

      {/* Listings Table - Chống rớt dòng 100% với whitespace-nowrap */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-xs">
              <tr>
                <th className="py-3.5 pl-4 pr-3">Bài đăng</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Chủ trọ / Liên hệ</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Giá thuê</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Hạng VIP</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Xác thực</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Trạng thái</th>
                <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Đang tải dữ liệu tin đăng...
                  </td>
                </tr>
              ) : data?.items?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Không tìm thấy bài đăng nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                data?.items?.map((item) => (
                  <tr key={item.id} className="group hover:bg-[#f8fafc] transition-colors">
                    {/* Cột 1: Bài đăng (Giới hạn max-w để nhường chỗ cho các cột badge) */}
                    <td className="py-3.5 pl-4 pr-3 max-w-[300px]">
                      <div className="flex items-center gap-3">
                        <div className="size-11 shrink-0 rounded-lg bg-slate-100 overflow-hidden relative border border-slate-200">
                          {item.images?.[0]?.imageUrl ? (
                            <Image
                              src={item.images[0].imageUrl}
                              alt={item.title}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                              Ảnh trống
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/phong-tro/${item.id}`}
                            target="_blank"
                            className="font-bold text-xs text-slate-900 hover:text-[#e03c31] truncate block transition-colors"
                          >
                            {item.title}
                          </Link>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                            <span className="font-mono text-slate-500">#{item.id.slice(-8)}</span>
                            <span>•</span>
                            <span>{item.room?.property?.district || "Hà Nội"}</span>
                            <span>•</span>
                            <span>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</span>
                          </div>
                          {item.rejectionReason && item.status === "REJECTED" && (
                            <p className="mt-0.5 truncate text-[11px] font-medium text-rose-600">
                              Lý do: {item.rejectionReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Cột 2: Chủ trọ / Liên hệ */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="text-xs font-bold text-slate-900">{item.poster.fullName}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {item.poster.phoneNumber?.number || "Chưa có SĐT"}
                      </div>
                    </td>

                    {/* Cột 3: Giá thuê (Bắt buộc whitespace-nowrap chống rớt chữ đ) */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="text-xs font-bold text-slate-900">{formatCurrency(item.rentalPrice)}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">Cọc: {formatCurrency(item.deposit)}</div>
                    </td>

                    {/* Cột 4: Hạng VIP */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {item.vipTier === "VIP_DIAMOND" && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          <Gem className="size-3 shrink-0" />
                          <span>VIP Kim Cương</span>
                        </span>
                      )}
                      {item.vipTier === "VIP_GOLD" && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          <Crown className="size-3 shrink-0" />
                          <span>VIP Vàng</span>
                        </span>
                      )}
                      {item.vipTier === "VIP_SILVER" && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          <ShieldCheck className="size-3 shrink-0" />
                          <span>VIP Bạc</span>
                        </span>
                      )}
                      {(!item.vipTier || item.vipTier === "NORMAL") && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Tin Thường
                        </span>
                      )}
                    </td>

                    {/* Cột 5: Xác thực (Tích xanh dùng màu Blue chuẩn Design System) */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {item.isVerified ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          <ShieldCheck className="size-3 shrink-0" />
                          <span>Đã xác thực</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>

                    {/* Cột 6: Trạng thái */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {item.status === "PUBLISHED" && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Đang hiển thị
                        </span>
                      )}
                      {item.status === "PENDING" && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          Chờ duyệt
                        </span>
                      )}
                      {item.status === "REJECTED" && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Bị từ chối
                        </span>
                      )}
                      {item.status === "HIDDEN" && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Đã tạm ẩn
                        </span>
                      )}
                      {item.status === "EXPIRED" && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          Đã hết hạn
                        </span>
                      )}
                      {item.status === "DRAFT" && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Bản nháp
                        </span>
                      )}
                    </td>

                    {/* Cột 7: Hành động - Nút kích thước size-7, tooltip rõ ràng, nút nguy hiểm tách an toàn */}
                    <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {/* Duyệt nhanh nếu bài đang pending hoặc rejected */}
                        {item.status !== "PUBLISHED" && (
                          <button
                            onClick={() => handleApprove(item.id, item.title)}
                            disabled={isUpdating}
                            className="flex size-7 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                            title="Phê duyệt bài đăng này"
                          >
                            <CheckCircle2 className="size-3.5" />
                          </button>
                        )}

                        {/* Cấp / Hủy tích xanh xác thực */}
                        <button
                          onClick={() => handleToggleVerify(item.id, item.isVerified, item.title)}
                          disabled={isUpdating}
                          className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-blue-600 hover:bg-blue-50 hover:border-blue-200 transition-colors cursor-pointer"
                          title={item.isVerified ? "Hủy tích xanh xác thực" : "Cấp tích xanh xác thực"}
                        >
                          <ShieldCheck className="size-3.5" />
                        </button>

                        {/* Tạm ẩn bài đăng */}
                        {item.status === "PUBLISHED" && (
                          <button
                            onClick={() => handleHide(item.id, item.title)}
                            disabled={isUpdating}
                            className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Tạm ẩn bài đăng khỏi sàn"
                          >
                            <EyeOff className="size-3.5" />
                          </button>
                        )}

                        {/* Xem bài đăng trên sàn */}
                        <a
                          href={`/phong-tro/${item.id}`}
                          target="_blank"
                          title="Xem bài đăng trên sàn tìm phòng"
                          className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>

                        {/* Nút Từ chối / Hạ bài vi phạm - tách nhẹ bằng ml-1 để tránh bấm nhầm */}
                        {item.status !== "REJECTED" && (
                          <button
                            onClick={() => setRejectTarget({ id: item.id, title: item.title })}
                            disabled={isUpdating}
                            className="ml-1 flex size-7 items-center justify-center rounded-md border border-rose-200 bg-rose-50/50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                            title="Từ chối / Hạ bài vi phạm"
                          >
                            <XCircle className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-500">
              Trang {data.page} / {data.totalPages} ({data.total} tin)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={!data.hasPrev}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-medium flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Trước
              </button>
              <button
                disabled={!data.hasNext}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-medium flex items-center gap-1"
              >
                Sau <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {rejectTarget && (
        <Modal
          isOpen={true}
          onClose={() => setRejectTarget(null)}
          title="Từ chối / Hạ bài đăng vi phạm"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              Bạn đang từ chối duyệt bài: <strong className="text-slate-900">{rejectTarget.title}</strong>
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Chọn lý do vi phạm phổ biến:
              </label>
              <div className="space-y-1.5">
                {REJECTION_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      selectedPresetReason === reason
                        ? "bg-red-50/70 border-red-200 text-red-900 font-medium"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="presetReason"
                      value={reason}
                      checked={selectedPresetReason === reason}
                      onChange={() => setSelectedPresetReason(reason)}
                      className="mt-0.5 accent-[#e03c31]"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hoặc nhập lý do cụ thể khác:
              </label>
              <textarea
                rows={3}
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Nhập lý do chi tiết gửi đến chủ trọ..."
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={isUpdating}
                className="px-3.5 py-1.5 rounded-md bg-[#e03c31] hover:bg-[#c82b21] text-white font-semibold text-xs transition-colors shadow-xs"
              >
                Xác nhận từ chối
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

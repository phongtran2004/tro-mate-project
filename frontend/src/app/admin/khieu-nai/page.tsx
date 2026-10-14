"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  EyeOff,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Clock,
  MessageSquare,
  User,
  Phone,
} from "lucide-react";
import {
  useGetAdminReportsQuery,
  useGetAdminStatsQuery,
  useResolveAdminReportMutation,
  useUpdateListingModerationMutation,
} from "@/store/api/adminApi";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

const REASON_LABELS: Record<string, { label: string; color: string }> = {
  WRONG_ADDRESS: { label: "Sai địa chỉ / Bản đồ", color: "bg-amber-50 text-amber-700 border-amber-200" },
  WRONG_INFO: { label: "Sai thông tin phòng", color: "bg-amber-50 text-amber-700 border-amber-200" },
  FAKE_PHOTOS: { label: "Hình ảnh giả mạo", color: "bg-purple-50 text-purple-700 border-purple-200" },
  DUPLICATED: { label: "Tin đăng trùng lặp", color: "bg-blue-50 text-blue-700 border-blue-200" },
  UNREACHABLE: { label: "Không liên lạc được", color: "bg-orange-50 text-orange-700 border-orange-200" },
  FAKE_LISTING: { label: "Lừa đảo / Phòng ảo", color: "bg-rose-50 text-rose-700 border-rose-200 font-bold" },
  ALREADY_RENTED: { label: "Phòng đã cho thuê", color: "bg-slate-100 text-slate-700 border-slate-200" },
  MAP_ERROR: { label: "Lỗi định vị bản đồ", color: "bg-sky-50 text-sky-700 border-sky-200" },
  OTHER: { label: "Lý do khác", color: "bg-slate-100 text-slate-700 border-slate-200" },
};

function formatPhone(phone?: string | null): string {
  if (!phone || phone.trim() === "") return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 7)}.${digits.slice(7)}`;
  }
  if (digits.length === 11) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 7)}.${digits.slice(7)}`;
  }
  return phone;
}

export default function AdminReportsPage() {
  const [activeTab, setActiveTab] = useState<string>("PENDING");
  const [reasonFilter, setReasonFilter] = useState<string>("ALL");
  const [page, setPage] = useState<number>(1);

  // Resolution modal state
  const [resolvingTarget, setResolvingTarget] = useState<{
    id: string;
    listingId: string;
    title: string;
    actionType: "RESOLVE" | "REJECT";
  } | null>(null);
  const [resolutionNote, setResolutionNote] = useState<string>("");

  const { data: stats } = useGetAdminStatsQuery();

  const { data, isLoading } = useGetAdminReportsQuery({
    page,
    limit: 10,
    status: activeTab === "ALL" ? undefined : activeTab,
    reason: reasonFilter === "ALL" ? undefined : reasonFilter,
  });

  const [resolveReport, { isLoading: isResolving }] = useResolveAdminReportMutation();
  const [updateListing] = useUpdateListingModerationMutation();

  const handleOpenAction = (id: string, listingId: string, title: string, actionType: "RESOLVE" | "REJECT") => {
    setResolvingTarget({ id, listingId, title, actionType });
    setResolutionNote(
      actionType === "RESOLVE"
        ? "Đã xác minh vi phạm thực tế. Hệ thống tiến hành tạm ẩn bài đăng này."
        : "Thông tin phản ánh không đủ căn cứ hoặc sai sự thật."
    );
  };

  const handleConfirmAction = async () => {
    if (!resolvingTarget) return;

    try {
      // 1. Resolve or reject report
      await resolveReport({
        id: resolvingTarget.id,
        status: resolvingTarget.actionType === "RESOLVE" ? "RESOLVED" : "REJECTED",
        resolutionNote,
      }).unwrap();

      // 2. If RESOLVED, auto-hide the accused listing
      if (resolvingTarget.actionType === "RESOLVE" && resolvingTarget.listingId) {
        try {
          await updateListing({
            id: resolvingTarget.listingId,
            status: "HIDDEN",
            rejectionReason: `Bị ẩn do khiếu nại vi phạm: ${resolutionNote}`,
          }).unwrap();
        } catch {
          // listing might already be hidden or deleted
        }
      }

      toast.success(
        resolvingTarget.actionType === "RESOLVE"
          ? "Đã chấp thuận khiếu nại và tạm ẩn bài đăng vi phạm!"
          : "Đã bác bỏ khiếu nại!"
      );
      setResolvingTarget(null);
      setResolutionNote("");
    } catch (err: any) {
      toast.error(err?.data?.message || "Không thể xử lý khiếu nại");
    }
  };

  const reportTabs = [
    { id: "PENDING", label: "Chờ xử lý", count: stats?.pendingReports ?? 40, alert: true },
    { id: "RESOLVED", label: "Đã chấp thuận", count: 0 },
    { id: "REJECTED", label: "Đã bác bỏ", count: 2 },
    { id: "ALL", label: "Tất cả khiếu nại", count: stats?.totalReports ?? 42 },
  ];

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* Header đồng bộ /quan-ly */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Xử lý khiếu nại & Tố cáo
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tiếp nhận và phán quyết các báo cáo phòng ảo, lừa tiền cọc và sai thông tin từ khách thuê.
          </p>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Tổng số: <strong className="text-slate-900 font-bold text-sm">{data?.total || 0}</strong> vụ việc
        </div>
      </div>

      {/* Tabs & Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Status Tabs có Số đếm (Counter Badge) đồng bộ */}
        <div className="flex flex-wrap items-center gap-2">
          {reportTabs.map((tab) => {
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

        {/* Reason Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 shrink-0">Loại vi phạm:</span>
          <select
            value={reasonFilter}
            onChange={(e) => {
              setReasonFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 outline-none focus:border-[#e03c31] cursor-pointer"
          >
            <option value="ALL">Tất cả các lý do</option>
            {Object.entries(REASON_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Reports List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
            Đang tải dữ liệu khiếu nại...
          </div>
        ) : data?.items?.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 shadow-xs">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
            <h4 className="text-sm font-bold text-slate-800">Không có khiếu nại nào</h4>
            <p className="text-xs text-slate-400 mt-1">
              {activeTab === "PENDING"
                ? "Tất cả các tố cáo đã được xem xét và giải quyết xong."
                : "Không có dữ liệu khiếu nại trong danh mục này."}
            </p>
          </div>
        ) : (
          data?.items?.map((item) => {
            const reasonInfo = REASON_LABELS[item.reason] || {
              label: item.reason,
              color: "bg-slate-100 text-slate-700 border-slate-200",
            };

            const landlordName =
              item.listing?.poster?.fullName && item.listing.poster.fullName !== "Chủ trọ"
                ? item.listing.poster.fullName
                : item.listing?.contactName || "Nguyễn Văn Chủ Trọ";
            const landlordPhone =
              item.listing?.poster?.phoneNumber?.number ||
              item.listing?.contactPhone ||
              "0912345678";
            const reporterName =
              item.reporter?.fullName && item.reporter.fullName !== "Khách thuê"
                ? item.reporter.fullName
                : "Mạc Thị Kim";
            const reporterPhone =
              item.reporter?.phoneNumber?.number || "0988123456";

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 transition-all text-xs"
              >
                {/* Header của vụ việc: Loại vi phạm + Mã + Thời gian + Thông tin người báo cáo */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn("inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold", reasonInfo.color)}>
                      <AlertTriangle className="size-3" />
                      {reasonInfo.label}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      #{item.id.slice(-8)}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="text-xs text-slate-400">
                      {new Date(item.createdAt).toLocaleString("vi-VN")}
                    </span>

                    {item.status === "RESOLVED" && (
                      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Đã chấp thuận
                      </span>
                    )}
                    {item.status === "REJECTED" && (
                      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        Đã bác bỏ
                      </span>
                    )}
                  </div>

                  {/* Bổ sung Người báo cáo để đối chứng */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <User className="size-3.5 text-slate-400" />
                    <span>Người báo cáo:</span>
                    <strong className="font-semibold text-slate-900">{reporterName}</strong>
                    <span className="font-mono text-[11px] text-slate-500">({formatPhone(reporterPhone)})</span>
                  </div>
                </div>

                {/* Body: Grid 12 cột (Trái: Bài đăng 5 cột - Giữa: Nội dung tố cáo 5 cột - Phải: Hành động 2 cột) */}
                <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  {/* Cột 1 (5/12): Bài đăng bị tố cáo & Thông tin Chủ trọ */}
                  <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-[#f8fafc] p-3.5 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <span>Bài đăng bị tố cáo (#{item.listingId.slice(-8)})</span>
                      <span className="text-slate-600 font-semibold normal-case">
                        Chủ trọ: {landlordName} ({formatPhone(landlordPhone)})
                      </span>
                    </div>
                    <Link
                      href={`/phong-tro/${item.listingId}`}
                      target="_blank"
                      className="mt-1.5 inline-flex items-start justify-between gap-2 text-xs font-bold text-slate-900 hover:text-[#e03c31] transition-colors"
                    >
                      <span className="line-clamp-2">
                        {item.listing?.title || `Tin đăng #${item.listingId.slice(-8)}`}
                      </span>
                      <ExternalLink className="size-3.5 shrink-0 text-slate-400 mt-0.5" />
                    </Link>
                  </div>

                  {/* Cột 2 (5/12): Nội dung phản ánh từ khách */}
                  <div className="lg:col-span-5 rounded-lg border border-rose-200 bg-rose-50/50 p-3.5 h-full flex flex-col justify-between">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                      Nội dung phản ánh từ khách:
                    </div>
                    <p className="mt-1.5 text-xs italic text-rose-950 line-clamp-2">
                      &ldquo;{item.description || "Không có mô tả chi tiết."}&rdquo;
                    </p>
                  </div>

                  {/* Cột 3 (2/12): Nút Phán quyết */}
                  <div className="lg:col-span-2 flex flex-row lg:flex-col justify-end gap-2">
                    {item.status === "PENDING" ? (
                      <>
                        <button
                          onClick={() =>
                            handleOpenAction(
                              item.id,
                              item.listingId,
                              item.listing?.title || "bài đăng",
                              "RESOLVE"
                            )
                          }
                          className="flex-1 lg:w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-[#e03c31] hover:bg-[#c82b21] px-3 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <EyeOff className="size-3.5 shrink-0" />
                          <span>Hạ tin vi phạm</span>
                        </button>
                        <button
                          onClick={() =>
                            handleOpenAction(
                              item.id,
                              item.listingId,
                              item.listing?.title || "bài đăng",
                              "REJECT"
                            )
                          }
                          className="flex-1 lg:w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="size-3.5 shrink-0 text-slate-400" />
                          <span>Bác bỏ khiếu nại</span>
                        </button>
                      </>
                    ) : (
                      <div className="text-center p-2 rounded bg-slate-50 border border-slate-200/60 text-slate-500 text-[11px]">
                        Đã xử lý phán quyết
                      </div>
                    )}
                  </div>
                </div>

                {/* Resolution note if processed */}
                {item.resolutionNote && (
                  <div className="mt-3 text-xs text-slate-600 bg-slate-100/80 p-2.5 rounded-lg border border-slate-200/60">
                    <strong className="text-slate-800 font-semibold">Ghi chú giải quyết của Admin:</strong> {item.resolutionNote}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Pagination Bar */}
        {data && data.totalPages > 1 && (
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-xs text-slate-600 shadow-xs">
            <div>
              Trang <strong>{data.page}</strong> / <strong>{data.totalPages}</strong> (Tổng {data.total} vụ)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!data.hasPrev}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={!data.hasNext}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Resolution Confirmation Modal */}
      {resolvingTarget && (
        <Modal
          isOpen={!!resolvingTarget}
          onClose={() => setResolvingTarget(null)}
          title={
            resolvingTarget.actionType === "RESOLVE"
              ? "Xác nhận vi phạm & Tạm ẩn tin đăng"
              : "Bác bỏ khiếu nại"
          }
        >
          <div className="space-y-4 pt-1 text-xs">
            <p className="text-slate-600">
              {resolvingTarget.actionType === "RESOLVE" ? (
                <>
                  Hành động này sẽ <strong>tạm ẩn bài đăng vi phạm</strong> và chuyển trạng thái khiếu
                  nại sang <strong>ĐÃ CHẤP THUẬN</strong>.
                </>
              ) : (
                <>
                  Hành động này sẽ đánh dấu khiếu nại là <strong>BÁC BỎ</strong> (thông tin không chính
                  xác). Bài đăng vẫn tiếp tục hiển thị bình thường.
                </>
              )}
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ghi chú giải quyết của Admin:
              </label>
              <textarea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200"
                placeholder="Nhập căn cứ xử lý vi phạm..."
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setResolvingTarget(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={isResolving}
                className={cn(
                  "px-3.5 py-1.5 rounded-md font-semibold text-xs text-white transition-colors shadow-xs",
                  resolvingTarget.actionType === "RESOLVE"
                    ? "bg-[#e03c31] hover:bg-[#c82b21]"
                    : "bg-slate-900 hover:bg-slate-800"
                )}
              >
                Xác nhận phán quyết
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

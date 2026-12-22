"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  WRONG_ADDRESS: { label: "Sai địa chỉ / Bản đồ", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  WRONG_INFO: { label: "Sai thông tin phòng", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  FAKE_PHOTOS: { label: "Hình ảnh giả mạo", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  DUPLICATED: { label: "Tin đăng trùng lặp", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  UNREACHABLE: { label: "Không liên lạc được", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  FAKE_LISTING: { label: "Lừa đảo / Phòng ảo", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  ALREADY_RENTED: { label: "Phòng đã cho thuê", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  MAP_ERROR: { label: "Lỗi định vị bản đồ", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
  OTHER: { label: "Lý do khác", color: "bg-slate-100 text-slate-700 border-slate-200/80" },
};

const PRIORITY_STYLES: Record<string, { label: string; className: string }> = {
  HIGH: { label: "Ưu tiên cao", className: "border-rose-200 bg-rose-50 text-rose-700" },
  MEDIUM: { label: "Ưu tiên vừa", className: "border-amber-200 bg-amber-50 text-amber-700" },
  LOW: { label: "Ưu tiên thấp", className: "border-slate-200 bg-slate-50 text-slate-600" },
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

function AdminReportsContent() {
  const searchParams = useSearchParams();
  const reportIdParam = searchParams.get("reportId") || searchParams.get("id");
  // Nhận cả ?status= (thẻ chỉ số ở trang tổng quan) lẫn ?tab= (đường dẫn cũ)
  const tabParam = searchParams.get("status") || searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<string>(tabParam || "PENDING");
  const [reasonFilter, setReasonFilter] = useState<string>("ALL");
  const [page, setPage] = useState<number>(1);
  const [highlightedId, setHighlightedId] = useState<string | null>(reportIdParam);

  // Sync if URL query param changes
  useEffect(() => {
    const id = searchParams.get("reportId") || searchParams.get("id");
    if (id) {
      setHighlightedId(id);
    }
    const tab = searchParams.get("status") || searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
      setPage(1);
    }
  }, [searchParams]);

  // Resolution modal state
  const [resolvingTarget, setResolvingTarget] = useState<{
    id: string;
    listingId: string;
    title: string;
    actionType: "RESOLVE" | "REJECT";
  } | null>(null);
  const [resolutionNote, setResolutionNote] = useState<string>("");

  const { data: stats, refetch: refetchStats } = useGetAdminStatsQuery();

  const { data, isLoading, refetch: refetchReports } = useGetAdminReportsQuery({
    page,
    limit: 10,
    status: activeTab === "ALL" ? undefined : activeTab,
    reason: reasonFilter === "ALL" ? undefined : reasonFilter,
  });

  // Auto scroll to target report and pulse highlight
  useEffect(() => {
    if (highlightedId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`report-${highlightedId}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [highlightedId, data]);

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

    if (!resolutionNote.trim()) {
      toast.error("Vui lòng nhập lý do / ghi chú xử lý của Quản trị viên trước khi hoàn tất");
      return;
    }

    try {
      // 1. Resolve or reject report with mandatory resolutionNote
      await resolveReport({
        id: resolvingTarget.id,
        status: resolvingTarget.actionType === "RESOLVE" ? "RESOLVED" : "REJECTED",
        resolutionNote: resolutionNote.trim(),
      }).unwrap();

      // 2. If RESOLVED, auto-hide the accused listing
      if (resolvingTarget.actionType === "RESOLVE" && resolvingTarget.listingId) {
        try {
          await updateListing({
            id: resolvingTarget.listingId,
            status: "HIDDEN",
            rejectionReason: `Bị ẩn do khiếu nại vi phạm: ${resolutionNote.trim()}`,
          }).unwrap();
        } catch {
          // listing might already be hidden or deleted
        }
      }

      await Promise.all([refetchStats(), refetchReports()]);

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
    { id: "PENDING", label: "Chờ xử lý", count: stats?.pendingReports ?? 0, alert: true },
    { id: "RESOLVED", label: "Đã chấp thuận", count: stats?.resolvedReports ?? 0 },
    { id: "REJECTED", label: "Đã bác bỏ", count: stats?.rejectedReports ?? 0 },
    { id: "ALL", label: "Tất cả khiếu nại", count: stats?.totalReports ?? 0 },
  ];

  return (
    <div className="space-y-4 app-container pb-10">
      {/* Header đồng bộ /quan-ly */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Xử lý khiếu nại & Tố cáo
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tiếp nhận và phán quyết các báo cáo phòng ảo, lừa tiền cọc và sai thông tin từ khách thuê.
            {activeTab === "PENDING" && " Hàng chờ được xếp theo mức ưu tiên do hệ thống gợi ý; quyết định vẫn do bạn đưa ra."}
          </p>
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

      {/* Reports Table - Thiết kế phẳng, tối giản, không lồng hộp */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 pl-4 pr-3 whitespace-nowrap">Mã vụ / Thời gian</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Lý do vi phạm</th>
                <th className="py-3.5 px-3 max-w-[280px]">Bài đăng bị phản ánh</th>
                <th className="py-3.5 px-3 max-w-[280px]">Nội dung phản ánh</th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap">Trạng thái</th>
                <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Đang tải dữ liệu khiếu nại...
                  </td>
                </tr>
              ) : data?.items?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                    <p className="font-semibold text-slate-700">Không có khiếu nại nào trong danh mục này</p>
                  </td>
                </tr>
              ) : (
                data?.items?.map((item) => {
                  const reasonInfo = REASON_LABELS[item.reason] || {
                    label: item.reason,
                    color: "bg-slate-100 text-slate-700 border-slate-200",
                  };

                  const landlordName =
                    item.listing?.poster?.fullName && item.listing.poster.fullName !== "Chủ trọ"
                      ? item.listing.poster.fullName
                      : item.listing?.contactName || "Chủ trọ";
                  const landlordPhone =
                    item.listing?.poster?.phoneNumber?.number ||
                    item.listing?.contactPhone ||
                    "";
                  const reporterName =
                    item.reporter?.fullName && item.reporter.fullName !== "Khách thuê"
                      ? item.reporter.fullName
                      : "Khách thuê";
                  const reporterPhone = item.reporter?.phoneNumber?.number || "";

                  return (
                    <tr
                      key={item.id}
                      id={`report-${item.id}`}
                      className={cn(
                        "group transition-all duration-300",
                        item.id === highlightedId
                          ? "bg-amber-50/80 ring-2 ring-amber-400 shadow-xs"
                          : "hover:bg-[#f8fafc]"
                      )}
                    >
                      {/* Mã vụ / Thời gian */}
                      <td className="py-4 pl-4 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900">
                          <span>#{item.id.slice(-8)}</span>
                          {item.id === highlightedId && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-200 text-amber-900 animate-pulse">
                              Đang xử lý
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(item.createdAt).toLocaleDateString("vi-VN")}
                        </div>
                      </td>

                      {/* Lý do vi phạm */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <span className={cn("inline-flex items-center justify-center w-[155px] gap-1 rounded-md border py-0.5 text-[11px] font-semibold text-center whitespace-nowrap shadow-2xs", reasonInfo.color)}>
                          <AlertTriangle className="size-3 shrink-0" />
                          <span>{reasonInfo.label}</span>
                        </span>
                      </td>

                      {/* Bài đăng bị phản ánh */}
                      <td className="py-4 px-3 max-w-[280px]">
                        <Link
                          href={`/phong-tro/${item.listingId}`}
                          target="_blank"
                          className="font-semibold text-slate-900 hover:text-[#e03c31] truncate block transition-colors text-xs"
                          title={item.listing?.title || item.listingId}
                        >
                          {item.listing?.title || `Tin #${item.listingId.slice(-8)}`}
                        </Link>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          Chủ trọ: {landlordName} {landlordPhone && `· ${formatPhone(landlordPhone)}`}
                        </div>
                      </td>

                      {/* Nội dung phản ánh từ khách */}
                      <td className="py-4 px-3 min-w-[260px] max-w-md whitespace-normal">
                        <p className="text-slate-700 text-xs leading-relaxed break-words">
                          {item.description || "Không có mô tả chi tiết."}
                        </p>
                        <div className="text-[11px] text-slate-400 mt-1">
                          Bởi: {reporterName} {reporterPhone && `· ${formatPhone(reporterPhone)}`}
                        </div>
                        {item.triage && (
                          <div className="mt-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                            <span
                              className={cn(
                                "inline-flex items-center rounded border px-1.5 py-0.5 text-[10.5px] font-semibold",
                                PRIORITY_STYLES[item.triage.priority]?.className,
                              )}
                            >
                              {PRIORITY_STYLES[item.triage.priority]?.label}
                            </span>
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 list-disc pl-4">
                              {item.triage.reasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                            <p className="mt-1.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-600">Gợi ý:</span> {item.triage.suggestion}
                            </p>
                          </div>
                        )}
                        {item.resolutionNote && (
                          <p className="text-[11px] text-emerald-700 mt-1 font-medium break-words">
                            Admin: {item.resolutionNote}
                          </p>
                        )}
                      </td>

                      {/* Trạng thái */}
                      <td className="py-4 px-3 text-center whitespace-nowrap">
                        {item.status === "PENDING" && (
                          <span className="inline-flex items-center justify-center w-[105px] rounded-md border border-amber-200 bg-amber-50 py-0.5 text-[11px] font-semibold text-amber-700 text-center whitespace-nowrap shadow-2xs">
                            Chờ xử lý
                          </span>
                        )}
                        {item.status === "RESOLVED" && (
                          <span className="inline-flex items-center justify-center w-[105px] rounded-md border border-emerald-200 bg-emerald-50 py-0.5 text-[11px] font-semibold text-emerald-700 text-center whitespace-nowrap shadow-2xs">
                            Đã chấp thuận
                          </span>
                        )}
                        {item.status === "REJECTED" && (
                          <span className="inline-flex items-center justify-center w-[105px] rounded-md border border-slate-200 bg-slate-100 py-0.5 text-[11px] font-medium text-slate-600 text-center whitespace-nowrap shadow-2xs">
                            Đã bác bỏ
                          </span>
                        )}
                      </td>

                      {/* Thao tác */}
                      <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap">
                        {item.status === "PENDING" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() =>
                                handleOpenAction(
                                  item.id,
                                  item.listingId,
                                  item.listing?.title || "bài đăng",
                                  "RESOLVE"
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
                              title="Hạ tin vi phạm này khỏi sàn"
                            >
                              <EyeOff className="size-3 text-rose-600" />
                              <span>Hạ tin</span>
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
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
                              title="Bác bỏ khiếu nại (thông tin không đúng)"
                            >
                              <CheckCircle2 className="size-3 text-slate-400" />
                              <span>Bác bỏ</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs font-medium">Đã xử lý</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

        {/* Professional Pagination Bar */}
        {data && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-slate-200 bg-white rounded-xl px-4 py-3 text-xs text-slate-500 shadow-xs">
            <div>
              Hiển thị{" "}
              <span className="font-semibold text-slate-700">
                {data.total > 0 ? (data.page - 1) * data.limit + 1 : 0}
              </span>{" "}
              -{" "}
              <span className="font-semibold text-slate-700">
                {Math.min(data.page * data.limit, data.total)}
              </span>{" "}
              trên tổng số{" "}
              <span className="font-semibold text-slate-700">{data.total}</span> vụ việc
            </div>

            {data.totalPages > 1 && (
              <div className="inline-flex items-center gap-1">
                <button
                  disabled={!data.hasPrev}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Trang trước"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <span className="px-2 font-medium text-slate-700">
                  {data.page} / {data.totalPages}
                </span>
                <button
                  disabled={!data.hasNext}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Trang kế tiếp"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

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
                Lý do / Ghi chú xử lý của Quản trị viên <span className="text-rose-500">*</span>:
              </label>
              <textarea
                rows={3}
                required
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#e03c31] focus:ring-1 focus:ring-red-200"
                placeholder="Nhập căn cứ, lý do xử lý lưu vết hệ thống..."
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Bắt buộc nhập lý do xử lý để lưu vết kiểm duyệt minh bạch vào hệ thống.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setResolvingTarget(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={isResolving || !resolutionNote.trim()}
                className={cn(
                  "px-3.5 py-1.5 rounded-md font-semibold text-xs text-white transition-colors shadow-xs cursor-pointer disabled:opacity-50",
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

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Đang tải dữ liệu khiếu nại...</div>}>
      <AdminReportsContent />
    </Suspense>
  );
}

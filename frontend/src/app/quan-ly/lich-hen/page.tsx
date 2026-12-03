"use client";

import React, { Suspense, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarClock, Clock, Loader2, Phone, Search, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useAccountMode } from "@/hooks/useAccountMode";
import { useQueryFilters } from "@/hooks/useQueryFilters";
import { useGetMyAppointmentsQuery, useGetMyLeadsQuery, useUpdateAppointmentMutation } from "@/store/api/leadApi";
import { formatPrice } from "@/lib/utils";
import { ZaloIcon } from "@/components/common/ZaloIcon";

type AppointmentState = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED" | "COMPLETED";

/** Một dòng của GET /appointments (lịch mà người dùng là người đặt hoặc là chủ tin). */
interface AppointmentRow {
  id: string;
  scheduledAt: string;
  status: AppointmentState;
  note?: string | null;
  lead: {
    id: string;
    userId: string;
    user?: { id: string; fullName: string } | null;
    listing: { id: string; title: string; posterId: string };
  };
}

const STATUS_LABEL: Record<AppointmentState, { renter: string; landlord: string; tone: string }> = {
  PENDING: { renter: "Chờ chủ trọ xác nhận", landlord: "Chờ bạn xác nhận", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  CONFIRMED: { renter: "Đã xác nhận", landlord: "Đã xác nhận", tone: "bg-blue-50 text-blue-700 border-blue-200" },
  COMPLETED: { renter: "Đã xem phòng", landlord: "Đã xem phòng", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  REJECTED: { renter: "Chủ trọ đã từ chối", landlord: "Bạn đã từ chối", tone: "bg-slate-100 text-slate-600 border-slate-200" },
  CANCELLED: { renter: "Đã hủy", landlord: "Đã hủy", tone: "bg-slate-100 text-slate-500 border-slate-200" },
};

/** Cùng định nghĩa với thẻ "Lịch xem phòng sắp tới": chờ xác nhận hoặc đã xác nhận, giờ hẹn chưa tới. */
function isUpcoming(row: AppointmentRow, now: number): boolean {
  return (row.status === "PENDING" || row.status === "CONFIRMED") && new Date(row.scheduledAt).getTime() >= now;
}

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString("vi-VN", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function AppointmentsContent() {
  const { user } = useAuth();
  const { mode } = useAccountMode();
  const filters = useQueryFilters();
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const { data, isLoading, isError, fulfilledTimeStamp } = useGetMyAppointmentsQuery(
    { page: 1, limit: 200 },
    { refetchOnFocus: true },
  );
  // Mốc "bây giờ" là lúc nhận dữ liệu (cập nhật mỗi lần tải lại) để chia lịch sắp tới / đã qua ổn định giữa các lần vẽ
  const now = fulfilledTimeStamp ?? 0;
  const { data: renterLeads = [] } = useGetMyLeadsQuery({ scope: "renter" });
  const { data: landlordLeads = [] } = useGetMyLeadsQuery({ scope: "landlord" });
  const [updateAppointment, { isLoading: isCancelling }] = useUpdateAppointmentMutation();

  const isLandlord = mode === "LANDLORD";
  // Chủ trọ mặc định xem khách hẹn xem phòng của mình; người thuê chỉ có lịch do mình đặt
  const side = isLandlord && filters.get("side") !== "mine" ? "customers" : "mine";
  const onlyUpcoming = filters.get("filter") === "upcoming";

  // GET /appointments trả về cả lịch mình đặt lẫn lịch khách đặt vào tin của mình: tách theo vai trò trong từng lịch
  const { mine, customers } = useMemo(() => {
    const rows = (data?.items ?? []) as AppointmentRow[];
    return {
      mine: rows.filter((row) => row.lead.userId === user?.id),
      customers: rows.filter((row) => row.lead.listing.posterId === user?.id),
    };
  }, [data, user?.id]);

  const leadById = useMemo(() => {
    const map = new Map<string, (typeof renterLeads)[number]>();
    for (const lead of [...renterLeads, ...landlordLeads]) map.set(lead.id, lead);
    return map;
  }, [renterLeads, landlordLeads]);

  const sideRows = side === "mine" ? mine : customers;
  const { rows, upcomingCount } = useMemo(() => {
    const upcoming = sideRows.filter((row) => isUpcoming(row, now));
    // Lịch sắp tới lên đầu (gần nhất trước), sau đó là lịch đã qua (mới nhất trước)
    const sorted = [...(onlyUpcoming ? upcoming : sideRows)].sort((a, b) => {
      const ua = isUpcoming(a, now);
      const ub = isUpcoming(b, now);
      if (ua !== ub) return ua ? -1 : 1;
      const diff = new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
      return ua ? diff : -diff;
    });
    return { rows: sorted, upcomingCount: upcoming.length };
  }, [sideRows, onlyUpcoming, now]);

  const handleCancel = async (id: string) => {
    try {
      await updateAppointment({ id, status: "CANCELLED" }).unwrap();
      toast.success("Đã hủy lịch xem phòng, chủ trọ sẽ nhận được thông báo.");
    } catch (err) {
      const message = (err as { data?: { message?: unknown } })?.data?.message;
      toast.error(typeof message === "string" ? message : "Không thể hủy lịch. Vui lòng thử lại.");
    } finally {
      setConfirmCancelId(null);
    }
  };

  if (mode === "LOADING" || isLoading) {
    return (
      <div className="py-24 flex items-center justify-center text-xs text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải lịch hẹn...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {isLandlord ? "Lịch hẹn xem phòng" : "Lịch xem phòng của tôi"}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {side === "mine"
            ? "Các lịch bạn đã đặt để đi xem phòng. Bạn có thể hủy lịch nếu không đi được để chủ trọ sắp xếp cho người khác."
            : "Các lịch khách đặt xem phòng của bạn. Xác nhận, từ chối hoặc đổi giờ trong mục Quản lý khách hàng."}
        </p>
      </div>

      {isLandlord && (
        <div className="flex items-center gap-1.5 text-xs">
          {([
            { id: "customers", label: "Khách hẹn xem phòng của bạn", count: customers.length },
            { id: "mine", label: "Lịch bạn đi xem phòng", count: mine.length },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => filters.set({ side: tab.id === "mine" ? "mine" : null })}
              className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${side === tab.id
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-slate-400 font-semibold text-[11px] mr-1">Hiển thị:</span>
        <button
          type="button"
          onClick={() => filters.set({ filter: "upcoming" })}
          className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${onlyUpcoming ? "bg-[#e03c31] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
        >
          Sắp tới ({upcomingCount})
        </button>
        <button
          type="button"
          onClick={() => filters.set({ filter: null })}
          className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${!onlyUpcoming ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
        >
          Tất cả ({sideRows.length})
        </button>
        {onlyUpcoming && (
          <button
            type="button"
            onClick={() => filters.set({ filter: null })}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#e03c31] cursor-pointer"
          >
            <X className="w-3 h-3" /> Bỏ lọc
          </button>
        )}
      </div>

      {isError ? (
        <p className="p-10 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
          Chưa tải được lịch hẹn, bạn thử tải lại trang nhé.
        </p>
      ) : rows.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500 space-y-2">
          <CalendarClock className="w-10 h-10 mx-auto text-slate-300" />
          <p className="font-bold text-sm text-slate-600">
            {onlyUpcoming ? "Không có lịch hẹn sắp tới" : "Chưa có lịch hẹn nào"}
          </p>
          {side === "mine" ? (
            <>
              <p>Mở một phòng bạn thích và bấm &quot;Đặt lịch xem phòng&quot;, hoặc nhờ trợ lý AI đặt giúp.</p>
              <Link
                href="/phong-tro"
                className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white font-semibold transition-colors"
              >
                <Search className="w-3.5 h-3.5" /> Tìm phòng
              </Link>
            </>
          ) : (
            <p>Khi khách đặt lịch xem phòng của bạn, lịch sẽ hiện ở đây.</p>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const lead = leadById.get(row.lead.id);
            const label = STATUS_LABEL[row.status] ?? STATUS_LABEL.PENDING;
            const upcoming = isUpcoming(row, now);
            const landlordPhone = (lead?.landlord?.phoneNumber || "").replace(/\D/g, "");
            return (
              <li
                key={row.id}
                className={`bg-white rounded-xl border shadow-xs p-4 flex flex-col sm:flex-row gap-3.5 ${upcoming ? "border-slate-200" : "border-slate-200/70 opacity-90"}`}
              >
                <div className="relative w-full sm:w-24 h-32 sm:h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  <Image
                    src={lead?.listingImage || "/images/room-fallback.svg"}
                    alt={row.lead.listing.title}
                    fill
                    sizes="(max-width: 640px) 100vw, 96px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${label.tone}`}>
                      {side === "mine" ? label.renter : label.landlord}
                    </span>
                    {upcoming && <span className="text-[10px] font-semibold text-[#e03c31]">Sắp tới</span>}
                  </div>
                  <Link
                    href={`/phong-tro/${row.lead.listing.id}`}
                    className="block font-bold text-sm text-slate-900 hover:text-[#e03c31] line-clamp-1"
                  >
                    {row.lead.listing.title}
                  </Link>
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-[#e03c31]" /> {formatSlot(row.scheduledAt)}
                    {lead?.listingPrice ? (
                      <span className="font-bold text-[#e03c31]">· {formatPrice(lead.listingPrice)}</span>
                    ) : null}
                  </p>
                  {row.note && <p className="text-[11px] text-slate-500 line-clamp-2">Ghi chú: {row.note}</p>}
                </div>
                <div className="flex sm:flex-col items-start sm:items-end justify-between gap-2 shrink-0 text-[11px]">
                  {side === "mine" ? (
                    <>
                      <span className="text-slate-500">
                        Chủ trọ: <strong className="text-slate-700">{lead?.landlord?.name || "Chủ tin đăng"}</strong>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {landlordPhone && (
                          <>
                            <a
                              href={`tel:${landlordPhone}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
                            >
                              <Phone className="w-3 h-3 text-emerald-600" /> Gọi
                            </a>
                            <a
                              href={`https://zalo.me/${landlordPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition-colors"
                            >
                              <ZaloIcon className="w-3 h-3" /> Zalo
                            </a>
                          </>
                        )}
                        {upcoming &&
                          (confirmCancelId === row.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isCancelling}
                                onClick={() => handleCancel(row.id)}
                                className="px-2 py-1 rounded bg-[#e03c31] hover:bg-[#c82b21] text-white font-semibold transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {isCancelling ? "Đang hủy..." : "Xác nhận hủy"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
                              >
                                Không
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(row.id)}
                              className="px-2 py-1 rounded border border-slate-200 text-slate-600 hover:border-red-200 hover:text-[#e03c31] font-semibold transition-colors cursor-pointer"
                            >
                              Hủy lịch
                            </button>
                          ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-500">
                        Khách: <strong className="text-slate-700">{row.lead.user?.fullName || "Khách thuê"}</strong>
                      </span>
                      <Link
                        href="/quan-ly/khach-hang"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-700 hover:border-red-200 hover:text-[#e03c31] font-semibold transition-colors"
                      >
                        <Users className="w-3 h-3" /> {row.status === "PENDING" ? "Xác nhận / từ chối" : "Xem khách hàng"}
                      </Link>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex items-center justify-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải lịch hẹn...
        </div>
      }
    >
      <AppointmentsContent />
    </Suspense>
  );
}

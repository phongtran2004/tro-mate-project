"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DoorOpen, KeyRound, Pencil, Plus, Search } from "lucide-react";
import type { RentalProperty, RoomUnit } from "@/types/property";
import { cn, formatPrice } from "@/lib/utils";
import { useOccupyRoomMutation, useVacateRoomMutation } from "@/store/api/propertyApi";
import { describeOccupancy, RentalAction, RentalConfirmModal } from "../RentalConfirmModal";
import {
  compareRooms,
  describeRoomListing,
  filterOf,
  floorLabel,
  RoomFilter,
  RoomListingView,
  Tone,
} from "./roomListingState";

interface RoomTableProps {
  property: RentalProperty;
  onAddRoom: () => void;
  onEditRoom: (room: RoomUnit) => void;
}

const TONE_CLASS: Record<Tone, string> = {
  positive: "text-emerald-700",
  waiting: "text-amber-700",
  negative: "text-rose-700",
  neutral: "text-slate-600",
  muted: "text-slate-400",
};
const DOT_CLASS: Record<Tone, string> = {
  positive: "bg-emerald-500",
  waiting: "bg-amber-500",
  negative: "bg-rose-500",
  neutral: "bg-slate-400",
  muted: "bg-transparent border border-slate-300",
};

const FILTERS: Array<{ id: RoomFilter; label: string }> = [
  { id: "ALL", label: "Tất cả" },
  { id: "LIVE", label: "Đang hiển thị" },
  { id: "PENDING", label: "Chờ duyệt" },
  { id: "NEEDS_ACTION", label: "Cần xử lý" },
  { id: "NONE", label: "Chưa đăng tin" },
];

interface Row {
  room: RoomUnit;
  code: string;
  view: RoomListingView;
}

function ListingStatus({ view }: { view: RoomListingView }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap", TONE_CLASS[view.tone])}>
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", DOT_CLASS[view.tone])} aria-hidden="true" />
      {view.label}
    </span>
  );
}

/** Giá lấy từ tin đăng. Tin không còn hiển thị thì giá in nhạt: đó là giá ở lần đăng gần nhất. */
function Price({ row }: { row: Row }) {
  const listing = row.room.listing;
  if (!listing) return <span className="text-slate-400">—</span>;
  const live = row.view.state === "LIVE";
  return (
    <span className={live ? "text-slate-900" : "text-slate-400"} title={live ? undefined : "Giá trong tin gần nhất"}>
      {formatPrice(listing.rentalPrice)}
    </span>
  );
}

const formatDay = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "");

/** Tình trạng cho thuê do chủ trọ ghi nhận: đang cho thuê (từ ngày nào) hoặc còn trống. */
function RentalStatus({ room }: { room: RoomUnit }) {
  if (room.status === "OCCUPIED") {
    return (
      <span className="inline-flex flex-col text-xs leading-tight">
        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
          Đang cho thuê
        </span>
        {room.occupiedAt && <span className="pl-3 text-slate-400">từ {formatDay(room.occupiedAt)}</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full border border-slate-400 shrink-0" aria-hidden="true" />
      Còn trống
    </span>
  );
}

function Actions({
  row,
  onEditRoom,
  onRental,
}: {
  row: Row;
  onEditRoom: (room: RoomUnit) => void;
  onRental: (row: Row, action: RentalAction) => void;
}) {
  const occupied = row.room.status === "OCCUPIED";
  // Phòng đang có người thuê thì chưa đăng tin mới được: ẩn nút "Đăng tin"
  const showListingAction = !(occupied && row.view.state === "NONE");
  const primary = row.view.state === "NONE";
  return (
    <div className="flex items-center justify-end gap-1">
      {occupied ? (
        <button
          type="button"
          onClick={() => onRental(row, "VACATE")}
          className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-sky-700 hover:bg-sky-50 whitespace-nowrap cursor-pointer"
          title="Khách đã trả phòng: phòng trở lại còn trống"
        >
          <DoorOpen className="w-3.5 h-3.5" aria-hidden="true" />
          Trả phòng
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onRental(row, "OCCUPY")}
          className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 whitespace-nowrap cursor-pointer"
          title="Phòng đã có người thuê: ẩn tin và hủy lịch xem phòng sắp tới"
        >
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          Đã cho thuê
        </button>
      )}
      {showListingAction && (
        <Link
          href={row.view.action.href}
          className={cn(
            "inline-flex h-8 items-center rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap",
            primary ? "bg-slate-900 text-white hover:bg-slate-800" : "text-slate-700 hover:bg-slate-100",
          )}
        >
          {row.view.action.label}
        </Link>
      )}
      <button
        type="button"
        onClick={() => onEditRoom(row.room)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        aria-label={`Sửa thông tin phòng ${row.code}`}
        title="Sửa số phòng, tầng, diện tích"
      >
        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Phòng của một dãy trọ, xếp theo tầng. Mỗi phòng cho biết tin đăng của nó đang ở trạng thái nào và việc
 * tiếp theo chủ trọ có thể làm (xem tin, sửa tin bị từ chối, đăng tin cho phòng chưa có tin).
 */
export function RoomTable({ property, onAddRoom, onEditRoom }: RoomTableProps) {
  const [filter, setFilter] = useState<RoomFilter>("ALL");
  const [query, setQuery] = useState("");
  const router = useRouter();
  const [occupyRoom, { isLoading: isOccupying }] = useOccupyRoomMutation();
  const [vacateRoom, { isLoading: isVacating }] = useVacateRoomMutation();
  const [pending, setPending] = useState<{ row: Row; action: RentalAction } | null>(null);

  const confirmRental = async () => {
    if (!pending) return;
    const { row, action } = pending;
    try {
      if (action === "OCCUPY") {
        const result = await occupyRoom(row.room.id).unwrap();
        toast.success(`Phòng ${row.code}: ${describeOccupancy(result)}`);
      } else {
        const result = await vacateRoom(row.room.id).unwrap();
        const latest = result.latestListing;
        const canRepost = latest && (latest.status === "HIDDEN" || latest.status === "EXPIRED");
        toast.success(`Phòng ${row.code} đã trở lại Còn trống.`, {
          description: canRepost ? "Bạn có thể đăng lại tin cũ của phòng này." : "Bạn có thể đăng tin mới cho phòng này.",
          action: canRepost
            ? { label: "Đăng lại tin", onClick: () => router.push(`/quan-ly/tin-dang?status=${latest!.status}`) }
            : { label: "Đăng tin", onClick: () => router.push(`/dang-tin?room=${row.room.id}`) },
        });
      }
      setPending(null);
    } catch (err: any) {
      toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể cập nhật tình trạng phòng. Vui lòng thử lại.");
    }
  };
  const openRental = (row: Row, action: RentalAction) => setPending({ row, action });

  const rows: Row[] = useMemo(
    () =>
      property.rooms
        .map((room) => ({
          room,
          code: room.code ?? room.roomNumber.replace(/^Phòng\s+/i, ""),
          view: describeRoomListing(room.id, room.listing),
        }))
        .sort((a, b) => compareRooms({ floor: a.room.floor, code: a.code }, { floor: b.room.floor, code: b.code })),
    [property.rooms],
  );

  const counts = useMemo(() => {
    const result: Record<RoomFilter, number> = { ALL: rows.length, LIVE: 0, PENDING: 0, NEEDS_ACTION: 0, NONE: 0 };
    for (const row of rows) result[filterOf(row.view.state)] += 1;
    return result;
  }, [rows]);

  const needle = query.trim().toLowerCase();
  const visible = rows.filter(
    (row) => (filter === "ALL" || filterOf(row.view.state) === filter) && (!needle || row.code.toLowerCase().includes(needle)),
  );
  const floors = Array.from(new Set(visible.map((row) => row.room.floor)));
  const occupiedCount = rows.filter((row) => row.room.status === "OCCUPIED").length;
  const fullAddress = [property.address, property.ward, property.district, property.province].filter(Boolean).join(", ");

  return (
    <section className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white" aria-labelledby="property-heading">
      {/* Thông tin dãy trọ */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between px-5 pt-5 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 id="property-heading" className="text-lg font-semibold text-slate-900 leading-snug">
            {property.name}
          </h2>
          {fullAddress && <p className="mt-0.5 text-sm text-slate-500">{fullAddress}</p>}
          {rows.length > 0 && (
            <p className="mt-1.5 text-xs text-slate-500">
              {rows.length} phòng · <span className="font-medium text-emerald-700">{occupiedCount} đang cho thuê</span> ·{" "}
              {rows.length - occupiedCount} còn trống
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onAddRoom}
          className="shrink-0 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#e03c31] px-3.5 text-sm font-semibold text-white hover:bg-[#c82b21] cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Thêm phòng
        </button>
      </header>

      {rows.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <p className="text-sm font-medium text-slate-800">Dãy trọ này chưa có phòng nào</p>
          <p className="mt-1 text-sm text-slate-500">Thêm phòng để có thể đăng tin cho từng phòng.</p>
          <button
            type="button"
            onClick={onAddRoom}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Thêm phòng đầu tiên
          </button>
        </div>
      ) : (
        <>
          {/* Bộ lọc theo tình trạng tin: số đếm ở mỗi mục cũng là phần tóm tắt của dãy trọ */}
          <div className="flex flex-col gap-3 px-5 py-3 md:flex-row md:items-center md:justify-between border-b border-slate-100">
            <div role="tablist" aria-label="Lọc phòng theo tình trạng tin đăng" className="flex flex-wrap gap-1">
              {FILTERS.filter((item) => item.id === "ALL" || counts[item.id] > 0).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(item.id)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer",
                      active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {item.label}
                    <span className={cn("tabular-nums", active ? "text-white/70" : "text-slate-400")}>{counts[item.id]}</span>
                  </button>
                );
              })}
            </div>
            {rows.length > 8 && (
              <div className="relative md:w-56">
                <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Tìm số phòng"
                  aria-label="Tìm số phòng"
                  className="w-full h-8 rounded-md border border-slate-200 pl-8 pr-3 text-sm outline-none focus:border-slate-400"
                />
              </div>
            )}
          </div>

          {visible.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">Không có phòng nào khớp bộ lọc.</p>
          ) : (
            <>
              {/* Bảng cho màn hình rộng */}
              <table className="hidden md:table w-full text-sm">
                <caption className="sr-only">Danh sách phòng của {property.name}</caption>
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th scope="col" className="px-5 py-2.5 font-medium">Phòng</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Diện tích</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Giá thuê</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Tình trạng</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Tin đăng</th>
                    <th scope="col" className="px-5 py-2.5"><span className="sr-only">Thao tác</span></th>
                  </tr>
                </thead>
                {floors.map((floor) => {
                  const floorRows = visible.filter((row) => row.room.floor === floor);
                  return (
                    <tbody key={floor} className="border-t border-slate-100">
                      <tr>
                        <th scope="rowgroup" colSpan={6} className="bg-slate-50/70 px-5 py-1.5 text-left text-xs font-medium text-slate-500">
                          {floorLabel(floor)} <span className="font-normal text-slate-400">· {floorRows.length} phòng</span>
                        </th>
                      </tr>
                      {floorRows.map((row) => (
                        <tr key={row.room.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                          <th scope="row" className="px-5 py-2.5 text-left font-semibold text-slate-900 tabular-nums">{row.code}</th>
                          <td className="px-3 py-2.5 text-slate-600 tabular-nums">{row.room.area} m²</td>
                          <td className="px-3 py-2.5 tabular-nums"><Price row={row} /></td>
                          <td className="px-3 py-2.5"><RentalStatus room={row.room} /></td>
                          <td className="px-3 py-2.5"><ListingStatus view={row.view} /></td>
                          <td className="px-5 py-1.5"><Actions row={row} onEditRoom={onEditRoom} onRental={openRental} /></td>
                        </tr>
                      ))}
                    </tbody>
                  );
                })}
              </table>

              {/* Danh sách cho điện thoại */}
              <div className="md:hidden">
                {floors.map((floor) => {
                  const floorRows = visible.filter((row) => row.room.floor === floor);
                  return (
                    <div key={floor} className="border-t border-slate-100 first:border-t-0">
                      <p className="bg-slate-50/70 px-5 py-1.5 text-xs font-medium text-slate-500">
                        {floorLabel(floor)} <span className="font-normal text-slate-400">· {floorRows.length} phòng</span>
                      </p>
                      <ul>
                        {floorRows.map((row) => (
                          <li key={row.room.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-slate-100 px-5 py-3">
                            <div className="min-w-0 flex-1 basis-48">
                              <p className="text-sm">
                                <span className="font-semibold text-slate-900">Phòng {row.code}</span>
                                <span className="text-slate-500"> · {row.room.area} m² · </span>
                                <Price row={row} />
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <RentalStatus room={row.room} />
                                <ListingStatus view={row.view} />
                              </div>
                            </div>
                            <div className="ml-auto">
                              <Actions row={row} onEditRoom={onEditRoom} onRental={openRental} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      <RentalConfirmModal
        isOpen={!!pending}
        action={pending?.action ?? "OCCUPY"}
        subject={pending ? `Phòng ${pending.row.code} · ${property.name}` : undefined}
        isLoading={isOccupying || isVacating}
        onConfirm={confirmRental}
        onClose={() => setPending(null)}
      />
    </section>
  );
}

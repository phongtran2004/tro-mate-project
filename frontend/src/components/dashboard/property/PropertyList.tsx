"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import type { RentalProperty } from "@/types/property";
import { cn } from "@/lib/utils";
import { listingStateOf } from "./roomListingState";

interface PropertyListProps {
  properties: RentalProperty[];
  selectedId?: string;
  onSelect: (property: RentalProperty) => void;
  onAdd: () => void;
}

/** Danh sách dài thì mới cần ô tìm. */
const SEARCH_THRESHOLD = 6;

function locality(property: RentalProperty): string {
  return [property.district, property.province].filter(Boolean).join(", ");
}

function liveCount(property: RentalProperty): number {
  return property.rooms.filter((room) => listingStateOf(room.listing) === "LIVE").length;
}

/**
 * Cột chọn dãy trọ. Trên màn hình rộng là danh sách dọc cố định bên trái; trên điện thoại thu lại
 * thành một ô chọn để phần phòng của dãy đang chọn nằm ngay bên dưới, không phải cuộn qua cả danh sách.
 */
export function PropertyList({ properties, selectedId, onSelect, onAdd }: PropertyListProps) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return properties;
    return properties.filter((property) =>
      `${property.name} ${property.address} ${locality(property)}`.toLowerCase().includes(needle),
    );
  }, [properties, query]);

  return (
    <>
      {/* Điện thoại và máy tính bảng */}
      <div className="lg:hidden flex items-end gap-2">
        <label className="flex-1 min-w-0">
          <span className="block text-xs font-medium text-slate-600 mb-1">Dãy trọ</span>
          <select
            value={selectedId ?? ""}
            onChange={(event) => {
              const next = properties.find((property) => property.id === event.target.value);
              if (next) onSelect(next);
            }}
            className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-500"
          >
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name} ({property.rooms.length} phòng)
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={onAdd}
          className="h-10 shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Dãy trọ
        </button>
      </div>

      {/* Màn hình rộng */}
      <aside className="hidden lg:flex flex-col w-80 shrink-0 self-start sticky top-20 max-h-[calc(100vh-6rem)] rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Dãy trọ <span className="font-normal text-slate-500">· {properties.length}</span>
          </h2>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Thêm
          </button>
        </div>

        {properties.length > SEARCH_THRESHOLD && (
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm theo tên hoặc khu vực"
                aria-label="Tìm dãy trọ"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
              />
            </div>
          </div>
        )}

        <nav aria-label="Danh sách dãy trọ" className="flex-1 overflow-y-auto border-t border-slate-100 py-1.5">
          {visible.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">Không có dãy trọ nào khớp &ldquo;{query}&rdquo;.</p>
          ) : (
            <ul>
              {visible.map((property) => {
                const isSelected = property.id === selectedId;
                const live = liveCount(property);
                return (
                  <li key={property.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(property)}
                      aria-current={isSelected ? "true" : undefined}
                      className={cn(
                        "relative w-full text-left px-4 py-2.5 cursor-pointer transition-colors",
                        isSelected ? "bg-slate-100" : "hover:bg-slate-50",
                      )}
                    >
                      {isSelected && <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#e03c31]" aria-hidden="true" />}
                      <span className={cn("block truncate text-sm", isSelected ? "font-semibold text-slate-900" : "font-medium text-slate-800")}>
                        {property.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        {property.rooms.length} phòng
                        {live > 0 && ` · ${live} đang hiển thị`}
                        {locality(property) && ` · ${locality(property)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>
      </aside>
    </>
  );
}

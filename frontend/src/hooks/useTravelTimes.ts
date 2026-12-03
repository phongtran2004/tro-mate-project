"use client";

import { useEffect, useMemo, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import type { TravelInfo } from "@/lib/geo/travel";
import {
  MAX_TRAVEL_DESTINATIONS,
  travelOriginKey,
  useGetTravelTimesQuery,
  type TravelDestination,
  type TravelPoint,
  type TravelTimesRequest,
} from "@/store/api/travelApi";

const DEFAULT_DEBOUNCE_MS = 400;
const EMPTY: Readonly<Record<string, TravelInfo>> = Object.freeze({});

interface PreparedRequest {
  /** Điểm gốc + danh sách mã đã sắp xếp: cùng khoá thì không gọi lại. */
  key: string;
  originKey: string;
  body: TravelTimesRequest;
}

/** Làm tròn ~11 m: vị trí GPS dao động nhẹ không làm gọi lại máy chủ. */
function roundCoord(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}

function isValidPoint(point: TravelPoint | null | undefined): point is TravelPoint {
  return Boolean(point && Number.isFinite(point.lat) && Number.isFinite(point.lng));
}

/**
 * Thời gian di chuyển theo đường đi từ một điểm gốc tới nhiều phòng, lấy từ máy chủ.
 *
 * - Không chặn hiển thị: trong lúc chờ hoặc khi lỗi, `get(id)` trả null để nơi gọi giữ ước tính tại chỗ.
 * - Gộp một yêu cầu cho cả danh sách (tối đa 200 phòng), bỏ trùng và sắp theo mã nên đổi thứ tự sắp xếp
 *   danh sách không gây gọi lại.
 * - Chờ người dùng ngừng thao tác (kéo bản đồ, đổi bộ lọc, xem thêm) một khoảng ngắn rồi mới gọi. Trong
 *   lúc chờ danh sách mới, các phòng đã có kết quả (cùng điểm gốc) vẫn giữ kết quả cũ, không nhấp nháy.
 * - Không có điểm gốc hoặc không có phòng nào có toạ độ thì không gọi.
 */
export function useTravelTimes(
  origin: TravelPoint | null | undefined,
  destinations: readonly TravelDestination[],
  options?: { debounceMs?: number },
) {
  const debounceMs = options?.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const originLat = isValidPoint(origin) ? roundCoord(origin.lat) : null;
  const originLng = isValidPoint(origin) ? roundCoord(origin.lng) : null;

  const request = useMemo<PreparedRequest | null>(() => {
    if (originLat === null || originLng === null) return null;
    const byId = new Map<string, TravelDestination>();
    for (const dest of destinations) {
      if (byId.size >= MAX_TRAVEL_DESTINATIONS) break;
      if (!dest.id || byId.has(dest.id) || !isValidPoint(dest)) continue;
      byId.set(dest.id, { id: dest.id, lat: dest.lat, lng: dest.lng });
    }
    if (byId.size === 0) return null;
    const sorted = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const originPoint = { lat: originLat, lng: originLng };
    const originKey = travelOriginKey(originPoint);
    return {
      key: `${originKey}|${sorted.map((d) => d.id).join(",")}`,
      originKey,
      body: { origin: originPoint, destinations: sorted },
    };
  }, [originLat, originLng, destinations]);

  const [debounced, setDebounced] = useState<PreparedRequest | null>(null);

  useEffect(() => {
    if (!request) return;
    const timer = setTimeout(() => {
      // Cùng khoá thì giữ nguyên đối tượng cũ: không render lại vô ích
      setDebounced((prev) => (prev?.key === request.key ? prev : request));
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [request, debounceMs]);

  // Gọi theo yêu cầu đã "lắng" gần nhất nếu cùng điểm gốc với hiện tại (yêu cầu cũ đã có trong bộ nhớ
  // đệm nên không gọi lại); đổi điểm gốc thì bỏ hẳn kết quả cũ cho tới khi hết thời gian chờ.
  const queryArg = request && debounced && debounced.originKey === request.originKey ? debounced.body : null;
  const { data, isFetching, isError } = useGetTravelTimesQuery(queryArg ?? skipToken);

  // `data` giữ kết quả thành công gần nhất (kể cả của danh sách trước) trong lúc tải danh sách mới;
  // chỉ dùng khi đúng điểm gốc hiện tại. Kết quả theo từng phòng không phụ thuộc các phòng khác.
  const byId = request && data && data.originKey === request.originKey ? data.byId : EMPTY;
  const hasRoad = useMemo(
    () => (request ? request.body.destinations.some((dest) => byId[dest.id]?.source === "OSRM") : false),
    [request, byId],
  );

  return {
    /** Kết quả cho một phòng, null khi chưa có (nơi gọi hiển thị ước tính tại chỗ). */
    get: (id: string): TravelInfo | null => (Object.hasOwn(byId, id) ? byId[id] : null),
    /** Có ít nhất một phòng trong danh sách hiện tại có kết quả theo đường đi (để hiện ghi công OSM). */
    hasRoad,
    isFetching: Boolean(queryArg) && isFetching,
    isError,
  };
}

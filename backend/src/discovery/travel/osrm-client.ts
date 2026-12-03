/**
 * Gọi bộ chỉ đường OSRM tự cài (HTTP API v5). Chỉ gửi toạ độ đã làm tròn, không gửi thông tin nào khác.
 *
 * Phân loại lỗi để ngắt mạch đúng:
 *  - OsrmUnavailableError: mất kết nối, quá thời gian chờ, lỗi 5xx, phản hồi không phải của OSRM
 *    → tính là dịch vụ hỏng.
 *  - OsrmQueryError: OSRM vẫn trả lời nhưng từ chối truy vấn (NoSegment, TooBig, InvalidQuery…)
 *    → dịch vụ vẫn sống, chỉ dùng công thức ước tính cho truy vấn đó.
 */
import { isInVietnam, LatLng, OsrmLeg, roundCoord } from './travel-time';

/**
 * Số điểm đến tối đa trong một lần gọi /table: giữ đường dẫn ngắn (~2 KB) và mỗi lượt gọi nhanh, nằm
 * xa dưới giới hạn nguồn × đích của osrm-routed (--max-table-size, mặc định 100 → 100 × 100).
 */
export const OSRM_TABLE_CHUNK = 100;
/** Điểm cách đường gần nhất xa hơn mức này (mét) thì kết quả không đáng tin, dùng ước tính. */
export const OSRM_MAX_SNAP_M = 1000;
/** Cặp điểm dùng để kiểm tra tình trạng (trung tâm TP. Hồ Chí Minh). */
const HEALTH_PROBE: [LatLng, LatLng] = [
  { lat: 10.7769, lng: 106.7009 },
  { lat: 10.7798, lng: 106.6990 },
];

export class OsrmUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OsrmUnavailableError';
  }
}

export class OsrmQueryError extends Error {
  constructor(
    readonly code: string,
    message?: string,
  ) {
    super(message ? `${code}: ${message}` : code);
    this.name = 'OsrmQueryError';
  }
}

/** Toạ độ ngoài khung Việt Nam: lỗi của bên gọi, không gửi đi và không tính là OSRM hỏng. */
export class OsrmInvalidCoordinateError extends RangeError {
  constructor(readonly point: LatLng) {
    super(`Coordinate ${point.lat},${point.lng} is outside the Vietnam bounding box`);
    this.name = 'OsrmInvalidCoordinateError';
  }
}

/** Mọi điểm phải nằm trong khung Việt Nam (dữ liệu đường chỉ có Việt Nam). */
function assertInVietnam(points: readonly LatLng[]): void {
  const invalid = points.find((point) => !isInVietnam(point));
  if (invalid) throw new OsrmInvalidCoordinateError(invalid);
}

export interface OsrmClientOptions {
  /** Ví dụ http://localhost:5005 (không có dấu / ở cuối). */
  baseUrl: string;
  timeoutMs: number;
  /** Tên hồ sơ trong đường dẫn API; osrm-routed bỏ qua giá trị này nhưng API v5 bắt buộc có. */
  profile?: string;
}

interface OsrmWaypoint {
  distance?: number;
}

interface OsrmResponse {
  code?: string;
  message?: string;
  durations?: (number | null)[][];
  distances?: (number | null)[][];
  sources?: OsrmWaypoint[];
  destinations?: OsrmWaypoint[];
  routes?: { duration?: number; distance?: number }[];
}

const formatCoord = (point: LatLng): string =>
  `${roundCoord(point.lng).toFixed(5)},${roundCoord(point.lat).toFixed(5)}`;

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export class OsrmClient {
  private readonly baseUrl: string;
  private readonly profile: string;

  constructor(private readonly options: OsrmClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.profile = options.profile ?? 'driving';
  }

  /**
   * Một điểm xuất phát tới nhiều điểm đến (tối đa OSRM_TABLE_CHUNK). Phần tử null: không có đường
   * hoặc một trong hai điểm nằm quá xa đường.
   */
  async table(origin: LatLng, destinations: readonly LatLng[]): Promise<(OsrmLeg | null)[]> {
    if (destinations.length === 0) return [];
    if (destinations.length > OSRM_TABLE_CHUNK) {
      throw new RangeError(`OSRM table accepts at most ${OSRM_TABLE_CHUNK} destinations per request`);
    }
    assertInVietnam([origin, ...destinations]);
    const coordinates = [origin, ...destinations].map(formatCoord).join(';');
    const destinationIndexes = destinations.map((_, i) => i + 1).join(';');
    const body = await this.request(
      `/table/v1/${this.profile}/${coordinates}?sources=0&destinations=${destinationIndexes}&annotations=duration,distance`,
    );

    const durations = body.durations?.[0];
    const distances = body.distances?.[0];
    if (!Array.isArray(durations) || !Array.isArray(distances) || durations.length !== destinations.length || distances.length !== destinations.length) {
      throw new OsrmUnavailableError('OSRM table response has an unexpected shape');
    }
    const originSnap = body.sources?.[0]?.distance ?? 0;
    return destinations.map((_, i) => {
      const durationS = durations[i];
      const distanceM = distances[i];
      const destinationSnap = body.destinations?.[i]?.distance ?? 0;
      if (!isNumber(durationS) || !isNumber(distanceM)) return null;
      if (originSnap > OSRM_MAX_SNAP_M || destinationSnap > OSRM_MAX_SNAP_M) return null;
      return { durationS, distanceM };
    });
  }

  /** Đường đi cho một cặp điểm; null khi không có đường. */
  async route(from: LatLng, to: LatLng): Promise<OsrmLeg | null> {
    assertInVietnam([from, to]);
    try {
      const body = await this.request(
        `/route/v1/${this.profile}/${formatCoord(from)};${formatCoord(to)}?overview=false&steps=false&alternatives=false`,
      );
      const route = body.routes?.[0];
      if (!route || !isNumber(route.duration) || !isNumber(route.distance)) return null;
      return { durationS: route.duration, distanceM: route.distance };
    } catch (error) {
      if (error instanceof OsrmQueryError && error.code === 'NoRoute') return null;
      throw error;
    }
  }

  /** OSRM có đang trả lời không (kể cả khi từ chối truy vấn thử, máy chủ vẫn được coi là sống). */
  async ping(): Promise<boolean> {
    try {
      await this.route(HEALTH_PROBE[0], HEALTH_PROBE[1]);
      return true;
    } catch (error) {
      return error instanceof OsrmQueryError;
    }
  }

  private async request(path: string): Promise<OsrmResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs);
    const timeoutMessage = `OSRM did not answer within ${this.options.timeoutMs} ms`;
    try {
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}${path}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
      } catch (error) {
        throw new OsrmUnavailableError(controller.signal.aborted ? timeoutMessage : `OSRM request failed: ${(error as Error)?.message ?? error}`);
      }

      let body: OsrmResponse;
      try {
        body = (await response.json()) as OsrmResponse;
      } catch {
        throw new OsrmUnavailableError(controller.signal.aborted ? timeoutMessage : `OSRM returned a non-JSON response (HTTP ${response.status})`);
      }

      if (response.status >= 500) throw new OsrmUnavailableError(`OSRM returned HTTP ${response.status}`);
      const code = body && typeof body === 'object' ? body.code : undefined;
      if (code === 'Ok' && response.ok) return body;
      if (typeof code === 'string' && code !== 'Ok') throw new OsrmQueryError(code, body.message);
      throw new OsrmUnavailableError(`Unexpected OSRM response (HTTP ${response.status})`);
    } finally {
      clearTimeout(timer);
    }
  }
}

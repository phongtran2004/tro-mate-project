import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../config/app.config';
import { BreakerState, SimpleCircuitBreaker } from './circuit-breaker';
import { MAX_TRAVEL_DESTINATIONS } from './dto/travel-time.dto';
import { LruCache } from './lru-cache';
import { OSRM_TABLE_CHUNK, OsrmClient, OsrmQueryError } from './osrm-client';
import {
  chunk,
  estimateTravel,
  fromOsrmLeg,
  isInVietnam,
  LatLng,
  OsrmLeg,
  pairKey,
  straightLineKm,
  TravelEstimate,
  TravelSource,
  withinTravelRange,
} from './travel-time';

export interface TravelDestination extends LatLng {
  id: string;
}

export interface TravelTimeItem extends TravelEstimate {
  id: string;
}

export interface TravelTimesResult {
  /** Nguồn chung của cả danh sách: tất cả từ OSRM, tất cả ước tính, hay lẫn cả hai. */
  source: TravelSource | 'MIXED';
  counts: { osrm: number; estimate: number };
  items: TravelTimeItem[];
}

export interface TravelHealth {
  osrm: 'up' | 'down';
  /** Địa chỉ gốc của OSRM (không kèm thông tin đăng nhập); null khi chưa cấu hình. */
  url: string | null;
  breaker: BreakerState;
}

/** Ngắt mạch sau 3 lỗi liên tiếp, nghỉ 60 giây. */
export const BREAKER_FAILURES = 3;
export const BREAKER_COOLDOWN_MS = 60_000;
/** Bộ nhớ đệm kết quả OSRM theo cặp toạ độ đã làm tròn. Dữ liệu đường không đổi trong ngày. */
export const CACHE_MAX_ENTRIES = 5_000;
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
/** Thời gian chờ OSRM mặc định (ms) khi OSRM_TIMEOUT_MS trống hoặc không hợp lệ. */
export const DEFAULT_OSRM_TIMEOUT_MS = 1500;

/** Bỏ đường dẫn và thông tin đăng nhập, chỉ giữ giao thức + máy + cổng. */
function publicOrigin(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : null;
  } catch {
    return null;
  }
}

/**
 * Thời gian di chuyển từ một điểm tới nhiều phòng / địa điểm. Ưu tiên OSRM (đường bộ thật), luôn có
 * phương án dự phòng: OSRM chưa cấu hình, quá thời gian chờ, đang ngắt mạch hoặc không tìm được đường
 * thì dùng công thức ước tính cho đúng những điểm đó. Không bao giờ để lỗi OSRM làm hỏng yêu cầu.
 */
@Injectable()
export class TravelTimeService {
  private readonly logger = new Logger(TravelTimeService.name);
  private readonly osrm: OsrmClient | null;
  private readonly osrmUrl: string | null;
  private readonly breaker = new SimpleCircuitBreaker({
    failureThreshold: BREAKER_FAILURES,
    cooldownMs: BREAKER_COOLDOWN_MS,
  });
  /** null = OSRM đã trả lời là không có đường (cũng lưu để khỏi hỏi lại). */
  private readonly cache = new LruCache<OsrmLeg | null>({ maxEntries: CACHE_MAX_ENTRIES, ttlMs: CACHE_TTL_MS });

  constructor(config: ConfigService) {
    const settings = config.get<AppConfig['osrm']>('app.osrm');
    const url = settings?.url?.trim() ?? '';
    const timeoutMs =
      settings?.timeoutMs !== undefined && Number.isFinite(settings.timeoutMs) && settings.timeoutMs > 0
        ? settings.timeoutMs
        : DEFAULT_OSRM_TIMEOUT_MS;
    this.osrmUrl = url && publicOrigin(url) ? url : null;
    this.osrm = this.osrmUrl ? new OsrmClient({ baseUrl: this.osrmUrl, timeoutMs }) : null;
    if (url && !this.osrmUrl) {
      this.logger.warn('OSRM_URL không phải địa chỉ http(s) hợp lệ: thời gian di chuyển chỉ dùng công thức ước tính');
    } else if (!this.osrm) {
      this.logger.log('OSRM_URL trống: thời gian di chuyển chỉ dùng công thức ước tính');
    }
  }

  async travelTimes(origin: LatLng, destinations: readonly TravelDestination[]): Promise<TravelTimesResult> {
    if (destinations.length > MAX_TRAVEL_DESTINATIONS) {
      throw new BadRequestException(`Tối đa ${MAX_TRAVEL_DESTINATIONS} điểm đến cho mỗi yêu cầu`);
    }

    const straight = destinations.map((destination) => straightLineKm(origin, destination));
    const routable = destinations.map(
      (destination, i) => isInVietnam(origin) && isInVietnam(destination) && withinTravelRange(straight[i]),
    );
    const legs = await this.lookupLegs(
      origin,
      destinations.filter((_, i) => routable[i]),
    );

    const items: TravelTimeItem[] = destinations.map((destination, i) => {
      const leg = routable[i] ? legs.get(pairKey(origin, destination)) : undefined;
      const estimate = leg ? fromOsrmLeg(leg, straight[i]) : estimateTravel(origin, destination);
      return { id: destination.id, ...estimate };
    });

    const osrmCount = items.filter((item) => item.source === 'OSRM').length;
    const estimateCount = items.length - osrmCount;
    return {
      source: osrmCount > 0 && estimateCount === 0 ? 'OSRM' : osrmCount > 0 ? 'MIXED' : 'ESTIMATE',
      counts: { osrm: osrmCount, estimate: estimateCount },
      items,
    };
  }

  async health(): Promise<TravelHealth> {
    if (!this.osrm || !this.osrmUrl) return { osrm: 'down', url: null, breaker: this.breaker.state };
    const up = await this.osrm.ping();
    return { osrm: up ? 'up' : 'down', url: publicOrigin(this.osrmUrl), breaker: this.breaker.state };
  }

  /**
   * Chặng OSRM cho từng điểm đến, theo khoá cặp điểm. Điểm không có trong kết quả (OSRM lỗi, đang
   * ngắt mạch, không có đường) sẽ dùng công thức ước tính.
   */
  private async lookupLegs(origin: LatLng, destinations: readonly LatLng[]): Promise<Map<string, OsrmLeg | null>> {
    const legs = new Map<string, OsrmLeg | null>();
    const misses = new Map<string, LatLng>();
    for (const destination of destinations) {
      const key = pairKey(origin, destination);
      if (legs.has(key) || misses.has(key)) continue;
      const cached = this.cache.get(key);
      if (cached !== undefined) legs.set(key, cached);
      else misses.set(key, destination);
    }
    if (!this.osrm || misses.size === 0) return legs;

    const osrm = this.osrm;
    const batches = chunk([...misses.entries()], OSRM_TABLE_CHUNK);
    await Promise.all(
      batches.map(async (batch) => {
        if (!this.breaker.tryAcquire()) return;
        try {
          const results = await osrm.table(origin, batch.map(([, point]) => point));
          this.breaker.recordSuccess();
          batch.forEach(([key], i) => {
            const leg = results[i] ?? null;
            this.cache.set(key, leg);
            legs.set(key, leg);
          });
        } catch (error) {
          this.handleOsrmError(error);
        }
      }),
    );
    return legs;
  }

  private handleOsrmError(error: unknown): void {
    if (error instanceof OsrmQueryError) {
      // OSRM vẫn trả lời, chỉ từ chối truy vấn này: không tính là dịch vụ hỏng
      this.breaker.recordSuccess();
      this.logger.debug(`OSRM từ chối truy vấn (${error.code}), dùng công thức ước tính`);
      return;
    }
    if (error instanceof RangeError) {
      // Lỗi phía bên gọi (toạ độ ngoài Việt Nam, quá nhiều điểm): chưa gửi đi, không tính là OSRM hỏng.
      // Trả lại lượt thử nếu lượt này đang giữ nó.
      this.breaker.release();
      this.logger.warn(`Bỏ qua OSRM cho truy vấn không hợp lệ (${error.message}), dùng công thức ước tính`);
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    const opened = this.breaker.recordFailure();
    if (opened) {
      this.logger.warn(`OSRM lỗi ${BREAKER_FAILURES} lần liên tiếp (${message}). Tạm dùng công thức ước tính trong ${BREAKER_COOLDOWN_MS / 1000} giây`);
    } else {
      this.logger.warn(`Không gọi được OSRM (${message}), dùng công thức ước tính`);
    }
  }
}

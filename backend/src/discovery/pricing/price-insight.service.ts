import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ListingStatus, RoomType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ListingSnapshotService } from '../snapshot/listing-snapshot.service';
import { computePriceInsight, PriceInsight } from './price-insight';
import { estimateMarketValue, MarketSample, MarketValue, toPriceInsight } from './market-value';

/**
 * Mẫu thị trường thay đổi chậm (giá thuê không biến động theo phút), nên giữ trong bộ nhớ lâu hơn
 * ảnh chụp tin đăng; hết hạn thì vẫn dùng bản cũ trong lúc tải lại ở nền.
 */
const MARKET_TTL_MS = 10 * 60_000;

/** Tin đã từng được duyệt hiển thị: đang hiển thị, hoặc đã hết hạn (giá thuê vẫn là giá thật của thị trường). */
const MARKET_STATUSES = [ListingStatus.PUBLISHED, ListingStatus.EXPIRED];

@Injectable()
export class PriceInsightService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PriceInsightService.name);
  private market?: { samples: MarketSample[]; loadedAt: number };
  private loading?: Promise<MarketSample[]>;

  constructor(
    private readonly snapshots: ListingSnapshotService,
    private readonly prisma: PrismaService,
  ) {}

  onApplicationBootstrap(): void {
    // Nạp sẵn để thẻ phòng của trợ lý AI có nhận định giá ngay từ câu hỏi đầu tiên
    void this.marketSample().catch((error) => this.logger.warn(`Không tải được mẫu thị trường: ${String(error)}`));
  }

  /** Nhận định giá của một tin đang hiển thị so với mặt bằng giá/m² của các phòng tương tự. */
  async forListing(listingId: string): Promise<PriceInsight | null> {
    const { candidates } = await this.snapshots.getSnapshot();
    const listing = candidates.find((candidate) => candidate.id === listingId);
    if (!listing) return null;
    const value = estimateMarketValue(await this.marketSample(), {
      price: listing.rentalPrice,
      area: listing.area,
      province: listing.province,
      district: listing.district,
      roomType: listing.roomType,
      excludeId: listing.id,
    });
    return value ? toPriceInsight(value) : null;
  }

  /**
   * Nhận định cho một mức giá chủ trọ đang định đăng (tin chưa tồn tại). Khi có diện tích thì so theo
   * giá/m²; thiếu diện tích thì quay về so tổng giá thuê như trước.
   */
  async forDraft(draft: { price: number; area?: number; province: string; district: string; roomType?: RoomType }): Promise<PriceInsight | null> {
    if (draft.area && draft.area > 0) {
      const value = estimateMarketValue(await this.marketSample(), { ...draft, area: draft.area });
      return value ? toPriceInsight(value) : null;
    }
    const { candidates } = await this.snapshots.getSnapshot();
    return computePriceInsight(candidates, draft);
  }

  /**
   * Định giá đồng bộ từ mẫu đang có trong bộ nhớ, dùng khi dựng thẻ phòng của trợ lý AI. Trả về null
   * (không hiện nhận định) nếu mẫu chưa tải xong; mẫu cũ thì vẫn dùng và được làm mới ở nền.
   */
  marketValueOf(listing: MarketSample): MarketValue | null {
    const market = this.market;
    if (!market || Date.now() - market.loadedAt >= MARKET_TTL_MS) {
      void this.marketSample().catch((error) => this.logger.warn(`Không tải được mẫu thị trường: ${String(error)}`));
    }
    if (!market) return null;
    return estimateMarketValue(market.samples, {
      price: listing.rentalPrice,
      area: listing.area,
      province: listing.province,
      district: listing.district,
      roomType: listing.roomType,
      excludeId: listing.id,
    });
  }

  async marketSample(now: number = Date.now()): Promise<MarketSample[]> {
    if (this.market && now - this.market.loadedAt < MARKET_TTL_MS) return this.market.samples;
    // Bản cũ vẫn dùng được trong lúc tải lại; chỉ lần đầu mới phải chờ
    this.loading ??= this.load(now).finally(() => {
      this.loading = undefined;
    });
    return this.market?.samples ?? this.loading;
  }

  private async load(now: number): Promise<MarketSample[]> {
    const rows = await this.prisma.listing.findMany({
      where: { status: { in: MARKET_STATUSES } },
      select: {
        id: true,
        rentalPrice: true,
        room: { select: { area: true, roomType: true, property: { select: { province: true, district: true } } } },
      },
    });
    const samples = rows.map((row) => ({
      id: row.id,
      rentalPrice: Number(row.rentalPrice),
      area: row.room.area,
      roomType: row.room.roomType,
      province: row.room.property.province,
      district: row.room.property.district,
    }));
    this.market = { samples, loadedAt: now };
    return samples;
  }
}

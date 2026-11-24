import { Injectable } from '@nestjs/common';
import { RoomType } from '@prisma/client';
import { ListingSnapshotService } from '../snapshot/listing-snapshot.service';
import { computePriceInsight, PriceInsight } from './price-insight';

@Injectable()
export class PriceInsightService {
  constructor(private readonly snapshots: ListingSnapshotService) {}

  /** Nhận định giá của một tin đang hiển thị so với các phòng tương tự. */
  async forListing(listingId: string): Promise<PriceInsight | null> {
    const { candidates } = await this.snapshots.getSnapshot();
    const listing = candidates.find((candidate) => candidate.id === listingId);
    if (!listing) return null;
    return computePriceInsight(candidates, {
      price: listing.rentalPrice,
      province: listing.province,
      district: listing.district,
      roomType: listing.roomType,
      excludeId: listing.id,
    });
  }

  /** Nhận định cho một mức giá chủ trọ đang định đăng (tin chưa tồn tại). */
  async forDraft(draft: { price: number; province: string; district: string; roomType?: RoomType }): Promise<PriceInsight | null> {
    const { candidates } = await this.snapshots.getSnapshot();
    return computePriceInsight(candidates, draft);
  }
}

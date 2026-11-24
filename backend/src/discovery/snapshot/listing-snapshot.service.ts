import { Injectable } from '@nestjs/common';
import { ListingStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { Gazetteer, PlaceRow } from '../../ai/copilot/gazetteer';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';

export interface ListingSnapshot {
  candidates: ListingCandidate[];
  gazetteer: Gazetteer;
  loadedAt: number;
}

/** Tin đăng thay đổi chậm so với nhịp trò chuyện; giữ ảnh chụp ngắn để mỗi câu hỏi không tốn một lượt quét. */
const SNAPSHOT_TTL_MS = 30_000;

/**
 * Ảnh chụp các tin đang hiển thị công khai, cùng từ điển khu vực dựng từ chính các tin đó. Đây là
 * nguồn dữ liệu chung của trợ lý AI và hệ thống gợi ý, nên cả hai không thể đưa ra tin nháp, tin chờ
 * duyệt, tin hết hạn hay tin bị ẩn.
 */
@Injectable()
export class ListingSnapshotService {
  private snapshot?: ListingSnapshot;
  private loading?: Promise<ListingSnapshot>;

  constructor(private readonly prisma: PrismaService) {}

  async getSnapshot(now: number = Date.now()): Promise<ListingSnapshot> {
    if (this.snapshot && now - this.snapshot.loadedAt < SNAPSHOT_TTL_MS) return this.snapshot;
    // Nhiều câu hỏi đến cùng lúc chỉ tạo một lượt truy vấn
    this.loading ??= this.load(now).finally(() => {
      this.loading = undefined;
    });
    return this.loading;
  }

  /** Buộc tải lại ở lần hỏi kế tiếp (dùng trong kiểm thử). */
  invalidate(): void {
    this.snapshot = undefined;
  }

  private async load(now: number): Promise<ListingSnapshot> {
    const rows = await this.prisma.listing.findMany({
      where: {
        status: ListingStatus.PUBLISHED,
        OR: [{ expiredAt: null }, { expiredAt: { gt: new Date(now) } }],
      },
      select: {
        id: true,
        title: true,
        description: true,
        rentalPrice: true,
        vipTier: true,
        priorityLevel: true,
        isVerified: true,
        aiTrustScore: true,
        publishedAt: true,
        posterId: true,
        spotlightExpiresAt: true,
        images: { select: { imageUrl: true }, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        room: {
          select: {
            area: true,
            maxOccupants: true,
            roomType: true,
            rentalType: true,
            amenities: { select: { name: true } },
            property: {
              select: { province: true, district: true, ward: true, address: true, latitude: true, longitude: true },
            },
          },
        },
      },
    });

    const places = new Map<string, PlaceRow>();
    const candidates: ListingCandidate[] = rows.map((row) => {
      const property = row.room.property;
      const placeId = `${property.province}|${property.district}`;
      const place = places.get(placeId) ?? { province: property.province, district: property.district, count: 0 };
      place.count += 1;
      places.set(placeId, place);
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        rentalPrice: Number(row.rentalPrice),
        area: row.room.area,
        maxOccupants: row.room.maxOccupants,
        roomType: row.room.roomType,
        rentalType: row.room.rentalType,
        amenityNames: row.room.amenities.map((amenity) => amenity.name),
        province: property.province,
        district: property.district,
        address: [property.address, property.ward, property.district, property.province].filter(Boolean).join(', '),
        latitude: property.latitude,
        longitude: property.longitude,
        vipTier: row.vipTier,
        priorityLevel: row.priorityLevel,
        isVerified: row.isVerified,
        aiTrustScore: row.aiTrustScore,
        publishedAt: row.publishedAt,
        imageUrl: row.images[0]?.imageUrl ?? null,
        posterId: row.posterId,
        spotlightExpiresAt: row.spotlightExpiresAt,
      };
    });

    this.snapshot = { candidates, gazetteer: new Gazetteer([...places.values()]), loadedAt: now };
    return this.snapshot;
  }
}

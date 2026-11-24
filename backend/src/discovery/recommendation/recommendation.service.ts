import { Injectable } from '@nestjs/common';
import { InteractionType } from '@prisma/client';
import { placeKey } from '../../ai/copilot/gazetteer';
import { ListingCandidate } from '../../ai/copilot/listing-matcher';
import { PrismaService } from '../../prisma/prisma.service';
import { ListingSnapshotService } from '../snapshot/listing-snapshot.service';
import { Actor, actorWhere, hasIdentity } from '../tracking/actor';
import { HomeCategory, rankHomeFeed } from './home-feed';
import {
  ALGORITHM_VERSION,
  buildProfile,
  ListingSignal,
  PreferenceProfile,
  profileFromListing,
  ScoredListing,
  SearchSignal,
  selectRecommendations,
  SignalKind,
} from './recommendation-engine';

/** Chỉ xét hành vi trong khoảng này: cũ hơn thì sức nặng đã gần bằng 0. */
const SIGNAL_WINDOW_DAYS = 90;
const MAX_INTERACTIONS = 300;
const MAX_SEARCHES = 40;
const DAY_MS = 24 * 60 * 60 * 1000;

const INTERACTION_KIND: Partial<Record<InteractionType, Exclude<SignalKind, 'SEARCH'>>> = {
  VIEW: 'VIEW',
  LONG_VIEW: 'LONG_VIEW',
  MAP_VIEW: 'MAP_VIEW',
  SHARE: 'SHARE',
  CONTACT: 'CONTACT',
  SAVE: 'SAVE',
  RECOMMENDATION_CLICK: 'RECOMMENDATION_CLICK',
};

export type RecommendationBasis = 'BEHAVIOR' | 'LOCATION' | 'POPULAR';

export interface RecommendationResult {
  items: Array<{ listingId: string; score: number; reason: string; reasonCode: string }>;
  /** BEHAVIOR: theo hành vi của chính người này. LOCATION: theo vị trí hiện tại. POPULAR: tin nổi bật chung. */
  basis: RecommendationBasis;
  algorithmVersion: string;
}

export interface HomeFeedResult {
  listingIds: string[];
  total: number;
  page: number;
  limit: number;
  basis: RecommendationBasis;
  areaLabel?: string;
  inAreaCount: number;
  nearYouCount: number;
}

export interface RecommendationRequest {
  limit: number;
  latitude?: number;
  longitude?: number;
}

interface LoadedSignals {
  signals: ListingSignal[];
  searches: SearchSignal[];
  /** Tin không gợi ý lại: đã lưu, đã liên hệ hoặc đã đặt lịch. */
  handled: Set<string>;
  ignoredImpressions: Map<string, number>;
}

/**
 * Gợi ý phòng cho từng người dùng, kể cả khách chưa đăng nhập (nhận diện bằng mã thiết bị ẩn danh).
 * Mọi tín hiệu đều là hành vi tự nhiên của người dùng; không có bước khai báo sở thích nào.
 */
@Injectable()
export class RecommendationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: ListingSnapshotService,
  ) {}

  async recommendForActor(actor: Actor, request: RecommendationRequest, now: Date = new Date()): Promise<RecommendationResult> {
    const snapshot = await this.snapshots.getSnapshot(now.getTime());
    const byId = new Map(snapshot.candidates.map((candidate) => [candidate.id, candidate]));
    const loaded = hasIdentity(actor) ? await this.loadSignals(actor, now) : this.emptySignals();
    const profile = buildProfile(loaded.signals, loaded.searches, byId, now);

    const picked = selectRecommendations(
      snapshot.candidates,
      {
        profile,
        now,
        latitude: request.latitude,
        longitude: request.longitude,
        ignoredImpressions: loaded.ignoredImpressions,
        provinceDensity: this.provinceDensity(snapshot.candidates),
      },
      { limit: request.limit, exclude: loaded.handled, excludePosterId: actor.userId },
    );
    return this.toResult(picked, this.basisOf(profile, request));
  }

  /**
   * Danh sách khám phá ở trang chủ: mọi tin, xếp theo khu vực người dùng quan tâm rồi tới hạng tin.
   * Dùng chung hồ sơ sở thích với mục gợi ý nhưng không loại tin đã lưu hay đã liên hệ.
   */
  async homeFeed(
    actor: Actor,
    request: { page: number; limit: number; category?: HomeCategory; latitude?: number; longitude?: number; exclude?: string[] },
    now: Date = new Date(),
  ): Promise<HomeFeedResult> {
    const snapshot = await this.snapshots.getSnapshot(now.getTime());
    const byId = new Map(snapshot.candidates.map((candidate) => [candidate.id, candidate]));
    const loaded = hasIdentity(actor) ? await this.loadSignals(actor, now) : this.emptySignals();
    const profile = buildProfile(loaded.signals, loaded.searches, byId, now);
    const feed = rankHomeFeed(
      snapshot.candidates,
      { profile, now, latitude: request.latitude, longitude: request.longitude },
      { category: request.category, exclude: new Set(request.exclude ?? []) },
    );
    const start = (request.page - 1) * request.limit;
    return {
      listingIds: feed.ordered.slice(start, start + request.limit).map((candidate) => candidate.id),
      total: feed.ordered.length,
      page: request.page,
      limit: request.limit,
      basis: feed.basis,
      areaLabel: feed.areaLabel,
      inAreaCount: feed.inAreaCount,
      nearYouCount: feed.nearYouCount,
    };
  }

  /** Tin tương tự một tin đang xem: cùng khu vực, tầm giá, loại phòng và tiện ích. */
  async similarTo(listingId: string, limit: number, viewerId?: string, now: Date = new Date()): Promise<RecommendationResult> {
    const snapshot = await this.snapshots.getSnapshot(now.getTime());
    const source = snapshot.candidates.find((candidate) => candidate.id === listingId);
    if (!source) return { items: [], basis: 'POPULAR', algorithmVersion: ALGORITHM_VERSION };
    // Phòng tương tự trước hết phải cùng tỉnh thành; chỉ mở rộng khi tỉnh đó không đủ tin
    const sameProvince = snapshot.candidates.filter(
      (candidate) => placeKey(candidate.province) === placeKey(source.province),
    );
    const pool = sameProvince.length > limit ? sameProvince : snapshot.candidates;
    const picked = selectRecommendations(
      pool,
      { profile: profileFromListing(source, now), now },
      { limit, exclude: new Set([listingId]), excludePosterId: viewerId, maxPerPoster: 2 },
    );
    return this.toResult(picked, 'BEHAVIOR');
  }

  /** Hồ sơ sở thích hiện tại của một người (dùng cho đánh giá ngoại tuyến và kiểm thử). */
  async profileOf(actor: Actor, now: Date = new Date()): Promise<PreferenceProfile> {
    const snapshot = await this.snapshots.getSnapshot(now.getTime());
    const loaded = await this.loadSignals(actor, now);
    return buildProfile(loaded.signals, loaded.searches, new Map(snapshot.candidates.map((c) => [c.id, c])), now);
  }

  private provinceDensity(candidates: ListingCandidate[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const candidate of candidates) {
      const key = placeKey(candidate.province);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const max = Math.max(1, ...counts.values());
    for (const [key, count] of counts) counts.set(key, count / max);
    return counts;
  }

  private basisOf(profile: PreferenceProfile, request: RecommendationRequest): RecommendationBasis {
    if (profile.evidence > 0) return 'BEHAVIOR';
    return request.latitude !== undefined && request.longitude !== undefined ? 'LOCATION' : 'POPULAR';
  }

  private toResult(picked: ScoredListing[], basis: RecommendationBasis): RecommendationResult {
    return {
      items: picked.map((item) => ({
        listingId: item.listing.id,
        score: Math.round(item.score * 1000) / 1000,
        reason: item.reason.text,
        reasonCode: item.reason.code,
      })),
      basis,
      algorithmVersion: ALGORITHM_VERSION,
    };
  }

  private emptySignals(): LoadedSignals {
    return { signals: [], searches: [], handled: new Set(), ignoredImpressions: new Map() };
  }

  private async loadSignals(actor: Actor, now: Date): Promise<LoadedSignals> {
    const since = new Date(now.getTime() - SIGNAL_WINDOW_DAYS * DAY_MS);
    const userId = actor.userId;

    const [interactions, searches, favorites, leads] = await Promise.all([
      this.prisma.listingInteraction.findMany({
        where: { ...actorWhere(actor), createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: MAX_INTERACTIONS,
        select: { type: true, listingId: true, createdAt: true },
      }),
      this.prisma.searchQuery.findMany({
        where: { ...actorWhere(actor), createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: MAX_SEARCHES,
        select: { createdAt: true, criteria: { include: { amenities: { select: { name: true } } } } },
      }),
      // Tin đã lưu, đã liên hệ, đã đặt lịch chỉ có ở tài khoản đã đăng nhập
      userId
        ? this.prisma.favorite.findMany({ where: { userId }, select: { listingId: true, createdAt: true } })
        : Promise.resolve([]),
      userId
        ? this.prisma.lead.findMany({
            where: { userId },
            select: { listingId: true, lastInteractionAt: true, appointments: { select: { createdAt: true }, take: 1 } },
          })
        : Promise.resolve([]),
    ]);

    const signals: ListingSignal[] = [];
    const handled = new Set<string>();
    const impressions = new Map<string, number>();
    const clicked = new Set<string>();

    for (const row of interactions) {
      if (row.type === InteractionType.RECOMMENDATION_IMPRESSION) {
        impressions.set(row.listingId, (impressions.get(row.listingId) ?? 0) + 1);
        continue;
      }
      if (row.type === InteractionType.RECOMMENDATION_CLICK || row.type === InteractionType.VIEW) clicked.add(row.listingId);
      const kind = INTERACTION_KIND[row.type];
      if (kind) signals.push({ kind, listingId: row.listingId, at: row.createdAt });
    }
    for (const favorite of favorites) {
      signals.push({ kind: 'SAVE', listingId: favorite.listingId, at: favorite.createdAt });
      handled.add(favorite.listingId);
    }
    for (const lead of leads) {
      const hasAppointment = lead.appointments.length > 0;
      signals.push({ kind: hasAppointment ? 'APPOINTMENT' : 'CONTACT', listingId: lead.listingId, at: lead.lastInteractionAt });
      handled.add(lead.listingId);
    }
    for (const listingId of clicked) impressions.delete(listingId);

    return {
      signals,
      handled,
      ignoredImpressions: impressions,
      searches: searches
        .filter((search) => search.criteria)
        .map((search) => {
          const c = search.criteria!;
          return {
            at: search.createdAt,
            minPrice: c.minPrice === null ? undefined : Number(c.minPrice),
            maxPrice: c.maxPrice === null ? undefined : Number(c.maxPrice),
            province: c.province ?? undefined,
            district: c.district ?? undefined,
            latitude: c.latitude ?? undefined,
            longitude: c.longitude ?? undefined,
            roomType: c.roomType ?? undefined,
            amenityNames: c.amenities.map((a) => a.name),
          };
        }),
    };
  }
}

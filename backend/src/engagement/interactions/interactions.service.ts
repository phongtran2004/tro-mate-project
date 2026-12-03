import { Injectable } from '@nestjs/common';
import { InteractionType, ListingQuestionStatus, Prisma, ViewingAppointmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInteractionDto } from '../dto/engagement.dto';
import { ActivityRange, VN_OFFSET_MS, activityRangeStart } from './activity-range';

export { startOfVietnamDay } from './activity-range';

/** Số dòng xem trước trên trang tổng quan (phần còn lại xem ở trang danh sách đầy đủ). */
export const RENTER_PREVIEW_LIMIT = 8;

const VIEW_TYPES = [InteractionType.VIEW, InteractionType.LONG_VIEW];
const REPLY_APPOINTMENT_STATUSES = [ViewingAppointmentStatus.CONFIRMED, ViewingAppointmentStatus.REJECTED];

export interface RecentViewItem {
  listingId: string;
  title: string;
  rentalPrice: number;
  area: string;
  imageUrl: string | null;
  /** Lần xem gần nhất trong khoảng thời gian đang chọn. */
  viewedAt: Date;
  /** Số lượt xem phòng này trong khoảng thời gian đang chọn. */
  viewCount: number;
  status: string;
}

export interface ReplyItem {
  id: string;
  kind: 'QUESTION_ANSWERED' | 'APPOINTMENT_CONFIRMED' | 'APPOINTMENT_REJECTED';
  responderName: string;
  summary: string;
  listingId: string;
  listingTitle: string;
  at: Date;
}

export interface PagedResult<T> {
  range: ActivityRange;
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface RenterOverview {
  range: ActivityRange;
  /** Số phòng khác nhau đã xem trong khoảng: bằng đúng tổng số dòng của GET /interactions/me/viewed cùng khoảng. */
  viewedCount: number;
  /** Số phản hồi từ chủ trọ trong khoảng: bằng đúng tổng số dòng của GET /interactions/me/replies cùng khoảng. */
  repliesCount: number;
  /** Lịch xem phòng sắp tới (chờ xác nhận hoặc đã xác nhận), tính từ bây giờ, không phụ thuộc khoảng thời gian. */
  upcomingAppointments: number;
  recentViews: RecentViewItem[];
  replies: ReplyItem[];
}

function shorten(text: string, max = 90): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function formatSlot(date: Date): string {
  const local = new Date(date.getTime() + VN_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())} ngày ${pad(local.getUTCDate())}/${pad(local.getUTCMonth() + 1)}`;
}

const listingSelect = {
  id: true,
  title: true,
  rentalPrice: true,
  status: true,
  poster: { select: { fullName: true } },
  room: { select: { propertyId: true, property: { select: { district: true, province: true } } } },
  images: { orderBy: [{ isCover: 'desc' as const }, { sortOrder: 'asc' as const }], take: 1, select: { imageUrl: true } },
} satisfies Prisma.ListingSelect;

@Injectable()
export class InteractionsService {
  constructor(private readonly prisma: PrismaService) {}
  create(userId: string, dto: CreateInteractionDto) {
    return this.prisma.listingInteraction.create({ data: { ...dto, userId } });
  }

  /**
   * Tổng quan cho người đi thuê theo khoảng thời gian: dùng chung đúng các hàm truy vấn của hai trang danh sách
   * nên con số trên thẻ luôn bằng số dòng người dùng thấy khi bấm vào.
   */
  async renterOverview(userId: string, range: ActivityRange = '7d', now: Date = new Date()): Promise<RenterOverview> {
    const [views, replies, upcomingAppointments] = await Promise.all([
      this.viewedListings(userId, range, 1, RENTER_PREVIEW_LIMIT, now),
      this.replies(userId, range, 1, RENTER_PREVIEW_LIMIT, now),
      this.prisma.viewingAppointment.count({
        where: {
          lead: { userId },
          status: { in: [ViewingAppointmentStatus.PENDING, ViewingAppointmentStatus.CONFIRMED] },
          scheduledAt: { gte: now },
        },
      }),
    ]);
    return {
      range,
      viewedCount: views.total,
      repliesCount: replies.total,
      upcomingAppointments,
      recentViews: views.items,
      replies: replies.items,
    };
  }

  /** Các phòng khác nhau người dùng đã xem trong khoảng, mới xem gần nhất lên đầu. */
  async viewedListings(
    userId: string,
    range: ActivityRange = '7d',
    page = 1,
    limit = 20,
    now: Date = new Date(),
  ): Promise<PagedResult<RecentViewItem>> {
    const start = activityRangeStart(range, now);
    const groups = await this.prisma.listingInteraction.groupBy({
      by: ['listingId'],
      where: { userId, type: { in: VIEW_TYPES }, ...(start ? { createdAt: { gte: start } } : {}) },
      _max: { createdAt: true },
      _count: { _all: true },
    });
    const sorted = groups
      .map((group) => ({
        listingId: group.listingId,
        viewedAt: group._max.createdAt ?? new Date(0),
        viewCount: group._count._all,
      }))
      .sort((a, b) => b.viewedAt.getTime() - a.viewedAt.getTime() || a.listingId.localeCompare(b.listingId));
    const pageRows = sorted.slice((page - 1) * limit, page * limit);

    const listings = pageRows.length
      ? await this.prisma.listing.findMany({
          where: { id: { in: pageRows.map((row) => row.listingId) } },
          select: listingSelect,
        })
      : [];
    const byId = new Map(listings.map((listing) => [listing.id, listing]));
    const items: RecentViewItem[] = [];
    for (const row of pageRows) {
      const listing = byId.get(row.listingId);
      if (!listing) continue;
      const property = listing.room?.property;
      items.push({
        listingId: listing.id,
        title: listing.title,
        rentalPrice: Number(listing.rentalPrice),
        area: [property?.district, property?.province].filter(Boolean).join(', '),
        imageUrl: listing.images[0]?.imageUrl ?? null,
        viewedAt: row.viewedAt,
        viewCount: row.viewCount,
        status: listing.status,
      });
    }
    return { range, items, total: sorted.length, page, limit, hasMore: page * limit < sorted.length };
  }

  /**
   * Phản hồi từ chủ trọ trong khoảng: câu hỏi đã được trả lời và lịch hẹn được xác nhận / từ chối.
   * Hai nguồn được gộp và sắp theo thời gian; mỗi nguồn chỉ cần lấy tới hết trang đang xem.
   */
  async replies(
    userId: string,
    range: ActivityRange = '7d',
    page = 1,
    limit = 20,
    now: Date = new Date(),
  ): Promise<PagedResult<ReplyItem>> {
    const start = activityRangeStart(range, now);
    const questionWhere: Prisma.ListingQuestionWhereInput = {
      askerId: userId,
      status: ListingQuestionStatus.ANSWERED,
      answeredAt: start ? { gte: start } : { not: null },
    };
    const appointmentWhere: Prisma.ViewingAppointmentWhereInput = {
      lead: { userId },
      status: { in: REPLY_APPOINTMENT_STATUSES },
      ...(start ? { updatedAt: { gte: start } } : {}),
    };
    const upTo = page * limit;

    const [questionTotal, appointmentTotal, answered, appointments] = await Promise.all([
      this.prisma.listingQuestion.count({ where: questionWhere }),
      this.prisma.viewingAppointment.count({ where: appointmentWhere }),
      this.prisma.listingQuestion.findMany({
        where: questionWhere,
        orderBy: [{ answeredAt: 'desc' }, { id: 'asc' }],
        take: upTo,
        select: {
          id: true,
          topic: true,
          question: true,
          answer: true,
          answeredAt: true,
          listing: { select: listingSelect },
        },
      }),
      this.prisma.viewingAppointment.findMany({
        where: appointmentWhere,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        take: upTo,
        select: { id: true, status: true, scheduledAt: true, updatedAt: true, lead: { select: { listing: { select: listingSelect } } } },
      }),
    ]);

    type Merged =
      | { source: 'question'; at: Date; item: (typeof answered)[number] }
      | { source: 'appointment'; at: Date; item: (typeof appointments)[number] };
    const merged: Merged[] = [
      ...answered.map((item) => ({ source: 'question' as const, at: item.answeredAt ?? now, item })),
      ...appointments.map((item) => ({ source: 'appointment' as const, at: item.updatedAt, item })),
    ];
    merged.sort((a, b) => b.at.getTime() - a.at.getTime());
    const pageRows = merged.slice((page - 1) * limit, upTo);

    // Câu hỏi theo chủ đề được trả lời bằng câu trả lời mẫu của tin (hoặc của cả dãy trọ), không lưu trên câu hỏi
    const pageQuestions = pageRows.flatMap((row) => (row.source === 'question' ? [row.item] : []));
    const faqs = pageQuestions.some((item) => !item.answer)
      ? await this.prisma.listingFaq.findMany({
          where: {
            OR: [
              { listingId: { in: pageQuestions.map((item) => item.listing.id) } },
              { propertyId: { in: pageQuestions.map((item) => item.listing.room.propertyId) } },
            ],
          },
          select: { listingId: true, propertyId: true, topic: true, answer: true },
        })
      : [];
    const answerOf = (item: (typeof answered)[number]) =>
      item.answer ??
      faqs.find((faq) => faq.listingId === item.listing.id && faq.topic === item.topic)?.answer ??
      faqs.find((faq) => faq.propertyId === item.listing.room.propertyId && faq.topic === item.topic)?.answer ??
      '';

    const items: ReplyItem[] = pageRows.map((row) => {
      if (row.source === 'question') {
        const item = row.item;
        const answer = answerOf(item);
        return {
          id: `q-${item.id}`,
          kind: 'QUESTION_ANSWERED' as const,
          responderName: item.listing.poster.fullName,
          summary: answer
            ? `Hỏi "${shorten(item.question, 50)}" → ${shorten(answer)}`
            : `Đã trả lời câu hỏi "${shorten(item.question, 60)}"`,
          listingId: item.listing.id,
          listingTitle: item.listing.title,
          at: row.at,
        };
      }
      const item = row.item;
      const confirmed = item.status === ViewingAppointmentStatus.CONFIRMED;
      return {
        id: `a-${item.id}`,
        kind: confirmed ? ('APPOINTMENT_CONFIRMED' as const) : ('APPOINTMENT_REJECTED' as const),
        responderName: item.lead.listing.poster.fullName,
        summary: `${confirmed ? 'Đã xác nhận' : 'Đã từ chối'} lịch xem phòng lúc ${formatSlot(item.scheduledAt)}`,
        listingId: item.lead.listing.id,
        listingTitle: item.lead.listing.title,
        at: row.at,
      };
    });

    const total = questionTotal + appointmentTotal;
    return { range, items, total, page, limit, hasMore: upTo < total };
  }
}

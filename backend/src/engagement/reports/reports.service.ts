import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ReportStatus, UserRole } from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../../common/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateReportDto,
  ReportQueryDto,
  ResolveReportDto,
} from '../dto/engagement.dto';

import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { compareTriaged, Triage, triageReport } from './report-triage';

/** Giới hạn số khiếu nại chờ xử lý được nạp để xếp ưu tiên trong một lần. */
const MAX_TRIAGE_QUEUE = 500;

const REPORT_INCLUDE = {
  listing: {
    select: {
      id: true,
      title: true,
      status: true,
      aiTrustScore: true,
      aiFlags: true,
      isVerified: true,
      contactName: true,
      contactPhone: true,
      poster: {
        select: {
          id: true,
          fullName: true,
          phoneNumber: { select: { number: true } },
        },
      },
    },
  },
  reporter: {
    select: {
      id: true,
      fullName: true,
      phoneNumber: { select: { number: true } },
    },
  },
} satisfies Prisma.ReportInclude;

type ReportRow = Prisma.ReportGetPayload<{ include: typeof REPORT_INCLUDE }>;

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  async create(userId: string, dto: CreateReportDto) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: dto.listingId },
      select: { id: true, posterId: true },
    });

    if (!listing) {
      throw new NotFoundException('Tin đăng không tồn tại hoặc đã bị xóa');
    }

    if (listing.posterId === userId) {
      throw new BadRequestException('Bạn không thể tự báo cáo tin đăng của chính mình');
    }

    const existingPending = await this.prisma.report.findFirst({
      where: {
        reporterId: userId,
        listingId: dto.listingId,
        status: ReportStatus.PENDING,
      },
    });

    if (existingPending) {
      throw new BadRequestException(
        'Bạn đã gửi một báo cáo cho tin đăng này và đang chờ ban quản trị xử lý',
      );
    }

    const report = await this.prisma.report
      .create({
        data: {
          ...dto,
          description: dto.description?.trim() || '',
          reporterId: userId,
        },
        include: {
          listing: {
            select: {
              id: true,
              title: true,
            },
          },
          reporter: {
            select: {
              id: true,
              fullName: true,
              phoneNumber: { select: { number: true } },
            },
          },
        },
      })
      .catch((e) => rethrowPrismaError(e, 'Report'));

    // Phát sự kiện realtime thông báo khiếu nại mới tới Ban Quản Trị (Admin)
    try {
      this.realtimeGateway?.notifyNewReport({
        id: report.id,
        reason: report.reason,
        description: report.description,
        listingId: report.listingId,
        listingTitle: report.listing?.title || 'Phòng trọ',
        reporterName: report.reporter?.fullName || 'Khách thuê',
        reporterPhone: report.reporter?.phoneNumber?.number || '',
        createdAt: report.createdAt,
      });
    } catch {
      // ignore
    }

    return report;
  }
  /**
   * Danh sách khiếu nại. Người dùng thường chỉ thấy khiếu nại của mình. Với quản trị viên, khiếu nại
   * chờ xử lý được gắn mức ưu tiên kèm căn cứ (xem report-triage.ts); riêng hàng chờ (status = PENDING)
   * được xếp theo mức ưu tiên thay vì theo thời gian gửi.
   */
  async findAll(userId: string, role: UserRole, query: ReportQueryDto) {
    const isAdmin = role === UserRole.ADMIN;
    const where: Prisma.ReportWhereInput = isAdmin
      ? {
          ...(query.status ? { status: query.status } : {}),
          ...(query.reason ? { reason: query.reason } : {}),
        }
      : { reporterId: userId };

    if (isAdmin && query.status === ReportStatus.PENDING) {
      const pending = await this.prisma.report.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        take: MAX_TRIAGE_QUEUE,
        include: REPORT_INCLUDE,
      });
      const triaged = (await this.attachTriage(pending ?? [])).sort(compareTriaged);
      const start = (query.page - 1) * query.limit;
      return paginate(triaged.slice(start, start + query.limit), triaged.length, query.page, query.limit);
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.report.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: REPORT_INCLUDE,
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginate(isAdmin ? await this.attachTriage(items) : items, total, query.page, query.limit);
  }

  /**
   * Tính mức ưu tiên cho các khiếu nại chờ xử lý trong danh sách. Ngữ cảnh (số người cùng phản ánh,
   * lịch sử người đăng, lịch sử người phản ánh) được lấy bằng ba truy vấn gộp cho cả danh sách.
   */
  private async attachTriage<T extends ReportRow>(items: T[]): Promise<Array<T & { triage?: Triage }>> {
    const pending = items.filter((item) => item.status === ReportStatus.PENDING);
    if (pending.length === 0) return items;

    const listingIds = [...new Set(pending.map((item) => item.listingId))];
    const posterIds = [...new Set(pending.map((item) => item.listing?.poster?.id).filter((id): id is string => Boolean(id)))];
    const reporterIds = [...new Set(pending.map((item) => item.reporterId))];

    const [sameListing, posterHistory, reporterHistory] = await Promise.all([
      this.prisma.report.findMany({
        where: { status: ReportStatus.PENDING, listingId: { in: listingIds } },
        select: { listingId: true, reporterId: true },
      }),
      posterIds.length
        ? this.prisma.report.findMany({
            where: { status: ReportStatus.RESOLVED, listing: { posterId: { in: posterIds } } },
            select: { listing: { select: { posterId: true } } },
          })
        : Promise.resolve([]),
      this.prisma.report.findMany({
        where: { reporterId: { in: reporterIds }, status: { in: [ReportStatus.RESOLVED, ReportStatus.REJECTED] } },
        select: { reporterId: true, status: true },
      }),
    ]);

    const reportersByListing = new Map<string, Set<string>>();
    for (const row of sameListing) {
      const set = reportersByListing.get(row.listingId) ?? new Set<string>();
      set.add(row.reporterId);
      reportersByListing.set(row.listingId, set);
    }
    const upheldByPoster = new Map<string, number>();
    for (const row of posterHistory) {
      upheldByPoster.set(row.listing.posterId, (upheldByPoster.get(row.listing.posterId) ?? 0) + 1);
    }
    const reporterStats = new Map<string, { rejected: number; upheld: number }>();
    for (const row of reporterHistory) {
      const stats = reporterStats.get(row.reporterId) ?? { rejected: 0, upheld: 0 };
      if (row.status === ReportStatus.REJECTED) stats.rejected += 1;
      else stats.upheld += 1;
      reporterStats.set(row.reporterId, stats);
    }

    return items.map((item) => {
      if (item.status !== ReportStatus.PENDING || !item.listing) return item;
      const reporters = reportersByListing.get(item.listingId) ?? new Set<string>();
      const history = reporterStats.get(item.reporterId) ?? { rejected: 0, upheld: 0 };
      const triage = triageReport({
        reason: item.reason,
        description: item.description,
        listing: item.listing,
        otherPendingReporters: [...reporters].filter((id) => id !== item.reporterId).length,
        posterUpheldReports: item.listing.poster ? (upheldByPoster.get(item.listing.poster.id) ?? 0) : 0,
        reporterRejected: history.rejected,
        reporterUpheld: history.upheld,
      });
      return { ...item, triage };
    });
  }

  resolve(id: string, dto: ResolveReportDto) {
    if (dto.status === ReportStatus.PENDING)
      throw new BadRequestException('Trạng thái xử lý không thể là Đang chờ');

    return (async () => {
      let listingId: string | undefined;
      if (this.prisma.report.findUnique) {
        const existing = await this.prisma.report.findUnique({
          where: { id },
          select: { id: true, listingId: true },
        });
        listingId = existing?.listingId;
      }

      const updated = await this.prisma.report
        .update({
          where: { id },
          data: {
            status: dto.status,
            resolutionNote: dto.resolutionNote?.trim() || null,
            resolvedAt: new Date(),
          },
        })
        .catch((e) => rethrowPrismaError(e, 'Report'));

      // Nếu chấp thuận khiếu nại (RESOLVED), tự động tạm ẩn bài đăng bị tố cáo
      if (dto.status === ReportStatus.RESOLVED && listingId && this.prisma.listing?.update) {
        await this.prisma.listing
          .update({
            where: { id: listingId },
            data: {
              status: 'HIDDEN',
              rejectionReason:
                dto.resolutionNote?.trim() || 'Bị tạm ẩn do khiếu nại vi phạm',
            },
          })
          .catch(() => {});
      }

      return updated;
    })();
  }
}

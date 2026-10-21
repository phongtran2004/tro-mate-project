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

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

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

    return this.prisma.report
      .create({
        data: {
          ...dto,
          description: dto.description?.trim() || '',
          reporterId: userId,
        },
      })
      .catch((e) => rethrowPrismaError(e, 'Report'));
  }
  async findAll(userId: string, role: UserRole, query: ReportQueryDto) {
    const where: Prisma.ReportWhereInput =
      role === UserRole.ADMIN
        ? query.status
          ? { status: query.status }
          : {}
        : { reporterId: userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.report.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          listing: {
            select: {
              id: true,
              title: true,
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
        },
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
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

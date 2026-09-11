import { BadRequestException, Injectable } from '@nestjs/common';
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
  create(userId: string, dto: CreateReportDto) {
    return this.prisma.report
      .create({ data: { ...dto, reporterId: userId } })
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
          listing: { select: { id: true, title: true } },
          reporter: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
  resolve(id: string, dto: ResolveReportDto) {
    if (dto.status === ReportStatus.PENDING)
      throw new BadRequestException('Resolution status cannot be PENDING');
    return this.prisma.report
      .update({ where: { id }, data: { ...dto, resolvedAt: new Date() } })
      .catch((e) => rethrowPrismaError(e, 'Report'));
  }
}

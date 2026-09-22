import { BadRequestException, Injectable } from '@nestjs/common';
import { paginate } from '../common/interfaces/paginated-result.interface';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSearchQueryDto, DiscoveryQueryDto } from './dto/search.dto';

@Injectable()
export class DiscoveryService {
  constructor(private readonly prisma: PrismaService) {}
  async searches(userId: string, query: DiscoveryQueryDto) {
    const where = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.searchQuery.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { criteria: { include: { amenities: true } } },
      }),
      this.prisma.searchQuery.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
  createSearch(userId: string, dto: CreateSearchQueryDto) {
    const { criteria, ...data } = dto;
    if (
      criteria?.minPrice !== undefined &&
      criteria.maxPrice !== undefined &&
      criteria.minPrice > criteria.maxPrice
    )
      throw new BadRequestException('Khoảng giá không hợp lệ: Giá tối thiểu không được lớn hơn giá tối đa');
    if (
      criteria?.minArea !== undefined &&
      criteria.maxArea !== undefined &&
      criteria.minArea > criteria.maxArea
    )
      throw new BadRequestException('Khoảng diện tích không hợp lệ: Diện tích tối thiểu không được lớn hơn diện tích tối đa');
    const { amenityIds, ...criteriaData } = criteria ?? {};
    return this.prisma.searchQuery.create({
      data: {
        ...data,
        userId,
        criteria: criteria
          ? {
              create: {
                ...criteriaData,
                amenities: amenityIds
                  ? { connect: amenityIds.map((id) => ({ id })) }
                  : undefined,
              },
            }
          : undefined,
      },
      include: { criteria: { include: { amenities: true } } },
    });
  }
  async recommendations(userId: string, query: DiscoveryQueryDto) {
    const where = { userId, status: 'ACTIVE' as const };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.recommendation.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { score: 'desc' },
        include: {
          listing: {
            include: {
              images: true,
              room: { include: { property: true, amenities: true } },
            },
          },
        },
      }),
      this.prisma.recommendation.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }
}

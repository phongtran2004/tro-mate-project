import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../../common/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateFavoriteDto, EngagementQueryDto } from '../dto/engagement.dto';

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, query: EngagementQueryDto) {
    const where = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.favorite.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          listing: {
            include: {
              images: true,
              room: {
                include: {
                  property: true,
                  amenities: true,
                },
              },
              // Chỉ trả về thông tin liên hệ công khai của người đăng (không lộ email, ngân hàng, vai trò)
              poster: {
                select: {
                  id: true,
                  fullName: true,
                  avatarUrl: true,
                  phoneNumber: { select: { number: true } },
                },
              },
              _count: {
                select: { favorites: true, leads: true },
              },
            },
          },
        },
      }),
      this.prisma.favorite.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async create(userId: string, dto: CreateFavoriteDto) {
    try {
      return await this.prisma.favorite.create({
        data: { userId, listingId: dto.listingId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('Tin đăng này đã có trong danh sách yêu thích của bạn');
      rethrowPrismaError(error, 'Tin yêu thích');
    }
  }

  async remove(userId: string, listingId: string) {
    const result = await this.prisma.favorite.deleteMany({
      where: { userId, listingId },
    });
    if (!result.count) throw new NotFoundException('Không tìm thấy tin trong danh sách yêu thích');
    return { listingId };
  }
}

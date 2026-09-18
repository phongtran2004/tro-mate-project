import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../../common/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateUserStatusDto, UserQueryDto } from '../dto/account.dto';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(query: UserQueryDto) {
    const where: Prisma.UserWhereInput = {
      role: query.role,
      status: query.status,
      OR: query.search
        ? [
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phoneNumber: { number: { contains: query.search } } },
          ]
        : undefined,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarUrl: true,
          role: true,
          status: true,
          phoneNumber: { select: { number: true } },
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(
      items.map((user) => ({ ...user, phoneVerified: user.phoneNumber !== null })),
      total,
      query.page,
      query.limit,
    );
  }
  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        role: true,
        status: true,
        phoneNumber: { select: { number: true } },
        wallet: true,
        _count: {
          select: { properties: true, listings: true, submittedReports: true },
        },
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new NotFoundException('Không tìm thấy thông tin người dùng');
    return { ...user, phoneVerified: user.phoneNumber !== null };
  }
  async updateStatus(id: string, dto: UpdateUserStatusDto) {
    try {
      return await this.prisma.user.update({ where: { id }, data: dto });
    } catch (error) {
      rethrowPrismaError(error, 'User');
    }
  }
}

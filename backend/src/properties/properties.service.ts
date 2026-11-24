import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { paginate } from '../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../common/prisma-error.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePropertyDto,
  CreateRoomDto,
  PropertyQueryDto,
  UpdatePropertyDto,
  UpdateRoomDto,
} from './dto/property.dto';

@Injectable()
export class PropertiesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PropertyQueryDto) {
    const where: Prisma.PropertyWhereInput = {
      status: 'ACTIVE',
      province: query.province
        ? { equals: query.province, mode: 'insensitive' }
        : undefined,
      district: query.district
        ? { equals: query.district, mode: 'insensitive' }
        : undefined,
      OR: query.search
        ? [
            { name: { contains: query.search, mode: 'insensitive' } },
            { address: { contains: query.search, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { rooms: true } } },
      }),
      this.prisma.property.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findMine(ownerId: string, query: PropertyQueryDto) {
    const where: Prisma.PropertyWhereInput = {
      ownerId,
      ...(query.search && {
        name: { contains: query.search, mode: 'insensitive' },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { rooms: true } },
          rooms: {
            include: {
              amenities: true,
              listings: {
                select: {
                  id: true,
                  title: true,
                  rentalPrice: true,
                  deposit: true,
                  status: true,
                  vipTier: true,
                  priorityLevel: true,
                  isVerified: true,
                },
                // Tin gần nhất phản ánh tình trạng hiện tại của phòng (một phòng có thể từng có tin hết hạn)
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
            orderBy: { roomNumber: 'asc' },
          },
        },
      }),
      this.prisma.property.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findOne(id: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: { rooms: { include: { amenities: true } } },
    });
    if (!property) throw new NotFoundException('Không tìm thấy khu trọ');
    return property;
  }

  async create(ownerId: string, dto: CreatePropertyDto) {
    return this.prisma.property.create({ data: { ...dto, ownerId } });
  }

  async update(
    id: string,
    userId: string,
    role: UserRole,
    dto: UpdatePropertyDto,
  ) {
    await this.assertOwner(id, userId, role);
    try {
      return await this.prisma.property.update({ where: { id }, data: dto });
    } catch (error) {
      rethrowPrismaError(error, 'Property');
    }
  }

  async remove(id: string, userId: string, role: UserRole) {
    await this.assertOwner(id, userId, role);
    try {
      await this.prisma.property.delete({ where: { id } });
      return { id };
    } catch (error) {
      rethrowPrismaError(error, 'Property');
    }
  }

  async createRoom(
    propertyId: string,
    userId: string,
    role: UserRole,
    dto: CreateRoomDto,
  ) {
    await this.assertOwner(propertyId, userId, role);
    const { amenityIds, ...data } = dto;
    try {
      return await this.prisma.room.create({
        data: {
          ...data,
          propertyId,
          amenities: amenityIds
            ? { connect: amenityIds.map((id) => ({ id })) }
            : undefined,
        },
        include: { amenities: true },
      });
    } catch (error) {
      rethrowPrismaError(error, 'Room');
    }
  }

  async updateRoom(
    roomId: string,
    userId: string,
    role: UserRole,
    dto: UpdateRoomDto,
  ) {
    await this.assertRoomOwner(roomId, userId, role);
    const { amenityIds, ...data } = dto;
    try {
      return await this.prisma.room.update({
        where: { id: roomId },
        data: {
          ...data,
          amenities: amenityIds
            ? { set: amenityIds.map((id) => ({ id })) }
            : undefined,
        },
        include: { amenities: true },
      });
    } catch (error) {
      rethrowPrismaError(error, 'Room');
    }
  }

  async removeRoom(roomId: string, userId: string, role: UserRole) {
    await this.assertRoomOwner(roomId, userId, role);
    try {
      await this.prisma.room.delete({ where: { id: roomId } });
      return { id: roomId };
    } catch (error) {
      rethrowPrismaError(error, 'Room');
    }
  }

  private async assertOwner(id: string, userId: string, role: UserRole) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      select: { ownerId: true },
    });
    if (!property) throw new NotFoundException('Không tìm thấy khu trọ');
    if (property.ownerId !== userId && role !== UserRole.ADMIN)
      throw new ForbiddenException('Bạn không có quyền quản lý khu trọ này');
  }

  private async assertRoomOwner(id: string, userId: string, role: UserRole) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      select: { property: { select: { ownerId: true } } },
    });
    if (!room) throw new NotFoundException('Không tìm thấy thông tin phòng');
    if (room.property.ownerId !== userId && role !== UserRole.ADMIN)
      throw new ForbiddenException('Bạn không có quyền quản lý phòng này');
  }
}

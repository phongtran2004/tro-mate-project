import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ListingStatus, Prisma, UserRole } from '@prisma/client';
import { paginate } from '../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../common/prisma-error.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateListingDto,
  ListingQueryDto,
  UpdateListingDto,
} from './dto/listing.dto';

const listingInclude = {
  images: { orderBy: { sortOrder: 'asc' as const } },
  room: { include: { amenities: true, property: true } },
  poster: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      phoneNumber: { select: { number: true } },
    },
  },
  _count: { select: { favorites: true, leads: true } },
};

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListingQueryDto) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    )
      throw new BadRequestException('minPrice must not exceed maxPrice');
    const where: Prisma.ListingWhereInput = {
      status: ListingStatus.PUBLISHED,
      OR: query.search
        ? [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            {
              room: {
                property: {
                  OR: [
                    {
                      address: {
                        contains: query.search,
                        mode: 'insensitive',
                      },
                    },
                    {
                      district: {
                        contains: query.search,
                        mode: 'insensitive',
                      },
                    },
                    {
                      ward: {
                        contains: query.search,
                        mode: 'insensitive',
                      },
                    },
                    {
                      name: {
                        contains: query.search,
                        mode: 'insensitive',
                      },
                    },
                  ],
                },
              },
            },
          ]
        : undefined,
      rentalPrice: { gte: query.minPrice, lte: query.maxPrice },
      room: {
        area: { gte: query.minArea },
        roomType: query.roomType,
        rentalType: query.rentalType,
        property: {
          province: query.province
            ? { contains: query.province, mode: 'insensitive' }
            : undefined,
          district: query.district
            ? { contains: query.district, mode: 'insensitive' }
            : undefined,
        },
      },
      AND: query.amenityIds?.map((id) => ({
        room: { amenities: { some: { id } } },
      })),
    };

    const orderBy = this.buildOrderBy(query.sortBy);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy,
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findOne(id: string) {
    const listing = await this.prisma.listing.findFirst({
      where: { id, status: ListingStatus.PUBLISHED },
      include: listingInclude,
    });
    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }

  async findMine(userId: string, query: ListingQueryDto) {
    const where: Prisma.ListingWhereInput = {
      posterId: userId,
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async create(userId: string, dto: CreateListingDto) {
    const room = await this.prisma.room.findUnique({
      where: { id: dto.roomId },
      select: { property: { select: { ownerId: true } } },
    });
    if (!room) throw new NotFoundException('Room not found');
    if (room.property.ownerId !== userId)
      throw new ForbiddenException('You can only list a room in your property');
    const { images, availableFrom, ...data } = dto;
    this.validateCoverImages(images);
    return this.prisma.listing.create({
      data: {
        ...data,
        posterId: userId,
        availableFrom: new Date(availableFrom),
        images: images ? { create: images } : undefined,
      },
      include: listingInclude,
    });
  }

  async update(
    id: string,
    userId: string,
    role: UserRole,
    dto: UpdateListingDto,
  ) {
    await this.assertOwner(id, userId, role);
    const { images, availableFrom, roomId, ...data } = dto;
    if (roomId) throw new BadRequestException('roomId cannot be changed');
    const userStatuses: ListingStatus[] = [
      ListingStatus.DRAFT,
      ListingStatus.PENDING,
      ListingStatus.HIDDEN,
    ];
    if (
      role !== UserRole.ADMIN &&
      data.status &&
      !userStatuses.includes(data.status)
    ) {
      throw new ForbiddenException(
        'Only administrators can publish, reject, or expire listings',
      );
    }
    this.validateCoverImages(images);
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (images) {
          await tx.listingImage.deleteMany({ where: { listingId: id } });
          await tx.listingImage.createMany({
            data: images.map((image) => ({ ...image, listingId: id })),
          });
        }
        return tx.listing.update({
          where: { id },
          data: {
            ...data,
            availableFrom: availableFrom ? new Date(availableFrom) : undefined,
            publishedAt:
              data.status === ListingStatus.PUBLISHED ? new Date() : undefined,
          },
          include: listingInclude,
        });
      });
    } catch (error) {
      rethrowPrismaError(error, 'Listing');
    }
  }

  async remove(id: string, userId: string, role: UserRole) {
    await this.assertOwner(id, userId, role);
    try {
      await this.prisma.listing.delete({ where: { id } });
      return { id };
    } catch (error) {
      rethrowPrismaError(error, 'Listing');
    }
  }

  private validateCoverImages(images?: { isCover?: boolean }[]) {
    if (images && images.filter((image) => image.isCover).length > 1)
      throw new BadRequestException('Only one cover image is allowed');
  }

  private async assertOwner(id: string, userId: string, role: UserRole) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: { posterId: true },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.posterId !== userId && role !== UserRole.ADMIN)
      throw new ForbiddenException('You do not own this listing');
  }

  private buildOrderBy(
    sortBy?: string,
  ): Prisma.ListingOrderByWithRelationInput[] {
    switch (sortBy) {
      case 'price_asc':
        return [{ rentalPrice: 'asc' }];
      case 'price_desc':
        return [{ rentalPrice: 'desc' }];
      case 'area_asc':
        return [{ room: { area: 'asc' } }];
      case 'area_desc':
        return [{ room: { area: 'desc' } }];
      case 'newest':
      default:
        return [{ isFeatured: 'desc' }, { publishedAt: 'desc' }];
    }
  }
}

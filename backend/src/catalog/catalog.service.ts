import { Injectable } from '@nestjs/common';
import { rethrowPrismaError } from '../common/prisma-error.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAmenityDto,
  CreateListingPackageDto,
  CreateMembershipPackageDto,
  CreatePromotionDto,
  UpdateAmenityDto,
  UpdateListingPackageDto,
  UpdateMembershipPackageDto,
  UpdatePromotionDto,
} from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}
  amenities() {
    return this.prisma.amenity.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
    });
  }
  createAmenity(dto: CreateAmenityDto) {
    return this.prisma.amenity
      .create({ data: dto })
      .catch((e) => rethrowPrismaError(e, 'Amenity'));
  }
  updateAmenity(id: string, dto: UpdateAmenityDto) {
    return this.prisma.amenity
      .update({ where: { id }, data: dto })
      .catch((e) => rethrowPrismaError(e, 'Amenity'));
  }
  membershipPackages() {
    return this.prisma.membershipPackage.findMany({
      where: { status: 'ACTIVE' },
      include: { benefits: true },
      orderBy: { priorityLevel: 'asc' },
    });
  }
  createMembershipPackage(dto: CreateMembershipPackageDto) {
    return this.prisma.membershipPackage
      .create({ data: dto })
      .catch((e) => rethrowPrismaError(e, 'Membership package'));
  }
  updateMembershipPackage(id: string, dto: UpdateMembershipPackageDto) {
    return this.prisma.membershipPackage
      .update({ where: { id }, data: dto })
      .catch((e) => rethrowPrismaError(e, 'Membership package'));
  }
  listingPackages() {
    return this.prisma.listingPackage.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { priorityLevel: 'asc' },
    });
  }
  createListingPackage(dto: CreateListingPackageDto) {
    return this.prisma.listingPackage
      .create({ data: { ...dto, code: dto.code.toUpperCase() } })
      .catch((e) => rethrowPrismaError(e, 'Listing package'));
  }
  updateListingPackage(id: string, dto: UpdateListingPackageDto) {
    return this.prisma.listingPackage
      .update({
        where: { id },
        data: { ...dto, code: dto.code?.toUpperCase() },
      })
      .catch((e) => rethrowPrismaError(e, 'Listing package'));
  }
  promotions() {
    const now = new Date();
    return this.prisma.promotion.findMany({
      where: {
        status: 'ACTIVE',
        startDate: { lte: now },
        endDate: { gte: now },
      },
      orderBy: { endDate: 'asc' },
    });
  }
  createPromotion(dto: CreatePromotionDto) {
    return this.prisma.promotion
      .create({
        data: {
          ...dto,
          code: dto.code.toUpperCase(),
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
        },
      })
      .catch((error) => rethrowPrismaError(error, 'Promotion'));
  }
  updatePromotion(id: string, dto: UpdatePromotionDto) {
    return this.prisma.promotion
      .update({
        where: { id },
        data: {
          ...dto,
          code: dto.code?.toUpperCase(),
          startDate: dto.startDate ? new Date(dto.startDate) : undefined,
          endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        },
      })
      .catch((error) => rethrowPrismaError(error, 'Promotion'));
  }
}

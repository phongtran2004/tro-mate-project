import { Injectable } from '@nestjs/common';
import { rethrowPrismaError } from '../common/prisma-error.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAmenityDto,
  CreateListingPackageDto,
  CreateMembershipPackageDto,
  UpdateAmenityDto,
  UpdateListingPackageDto,
  UpdateMembershipPackageDto,
} from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}
  amenities(includeAll = false) {
    return this.prisma.amenity.findMany({
      where: includeAll ? {} : { status: 'ACTIVE' },
      include: {
        _count: {
          select: { rooms: true },
        },
      },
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
}

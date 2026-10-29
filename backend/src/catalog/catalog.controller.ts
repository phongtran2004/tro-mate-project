import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { IdParamDto } from '../common/dto/id-param.dto';
import { CatalogService } from './catalog.service';
import {
  CreateAmenityDto,
  CreateListingPackageDto,
  CreateMembershipPackageDto,
  UpdateAmenityDto,
  UpdateListingPackageDto,
  UpdateMembershipPackageDto,
} from './dto/catalog.dto';

@ApiTags('Catalog')
@ApiBearerAuth('JWT-auth')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly service: CatalogService) {}
  @Public() @Get('amenities') amenities(@Query('all') all?: string) {
    return this.service.amenities(all === 'true');
  }
  @Roles(UserRole.ADMIN) @Post('amenities') createAmenity(
    @Body() dto: CreateAmenityDto,
  ) {
    return this.service.createAmenity(dto);
  }
  @Roles(UserRole.ADMIN) @Patch('amenities/:id') updateAmenity(
    @Param() p: IdParamDto,
    @Body() dto: UpdateAmenityDto,
  ) {
    return this.service.updateAmenity(p.id, dto);
  }
  @Public() @Get('membership-packages') memberships() {
    return this.service.membershipPackages();
  }
  @Roles(UserRole.ADMIN) @Post('membership-packages') createMembership(
    @Body() dto: CreateMembershipPackageDto,
  ) {
    return this.service.createMembershipPackage(dto);
  }
  @Roles(UserRole.ADMIN) @Patch('membership-packages/:id') updateMembership(
    @Param() p: IdParamDto,
    @Body() dto: UpdateMembershipPackageDto,
  ) {
    return this.service.updateMembershipPackage(p.id, dto);
  }
  @Public() @Get('listing-packages') listings() {
    return this.service.listingPackages();
  }
  @Roles(UserRole.ADMIN) @Post('listing-packages') createListing(
    @Body() dto: CreateListingPackageDto,
  ) {
    return this.service.createListingPackage(dto);
  }
  @Roles(UserRole.ADMIN) @Patch('listing-packages/:id') updateListing(
    @Param() p: IdParamDto,
    @Body() dto: UpdateListingPackageDto,
  ) {
    return this.service.updateListingPackage(p.id, dto);
  }
}

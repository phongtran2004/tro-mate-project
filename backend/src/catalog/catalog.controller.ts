import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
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
  CreatePromotionDto,
  UpdateAmenityDto,
  UpdateListingPackageDto,
  UpdateMembershipPackageDto,
  UpdatePromotionDto,
} from './dto/catalog.dto';

@ApiTags('Catalog')
@ApiBearerAuth('JWT-auth')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly service: CatalogService) {}
  @Public() @Get('amenities') amenities() {
    return this.service.amenities();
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
  @Public() @Get('promotions') promotions() {
    return this.service.promotions();
  }
  @Roles(UserRole.ADMIN) @Post('promotions') createPromotion(
    @Body() dto: CreatePromotionDto,
  ) {
    return this.service.createPromotion(dto);
  }
  @Roles(UserRole.ADMIN) @Patch('promotions/:id') updatePromotion(
    @Param() p: IdParamDto,
    @Body() dto: UpdatePromotionDto,
  ) {
    return this.service.updatePromotion(p.id, dto);
  }
}

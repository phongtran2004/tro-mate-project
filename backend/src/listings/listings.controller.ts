import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { RequirePhoneVerification } from '../auth/decorators/require-phone-verification.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { IdParamDto } from '../common/dto/id-param.dto';
import {
  CreateListingDto,
  ListingQueryDto,
  RequestVerificationDto,
  UpdateListingDto,
} from './dto/listing.dto';
import { UpgradeListingDto } from './dto/upgrade-listing.dto';
import { ListingsService } from './listings.service';

@ApiTags('Listings')
@ApiBearerAuth('JWT-auth')
@Controller('listings')
export class ListingsController {
  constructor(private readonly service: ListingsService) {}

  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  @ApiOperation({ summary: 'List all listings across system for admin' })
  findAdminAll(@Query() query: ListingQueryDto) {
    return this.service.findAdminAll(query);
  }

  @Roles(UserRole.ADMIN)
  @Get(':id/moderation-history')
  @ApiOperation({ summary: 'Lấy lịch sử kiểm duyệt (Audit log) của tin đăng dành cho Admin' })
  getModerationHistory(@Param() params: IdParamDto) {
    return this.service.getModerationHistory(params.id);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Search published listings' })
  findAll(@Query() query: ListingQueryDto) {
    return this.service.findAll(query);
  }
  @Get('mine')
  @ApiOperation({ summary: 'List listings posted by me' })
  findMine(@CurrentUser('id') userId: string, @Query() query: ListingQueryDto) {
    return this.service.findMine(userId, query);
  }

  @Get('boost/quota')
  @ApiOperation({ summary: 'Lấy thông tin lượt đẩy tin miễn phí & phí đẩy tin' })
  getBoostQuota(@CurrentUser('id') userId: string) {
    return this.service.getBoostQuota(userId);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get published listing details or preview for admin/owner' })
  findOne(@Param() params: IdParamDto, @Req() req: any) {
    return this.service.findOne(params.id, req);
  }

  @Public()
  @Post(':id/view')
  @HttpCode(200)
  @ApiOperation({ summary: 'Ghi nhận 1 lượt xem khi click hợp lệ từ danh sách' })
  trackView(@Param() params: IdParamDto) {
    return this.service.incrementView(params.id);
  }
  @Get(':id/owner')
  @ApiOperation({ summary: 'Get listing details for owner/admin (any status)' })
  findOneForOwner(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.findOneForOwner(params.id, user.id, user.role);
  }
  @RequirePhoneVerification()
  @Post()
  @ApiOperation({ summary: 'Create a draft listing for my room' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateListingDto) {
    return this.service.create(userId, dto);
  }
  @RequirePhoneVerification()
  @Patch(':id') update(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateListingDto,
  ) {
    return this.service.update(params.id, user.id, user.role, dto);
  }
  @RequirePhoneVerification()
  @Delete(':id') @HttpCode(200) remove(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.remove(params.id, user.id, user.role);
  }

  @RequirePhoneVerification()
  @Post(':id/upgrade')
  @ApiOperation({ summary: 'Nâng cấp VIP cho tin đăng (trừ tiền ví)' })
  upgradeListing(
    @Param() params: IdParamDto,
    @CurrentUser('id') userId: string,
    @Body() dto: UpgradeListingDto,
  ) {
    return this.service.upgradeListing(params.id, userId, dto);
  }

  @RequirePhoneVerification()
  @Post(':id/request-verification')
  @ApiOperation({ summary: 'Chủ trọ nộp hồ sơ xin cấp tích xanh xác thực chính chủ' })
  requestVerification(
    @Param() params: IdParamDto,
    @CurrentUser('id') userId: string,
    @Body() dto: RequestVerificationDto,
  ) {
    return this.service.requestVerification(params.id, userId, dto);
  }

  @Get(':id/upgrade-options')
  @ApiOperation({ summary: 'Lấy danh sách hạng VIP có thể nâng cấp' })
  getUpgradeOptions(
    @Param() params: IdParamDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.getUpgradeOptions(params.id, userId);
  }

  @RequirePhoneVerification()
  @Patch(':id/auto-repost')
  @ApiOperation({ summary: 'Toggle tự động đăng lại tin (ON/OFF)' })
  updateAutoRepost(
    @Param() params: IdParamDto,
    @CurrentUser('id') userId: string,
    @Body() body: { enabled: boolean },
  ) {
    return this.service.updateAutoRepost(
      params.id,
      userId,
      body.enabled,
    );
  }

  @RequirePhoneVerification()
  @Post(':id/boost')
  @ApiOperation({ summary: 'Đẩy tin Spotlight 60 phút (Làm mới thời gian + Viền phát sáng nổi bật)' })
  boostListing(
    @Param() params: IdParamDto,
    @CurrentUser('id') userId: string,
    @Body() body?: { voucherCode?: string },
  ) {
    return this.service.boostListing(params.id, userId, body?.voucherCode);
  }
}

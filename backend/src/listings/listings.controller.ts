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
import { AnswerAvailabilityDto } from './dto/availability.dto';
import { AvailabilityCheckService } from './availability/availability-check.service';
import { ListingsService } from './listings.service';
import { LandlordStatsQueryDto } from './stats/landlord-stats.dto';
import { LandlordStatsService } from './stats/landlord-stats.service';
import type { Request } from 'express';
import { OptionalUserResolver } from '../auth/services/optional-user.resolver';
import { readVisitorId } from '../discovery/tracking/actor';
import { BehaviorTrackingService } from '../discovery/tracking/behavior-tracking.service';
import { DraftPriceInsightQueryDto } from '../discovery/pricing/dto/price-insight.dto';
import { PriceInsightService } from '../discovery/pricing/price-insight.service';
import { HomeFeedQueryDto, RecommendationQueryDto } from '../discovery/recommendation/dto/recommendation.dto';
import { RecommendationResult, RecommendationService } from '../discovery/recommendation/recommendation.service';
import { QueryParserService } from './search/query-parser.service';
import { toTrackedSearch } from './search/search-tracking';

@ApiTags('Listings')
@ApiBearerAuth('JWT-auth')
@Controller('listings')
export class ListingsController {
  constructor(
    private readonly service: ListingsService,
    private readonly queryParser: QueryParserService,
    private readonly tracking: BehaviorTrackingService,
    private readonly optionalUser: OptionalUserResolver,
    private readonly recommendations: RecommendationService,
    private readonly priceInsights: PriceInsightService,
    private readonly availability: AvailabilityCheckService,
    private readonly landlordStats: LandlordStatsService,
  ) {}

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
  async findAll(@Query() query: ListingQueryDto, @Req() req: Request) {
    const result = await this.service.findAll(query);
    this.trackSearch(query, req);
    return result;
  }

  /**
   * Ghi lượt tìm kiếm làm tín hiệu cho hệ thống gợi ý. Chạy nền và không bao giờ làm chậm hay làm
   * hỏng kết quả tìm kiếm.
   */
  private trackSearch(query: ListingQueryDto, req: Request): void {
    const parsed = query.search?.trim() ? this.queryParser.parse(query.search) : undefined;
    const search = toTrackedSearch(query, parsed);
    if (!search) return;
    void this.tracking.recordSearch(
      { userId: this.optionalUser.resolveUserId(req), visitorId: readVisitorId(req) },
      search,
    );
  }
  @Public()
  @Get('price-insight')
  @ApiOperation({ summary: 'So sánh một mức giá dự định đăng với mặt bằng giá/m² của các phòng tương tự trong khu vực' })
  async draftPriceInsight(@Query() query: DraftPriceInsightQueryDto) {
    return { insight: await this.priceInsights.forDraft(query) };
  }

  @Public()
  @Get(':id/price-insight')
  @ApiOperation({ summary: 'So sánh giá của một tin với mặt bằng giá/m² của các phòng tương tự trong khu vực' })
  async priceInsight(@Param() params: IdParamDto) {
    return { insight: await this.priceInsights.forListing(params.id) };
  }

  @Public()
  @Get('recommended')
  @ApiOperation({ summary: 'Gợi ý phòng theo hành vi của người dùng (kể cả khách chưa đăng nhập)' })
  async recommended(@Query() query: RecommendationQueryDto, @Req() req: Request) {
    const result = await this.recommendations.recommendForActor(
      { userId: this.optionalUser.resolveUserId(req), visitorId: readVisitorId(req) },
      query,
    );
    return this.withListings(result);
  }

  @Public()
  @Get('feed')
  @ApiOperation({ summary: 'Danh sách khám phá ở trang chủ: xếp theo khu vực người dùng quan tâm rồi tới hạng tin' })
  async feed(@Query() query: HomeFeedQueryDto, @Req() req: Request) {
    const result = await this.recommendations.homeFeed(
      { userId: this.optionalUser.resolveUserId(req), visitorId: readVisitorId(req) },
      query,
    );
    const { listingIds, ...meta } = result;
    return { ...meta, items: await this.service.findPublishedByIds(listingIds) };
  }

  @Public()
  @Get(':id/similar')
  @ApiOperation({ summary: 'Các tin tương tự một tin đang xem' })
  async similar(@Param() params: IdParamDto, @Query() query: RecommendationQueryDto, @Req() req: Request) {
    const result = await this.recommendations.similarTo(
      params.id,
      query.limit,
      this.optionalUser.resolveUserId(req),
    );
    return this.withListings(result);
  }

  /** Ghép dữ liệu tin đầy đủ vào kết quả xếp hạng, giữ nguyên thứ tự và lý do gợi ý. */
  private async withListings(result: RecommendationResult) {
    const listings = await this.service.findPublishedByIds(result.items.map((item) => item.listingId));
    const meta = new Map(result.items.map((item) => [item.listingId, item]));
    return {
      basis: result.basis,
      algorithmVersion: result.algorithmVersion,
      items: listings.map((listing) => {
        const item = meta.get(listing.id)!;
        return { ...listing, _recommendation: { reason: item.reason, reasonCode: item.reasonCode, score: item.score } };
      }),
    };
  }

  @Get('mine')
  @ApiOperation({ summary: 'List listings posted by me' })
  findMine(@CurrentUser('id') userId: string, @Query() query: ListingQueryDto) {
    return this.service.findMine(userId, query);
  }

  @Get('mine/stats')
  @ApiOperation({ summary: 'Số liệu trang tổng quan của chủ trọ theo khoảng thời gian (lượt xem, khách mới, lịch hẹn, biểu đồ)' })
  getMyStats(@CurrentUser('id') userId: string, @Query() query: LandlordStatsQueryDto) {
    return this.landlordStats.getStats(userId, query.range);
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

  @Post(':id/availability')
  @HttpCode(200)
  @ApiOperation({ summary: 'Chủ trọ xác nhận phòng còn trống hoặc đã cho thuê' })
  answerAvailability(
    @Param() params: IdParamDto,
    @CurrentUser('id') userId: string,
    @Body() body: AnswerAvailabilityDto,
  ) {
    return this.availability.answer(params.id, userId, body.available);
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

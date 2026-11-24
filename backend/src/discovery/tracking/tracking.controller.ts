import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../../auth/decorators/public.decorator';
import { OptionalUserResolver } from '../../auth/services/optional-user.resolver';
import { Actor, VISITOR_ID_HEADER, readVisitorId } from './actor';
import { BehaviorTrackingService } from './behavior-tracking.service';
import { TrackInteractionsDto, TrackSearchDto } from './dto/tracking.dto';

/**
 * Điểm nhận hành vi từ trình duyệt. Công khai vì khách chưa đăng nhập cũng cần được gợi ý phù hợp;
 * khách được nhận diện bằng mã thiết bị ẩn danh trong header, người đăng nhập bằng access token.
 */
@ApiTags('Behavior Tracking')
@ApiHeader({ name: VISITOR_ID_HEADER, required: false, description: 'Mã thiết bị ẩn danh (UUID v4)' })
@Throttle({ default: { limit: 120, ttl: 60000 } })
@Controller('tracking')
export class TrackingController {
  constructor(
    private readonly tracking: BehaviorTrackingService,
    private readonly optionalUser: OptionalUserResolver,
  ) {}

  @Public()
  @Post('interactions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ghi các hành vi trên tin đăng (xem, xem lâu, bản đồ, liên hệ, gợi ý)' })
  interactions(@Body() dto: TrackInteractionsDto, @Req() req: Request) {
    return this.tracking.recordInteractions(this.actorOf(req), dto.events);
  }

  @Public()
  @Post('searches')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ghi một lượt tìm kiếm cùng bộ lọc đã dùng' })
  search(@Body() dto: TrackSearchDto, @Req() req: Request) {
    return this.tracking.recordSearch(this.actorOf(req), dto);
  }

  private actorOf(req: Request): Actor {
    return {
      userId: this.optionalUser.resolveUserId(req),
      visitorId: readVisitorId(req),
    };
  }
}

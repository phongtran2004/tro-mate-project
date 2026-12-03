import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../auth/decorators/public.decorator';
import { TravelTimesRequestDto } from './dto/travel-time.dto';
import { TravelTimeService } from './travel-time.service';

/**
 * Thời gian di chuyển theo đường đi cho danh sách phòng và bản đồ. Công khai vì khách chưa đăng nhập
 * cũng xem danh sách; chỉ nhận toạ độ, không lưu gì. Giới hạn lượt gọi vì mỗi lượt có thể hỏi OSRM.
 */
@ApiTags('Discovery')
@Throttle({ default: { limit: 60, ttl: 60000 } })
@Controller('discovery/travel-times')
export class TravelTimeController {
  constructor(private readonly travel: TravelTimeService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Thời gian và quãng đường từ một điểm tới nhiều phòng (tối đa 200). Mỗi kết quả ghi nguồn: OSRM (đường đi thực tế) hoặc ESTIMATE (ước tính)',
  })
  travelTimes(@Body() dto: TravelTimesRequestDto) {
    return this.travel.travelTimes(dto.origin, dto.destinations);
  }

  @Public()
  @Get('health')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Bộ chỉ đường OSRM có đang trả lời không' })
  health() {
    return this.travel.health();
  }
}

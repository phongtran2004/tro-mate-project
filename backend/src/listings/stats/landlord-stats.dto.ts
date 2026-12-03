import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { STATS_RANGES, StatsRange } from './landlord-stats';

export class LandlordStatsQueryDto {
  @ApiPropertyOptional({ enum: STATS_RANGES, default: '7d', description: 'Khoảng thời gian, tính theo giờ Việt Nam' })
  @IsOptional()
  @IsIn(STATS_RANGES)
  range: StatsRange = '7d';
}

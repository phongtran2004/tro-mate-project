import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ACTIVITY_RANGES, type ActivityRange } from '../activity-range';

/** Bộ lọc thời gian của trang tổng quan người thuê (?range=). */
export class RenterRangeQueryDto {
  @ApiPropertyOptional({ enum: ACTIVITY_RANGES, default: '7d' })
  @IsOptional()
  @IsIn(ACTIVITY_RANGES)
  range: ActivityRange = '7d';
}

/** Danh sách đầy đủ (phòng đã xem / phản hồi từ chủ trọ) có phân trang, cùng bộ lọc thời gian với thẻ chỉ số. */
export class RenterActivityListQueryDto extends RenterRangeQueryDto {
  @ApiPropertyOptional({ type: Number, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ type: Number, default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ListingPackageTier } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MAX_LISTING_DURATION_DAYS } from './listing.dto';

export class UpgradeListingDto {
  @ApiProperty({
    enum: [
      ListingPackageTier.VIP_SILVER,
      ListingPackageTier.VIP_GOLD,
      ListingPackageTier.VIP_DIAMOND,
    ],
    description: 'Hạng VIP muốn nâng lên (phải cao hơn hạng hiện tại)',
  })
  @IsEnum(ListingPackageTier)
  targetTier!: ListingPackageTier;

  @ApiProperty({ minimum: 1, description: 'Số ngày áp dụng gói VIP' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LISTING_DURATION_DAYS, {
    message: `Số ngày áp dụng gói tối đa là ${MAX_LISTING_DURATION_DAYS} ngày`,
  })
  durationDays!: number;

  @ApiPropertyOptional({ description: 'Mã voucher giảm giá (nếu có)' })
  @IsOptional()
  @IsString()
  voucherCode?: string;
}

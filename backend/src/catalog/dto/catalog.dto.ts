import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { AmenityStatus, PackageStatus, PromotionStatus, ListingPackageTier } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAmenityDto {
  @ApiProperty() @IsString() @MaxLength(100) name!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  iconUrl?: string;
}
export class UpdateAmenityDto extends PartialType(CreateAmenityDto) {
  @ApiPropertyOptional({ enum: AmenityStatus })
  @IsOptional()
  @IsEnum(AmenityStatus)
  status?: AmenityStatus;
}
export class CreateMembershipPackageDto {
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() description!: string;
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price!: number;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) durationDays!: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priorityLevel?: number;
}
export class UpdateMembershipPackageDto extends PartialType(
  CreateMembershipPackageDto,
) {
  @ApiPropertyOptional({ enum: PackageStatus })
  @IsOptional()
  @IsEnum(PackageStatus)
  status?: PackageStatus;
}
export class CreateListingPackageDto {
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() @MaxLength(50) code!: string;
  @ApiProperty() @IsString() description!: string;
  @ApiPropertyOptional({ enum: ListingPackageTier })
  @IsOptional()
  @IsEnum(ListingPackageTier)
  tier?: ListingPackageTier;
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  dailyPrice!: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priorityLevel?: number;
}
export class UpdateListingPackageDto extends PartialType(
  CreateListingPackageDto,
) {
  @ApiPropertyOptional({ enum: PackageStatus })
  @IsOptional()
  @IsEnum(PackageStatus)
  status?: PackageStatus;
}

export class CreatePromotionDto {
  @ApiProperty({ example: 'TROMATE2026' })
  @IsString()
  @MaxLength(50)
  code!: string;
  @ApiProperty({ example: 20 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountPercent!: number;
  @ApiPropertyOptional({ example: 50000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxDiscountPercent?: number;
  @ApiProperty() @IsDateString() startDate!: string;
  @ApiProperty() @IsDateString() endDate!: string;
  @ApiProperty({ example: 1000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  usageLimit!: number;
}
export class UpdatePromotionDto extends PartialType(CreatePromotionDto) {
  @ApiPropertyOptional({ enum: PromotionStatus })
  @IsOptional()
  @IsEnum(PromotionStatus)
  status?: PromotionStatus;
}

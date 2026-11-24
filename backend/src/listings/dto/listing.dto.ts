import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ListingPackageTier, ListingStatus, RentalType, RoomType, VerificationStatus } from '@prisma/client';
import { Type, Transform } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

/** Số ngày hiển thị tối đa cho một lần đăng / gia hạn / mua gói (giao diện cho chọn tối đa 30 ngày). */
export const MAX_LISTING_DURATION_DAYS = 90;

export class ListingImageDto {
  @ApiProperty() @IsString() @MaxLength(2000) imageUrl!: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isCover?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateListingDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() roomId!: string;
  @ApiProperty() @IsString() @MaxLength(200) title!: string;
  @ApiProperty() @IsString() @MaxLength(5000) description!: string;
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  rentalPrice!: number;
  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  deposit!: number;
  @ApiProperty() @IsDateString() availableFrom!: string;
  @ApiPropertyOptional({ enum: ListingPackageTier })
  @IsOptional()
  @IsEnum(ListingPackageTier)
  vipTier?: ListingPackageTier;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  packageCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LISTING_DURATION_DAYS, {
    message: `Số ngày hiển thị tối đa là ${MAX_LISTING_DURATION_DAYS} ngày`,
  })
  durationDays?: number;

  @ApiPropertyOptional({ type: [ListingImageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ListingImageDto)
  images?: ListingImageDto[];

  @ApiPropertyOptional({ description: 'MembershipVoucher ID to apply (listing/VIP services only)' })
  @IsOptional()
  @IsString()
  voucherCode?: string;

  // Service fee pricing
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  electricityPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  waterPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  internetPrice?: number;

  // Contact info override
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactEmail?: string;

  // Toa do GPS chinh xac cua phong tro — neu co se ghi de len Property.latitude/longitude
  // Giup hien thi chinh xac tren ban do thay vi uoc tinh theo quan/huyen
  @ApiPropertyOptional({ description: 'GPS latitude of the room (overrides property default)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  coordinateLat?: number;

  @ApiPropertyOptional({ description: 'GPS longitude of the room (overrides property default)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  coordinateLng?: number;

  @ApiPropertyOptional({ description: 'URL Video thực tế phòng trọ (Cloudinary)' })
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @ApiPropertyOptional({ description: 'URL ảnh thumbnail trích xuất từ Video' })
  @IsOptional()
  @IsString()
  videoThumbnail?: string;
}

export class UpdateListingDto extends PartialType(CreateListingDto) {
  @ApiPropertyOptional({ enum: ListingStatus })
  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  verificationRejectionReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class RequestVerificationDto {
  @ApiProperty({ description: 'Ghi chú đính kèm, link Google Drive hoặc Zalo xác minh' })
  @IsString()
  @IsNotEmpty()
  note: string;
}

export class ListingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ListingStatus })
  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;

  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() province?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() district?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minArea?: number;
  @ApiPropertyOptional({ enum: RoomType })
  @IsOptional()
  @IsEnum(RoomType)
  roomType?: RoomType;
  @ApiPropertyOptional({ enum: RentalType })
  @IsOptional()
  @IsEnum(RentalType)
  rentalType?: RentalType;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : value ? [value] : []))
  @IsArray()
  @IsUUID('4', { each: true })
  amenityIds?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => String)
  @Transform(({ value }) => {
    if (value === 'true' || value === true || value === 1 || value === '1') return true;
    if (value === 'false' || value === false || value === 0 || value === '0') return false;
    return undefined;
  })
  isVerified?: boolean;
  @ApiPropertyOptional({ description: 'Filter verification status or ALL_DOSSIERS' })
  @IsOptional()
  @IsString()
  verificationStatus?: string;
  @ApiPropertyOptional({ enum: ListingPackageTier })
  @IsOptional()
  @IsEnum(ListingPackageTier)
  vipTier?: ListingPackageTier;
  @ApiPropertyOptional({
    enum: ['newest', 'price_asc', 'price_desc', 'area_asc', 'area_desc'],
    description: 'Sort order for results',
  })
  @IsOptional()
  @IsString()
  sortBy?: string;
}

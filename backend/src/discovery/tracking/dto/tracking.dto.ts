import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InteractionType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { SearchCriteriaDto } from '../../dto/search.dto';

/**
 * Các hành vi trình duyệt được phép gửi. SAVE không nằm ở đây: tin đã lưu lấy trực tiếp từ bảng
 * Favorite nên không thể bị giả mạo qua endpoint công khai này.
 */
export const CLIENT_INTERACTION_TYPES = [
  InteractionType.VIEW,
  InteractionType.LONG_VIEW,
  InteractionType.MAP_VIEW,
  InteractionType.CONTACT,
  InteractionType.SHARE,
  InteractionType.RECOMMENDATION_IMPRESSION,
  InteractionType.RECOMMENDATION_CLICK,
] as const;

export const SEARCH_TYPES = ['FILTER', 'KEYWORD', 'MAP', 'AI'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export const MAX_EVENTS_PER_REQUEST = 20;

export class TrackedInteractionDto {
  @ApiProperty({ enum: CLIENT_INTERACTION_TYPES })
  @IsIn(CLIENT_INTERACTION_TYPES)
  type!: InteractionType;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  listingId!: string;
}

export class TrackInteractionsDto {
  @ApiProperty({ type: [TrackedInteractionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EVENTS_PER_REQUEST)
  @ValidateNested({ each: true })
  @Type(() => TrackedInteractionDto)
  events!: TrackedInteractionDto[];
}

export class TrackSearchDto {
  @ApiPropertyOptional({ example: 'phòng gần IUH có máy lạnh' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  rawQuery?: string;

  @ApiProperty({ enum: SEARCH_TYPES })
  @IsIn(SEARCH_TYPES)
  searchType!: SearchType;

  @ApiPropertyOptional({ type: SearchCriteriaDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SearchCriteriaDto)
  criteria?: SearchCriteriaDto;
}

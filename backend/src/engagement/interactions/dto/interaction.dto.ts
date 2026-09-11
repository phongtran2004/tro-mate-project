import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InteractionType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ListingIdDto } from '../../favorites/dto/favorite.dto';
export class CreateInteractionDto extends ListingIdDto {
  @ApiProperty({ enum: InteractionType })
  @IsEnum(InteractionType)
  type!: InteractionType;
  @ApiPropertyOptional({ example: '{"source":"swagger"}' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  metadata?: string;
}

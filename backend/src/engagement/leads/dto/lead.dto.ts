import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ViewingAppointmentStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ListingIdDto } from '../../favorites/dto/favorite.dto';
export class CreateLeadDto extends ListingIdDto {
  @ApiPropertyOptional({ example: 'Sinh viên quan tâm' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;
  @ApiPropertyOptional({ example: 'Muốn xem phòng cuối tuần' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
export class UpdateLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
export class CreateAppointmentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Lead UUID returned by GET/POST /leads',
  })
  @IsUUID()
  leadId!: string;
  @ApiProperty({ example: '2026-09-20T08:30:00.000Z' })
  @IsDateString()
  scheduledAt!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
export class UpdateAppointmentDto {
  @ApiPropertyOptional({ example: '2026-09-21T08:30:00.000Z' })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
  @ApiPropertyOptional({ enum: ViewingAppointmentStatus })
  @IsOptional()
  @IsEnum(ViewingAppointmentStatus)
  status?: ViewingAppointmentStatus;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadStatus, ViewingAppointmentStatus } from '@prisma/client';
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
  /**
   * Không còn dùng và bị máy chủ bỏ qua: người thuê không được tự đặt trạng thái của mình trong sổ
   * khách hàng của chủ trọ. Vẫn nhận trường này để trang web phiên bản cũ (còn gửi "NEW") không bị
   * từ chối với lỗi 400 trong lúc triển khai.
   */
  @ApiHideProperty()
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;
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
  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;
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
/** Đặt lịch xem phòng trong một bước: không cần tạo thông tin liên hệ trước. */
export class BookViewingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  listingId!: string;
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

export class LeadQueryDto {
  @ApiPropertyOptional({ enum: ['landlord', 'renter'], description: 'Filter leads as landlord (incoming CRM) or renter (outgoing inquiries)' })
  @IsOptional()
  @IsEnum(['landlord', 'renter'])
  scope?: 'landlord' | 'renter';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  limit?: number;

  get skip(): number {
    const p = Math.max(1, Number(this.page) || 1);
    const l = Math.max(1, Math.min(100, Number(this.limit) || 20));
    return (p - 1) * l;
  }
}


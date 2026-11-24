import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReportReason, ReportStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { ListingIdDto } from '../../favorites/dto/favorite.dto';
export class CreateReportDto extends ListingIdDto {
  @ApiProperty({ enum: ReportReason })
  @IsEnum(ReportReason)
  reason!: ReportReason;
  @ApiPropertyOptional({ example: 'Thông tin giá thuê không đúng thực tế' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
export class ResolveReportDto {
  @ApiProperty({ enum: ReportStatus })
  @IsEnum(ReportStatus)
  status!: ReportStatus;
  @ApiPropertyOptional({ example: 'Đã liên hệ và xác minh thông tin' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolutionNote?: string;
}
export class ReportQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ReportStatus })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;
  @ApiPropertyOptional({ enum: ReportReason, description: 'Lọc theo lý do (chỉ áp dụng cho quản trị viên)' })
  @IsOptional()
  @IsEnum(ReportReason)
  reason?: ReportReason;
}

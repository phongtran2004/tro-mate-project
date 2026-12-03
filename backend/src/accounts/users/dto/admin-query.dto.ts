import { ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionStatus, TransactionType } from '@prisma/client';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { UserQueryDto } from '../../dto/account.dto';
import { ADMIN_RANGE_KEYS, type AdminRangeKey } from '../admin-range';

/** Loại gộp "Doanh thu dịch vụ" = thanh toán gói Hội viên + gói đăng tin (đúng công thức của thẻ doanh thu). */
export const REVENUE_PSEUDO_TYPE = 'REVENUE';
export const REVENUE_TRANSACTION_TYPES: TransactionType[] = [
  TransactionType.MEMBERSHIP_PAYMENT,
  TransactionType.LISTING_PACKAGE_PAYMENT,
];

export class AdminStatsQueryDto {
  @ApiPropertyOptional({ enum: ADMIN_RANGE_KEYS, default: 'all' })
  @IsOptional()
  @IsIn(ADMIN_RANGE_KEYS)
  range?: AdminRangeKey;
}

export class AdminUserQueryDto extends UserQueryDto {
  @ApiPropertyOptional({ enum: ADMIN_RANGE_KEYS, default: 'all', description: 'Lọc theo ngày đăng ký' })
  @IsOptional()
  @IsIn(ADMIN_RANGE_KEYS)
  range?: AdminRangeKey;
}

export class AdminTransactionQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: [...Object.values(TransactionType), REVENUE_PSEUDO_TYPE] })
  @IsOptional()
  @IsIn([...Object.values(TransactionType), REVENUE_PSEUDO_TYPE])
  type?: TransactionType | typeof REVENUE_PSEUDO_TYPE;

  @ApiPropertyOptional({ enum: TransactionStatus })
  @IsOptional()
  @IsIn(Object.values(TransactionStatus))
  status?: TransactionStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: ADMIN_RANGE_KEYS, default: 'all' })
  @IsOptional()
  @IsIn(ADMIN_RANGE_KEYS)
  range?: AdminRangeKey;
}

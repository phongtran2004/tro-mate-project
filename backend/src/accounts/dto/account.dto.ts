import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole, UserStatus } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class UserQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}

export class UpdateUserStatusDto {
  @ApiPropertyOptional({ enum: UserStatus })
  @IsEnum(UserStatus)
  status!: UserStatus;
}

export class TransactionQueryDto extends PaginationQueryDto {}

export class CreateDepositDto {
  @ApiPropertyOptional({
    description: 'Số tiền muốn nạp (VNĐ)',
    example: 200000,
  })
  @IsNumber()
  @Min(10000)
  amount!: number;

  @ApiPropertyOptional({
    description: 'Ghi chú nạp tiền',
    example: 'Nap tien vi Tro Mate',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class PurchaseMembershipDto {
  @ApiProperty({
    description: 'ID của gói hội viên muốn mua',
    example: 'uuid-of-package',
  })
  @IsString()
  packageId!: string;
}

export class UpgradeMembershipDto {
  @ApiProperty({
    description: 'ID của gói hội viên mới muốn nâng cấp lên (phải có priorityLevel cao hơn gói hiện tại)',
    example: 'uuid-of-new-package',
  })
  @IsString()
  newPackageId!: string;
}

export class PayosWebhookDto {
  code!: string;
  desc!: string;
  data!: {
    orderCode: number;
    amount: number;
    description: string;
    accountNumber: string;
    reference: string;
    transactionDateTime: string;
    currency: string;
    paymentLinkId: string;
    code: string;
    desc: string;
    counterAccountBankId?: string | null;
    counterAccountBankName?: string | null;
    counterAccountName?: string | null;
    counterAccountNumber?: string | null;
    virtualAccountName?: string | null;
    virtualAccountNumber?: string | null;
  };
  signature!: string;
}

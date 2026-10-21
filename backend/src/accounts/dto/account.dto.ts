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
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userType?: string;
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

export class CreateWithdrawalDto {
  @ApiProperty({
    description: 'Số tiền muốn rút (VNĐ)',
    example: 400000,
  })
  @IsNumber()
  @Min(10000)
  amount!: number;

  @ApiProperty({
    description: 'Mã ngân hàng (VCB, MB, TCB, VPB...)',
    example: 'MB',
  })
  @IsString()
  bankCode!: string;

  @ApiProperty({
    description: 'Tên ngân hàng',
    example: 'MBBank',
  })
  @IsString()
  bankName!: string;

  @ApiProperty({
    description: 'Số tài khoản ngân hàng thụ hưởng',
    example: '0987654321',
  })
  @IsString()
  accountNumber!: string;

  @ApiProperty({
    description: 'Tên chủ tài khoản thụ hưởng',
    example: 'NGUYEN VAN A',
  })
  @IsString()
  accountHolderName!: string;
}

export class LookupBankAccountDto {
  @ApiProperty({
    description: 'Mã ngân hàng (MB, VCB, TCB...)',
    example: 'MB',
  })
  @IsString()
  bankCode!: string;

  @ApiProperty({
    description: 'Số tài khoản ngân hàng thụ hưởng',
    example: '0358102981',
  })
  @IsString()
  accountNumber!: string;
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

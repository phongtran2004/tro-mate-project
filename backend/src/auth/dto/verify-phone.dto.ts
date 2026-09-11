import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class VerifyPhoneDto {
  @ApiProperty({
    example: '0901234567',
    description: 'Số điện thoại cần xác thực',
  })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString()
  @Matches(/^(0[3|5|7|8|9])[0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (10 chữ số)',
  })
  phoneNumber: string;

  @ApiProperty({ example: '123456', description: 'Mã OTP 6 chữ số' })
  @IsNotEmpty({ message: 'Mã OTP không được để trống' })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Mã OTP phải bao gồm 6 chữ số' })
  otp: string;

  @ApiProperty({
    required: false,
    description: 'Firebase ID Token khi xác thực qua Firebase Phone Auth',
  })
  @IsOptional()
  @IsString()
  firebaseIdToken?: string;
}

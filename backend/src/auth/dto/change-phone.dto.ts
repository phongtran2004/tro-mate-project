import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class ChangePhoneDto {
  @ApiProperty({
    example: '0987654321',
    description: 'Số điện thoại mới cần đổi sang',
  })
  @IsNotEmpty({ message: 'Số điện thoại mới không được để trống' })
  @IsString()
  @Matches(/^(0[3|5|7|8|9])[0-9]{8}$/, {
    message:
      'Số điện thoại mới không đúng định dạng số di động Việt Nam (10 chữ số)',
  })
  newPhoneNumber: string;

  @ApiProperty({
    example: '123456',
    description: 'Mã OTP 6 chữ số gửi đến số điện thoại mới',
  })
  @IsNotEmpty({ message: 'Mã OTP không được để trống' })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Mã OTP phải bao gồm 6 chữ số' })
  otp: string;

  @ApiProperty({
    required: false,
    description: 'Firebase ID Token sau khi xác thực OTP thành công qua Firebase Phone Auth',
  })
  @IsOptional()
  @IsString()
  firebaseIdToken?: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleLoginDto {
  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...',
    description:
      'Google OAuth ID Token từ SDK phía client (Google Identity Services)',
  })
  @IsNotEmpty({ message: 'Google ID Token không được để trống' })
  @IsString()
  idToken: string;
}

import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  @ApiProperty({
    description: 'Public URL of the uploaded image (CDN)',
    example: 'https://res.cloudinary.com/demo/image/upload/v1/tro-mate/listings/abc123.jpg',
  })
  url: string;

  @ApiProperty({
    description:
      'Cloudinary public ID — dùng để xóa hoặc transform ảnh sau này',
    example: 'tro-mate/listings/abc123',
  })
  publicId: string;
}

export class MultiUploadResponseDto {
  @ApiProperty({ type: [UploadResponseDto] })
  images: UploadResponseDto[];
}

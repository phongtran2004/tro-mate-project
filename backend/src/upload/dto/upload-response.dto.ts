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

export class UploadVideoResponseDto extends UploadResponseDto {
  @ApiProperty({
    description: 'URL ảnh thumbnail trích xuất từ video',
    example:
      'https://res.cloudinary.com/demo/video/upload/v1/tro-mate/videos/abc123.jpg',
  })
  thumbnailUrl: string;

  @ApiProperty({
    description: 'Thời lượng video (giây)',
    example: 32.5,
    required: false,
  })
  duration?: number;
}

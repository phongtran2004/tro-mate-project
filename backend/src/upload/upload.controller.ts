/// <reference types="multer" />
import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  MultiUploadResponseDto,
  UploadResponseDto,
  UploadVideoResponseDto,
} from './dto/upload-response.dto';
import { UploadService } from './upload.service';

/**
 * UploadController cung cấp REST API cho upload/xóa ảnh.
 *
 * ## Endpoints:
 * | Method | Path                      | Mô tả                |
 * |--------|---------------------------|----------------------|
 * | POST   | /api/v1/upload            | Upload 1 ảnh         |
 * | POST   | /api/v1/upload/multiple   | Upload nhiều ảnh     |
 * | DELETE | /api/v1/upload/:publicId  | Xóa 1 ảnh            |
 *
 * Tất cả endpoints yêu cầu authentication (JwtAuthGuard global).
 */
@ApiTags('Upload')
@ApiBearerAuth('JWT-auth')
@Throttle({ default: { limit: 20, ttl: 60000 } })
@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  /**
   * Upload 1 ảnh.
   *
   * Frontend gửi multipart/form-data với field name là "file".
   *
   * @param file - File ảnh (jpg, png, webp, avif — max 5MB)
   * @param folder - Optional: folder trên Cloudinary (default: 'tro-mate/listings')
   */
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload a single image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @ApiQuery({
    name: 'folder',
    required: false,
    description:
      'Cloudinary folder (default: tro-mate/listings). Use "tro-mate/avatars" for avatars.',
  })
  @ApiResponse({ status: 201, type: UploadResponseDto })
  async uploadSingle(
    @UploadedFile() file: Express.Multer.File,
    @Query('folder') folder?: string,
  ): Promise<UploadResponseDto> {
    return this.uploadService.uploadImage(file, folder);
  }

  /**
   * Upload nhiều ảnh (tối đa 10).
   *
   * Frontend gửi multipart/form-data với field name là "files" (array).
   *
   * @param files - Mảng file ảnh (max 10 files, mỗi file max 5MB)
   * @param folder - Optional: folder trên Cloudinary
   */
  @Post('multiple')
  @UseInterceptors(FilesInterceptor('files', 10))
  @ApiOperation({ summary: 'Upload multiple images (max 10)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
      required: ['files'],
    },
  })
  @ApiQuery({ name: 'folder', required: false })
  @ApiResponse({ status: 201, type: MultiUploadResponseDto })
  async uploadMultiple(
    @UploadedFiles() files: Express.Multer.File[],
    @Query('folder') folder?: string,
  ): Promise<MultiUploadResponseDto> {
    const images = await this.uploadService.uploadImages(files, folder);
    return { images };
  }

  /**
   * Xóa 1 ảnh khỏi Cloudinary.
   *
   * publicId format: "tro-mate/listings/abc123" (dùng dấu "/" phân cách folder).
   * Vì publicId chứa "/" nên param cần encode hoặc gửi qua query.
   *
   * @param publicId - Cloudinary public ID
   */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an image by publicId' })
  @ApiQuery({
    name: 'publicId',
    required: true,
    description: 'Cloudinary public ID (e.g. tro-mate/listings/abc123)',
  })
  @ApiResponse({ status: 204, description: 'Image deleted successfully' })
  async remove(@Query('publicId') publicId: string): Promise<void> {
    await this.uploadService.deleteImage(publicId);
  }

  /**
   * Upload 1 video thực tế phòng trọ (Single Video Tour).
   *
   * Frontend gửi multipart/form-data với field name là "file".
   *
   * @param file - File video (mp4, mov, webm, mkv — max 50MB)
   * @param folder - Optional: folder trên Cloudinary (default: 'tro-mate/videos')
   */
  @Post('video')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload a single room video tour (max 50MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @ApiQuery({
    name: 'folder',
    required: false,
    description: 'Cloudinary folder (default: tro-mate/videos)',
  })
  @ApiResponse({ status: 201, type: UploadVideoResponseDto })
  async uploadVideo(
    @UploadedFile() file: Express.Multer.File,
    @Query('folder') folder?: string,
  ): Promise<UploadVideoResponseDto> {
    return this.uploadService.uploadVideo(file, folder);
  }

  @Delete('video')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a video by publicId' })
  @ApiQuery({
    name: 'publicId',
    required: true,
    description: 'Cloudinary public ID (e.g. tro-mate/videos/abc123)',
  })
  @ApiResponse({ status: 204, description: 'Video deleted successfully' })
  async removeVideo(@Query('publicId') publicId: string): Promise<void> {
    await this.uploadService.deleteVideo(publicId);
  }
}

/// <reference types="multer" />
import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { AppConfig } from '../config/app.config';
import {
  UploadResponseDto,
  UploadVideoResponseDto,
} from './dto/upload-response.dto';
import { AiModerationService } from '../ai/services/ai-moderation.service';

/** Allowed MIME types for image upload */
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

/** Maximum file size: 5 MB */
const MAX_FILE_SIZE = 5 * 1024 * 1024;

/** Allowed MIME types for video upload (Single Video Tour) */
const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/quicktime', // .mov
  'video/webm',
  'video/x-matroska', // .mkv
];

/** Maximum video file size: 50 MB */
const MAX_VIDEO_FILE_SIZE = 50 * 1024 * 1024;

/**
 * UploadService xử lý upload/xóa ảnh qua Cloudinary SDK.
 *
 * ## Cách hoạt động:
 * 1. Khi module khởi tạo, `onModuleInit()` cấu hình Cloudinary SDK
 *    bằng credentials từ .env
 * 2. `uploadImage()` nhận file buffer từ Multer, validate,
 *    rồi upload lên Cloudinary
 * 3. Response trả về `{ url, publicId }` để frontend/service khác
 *    lưu vào DB
 *
 * ## Folder structure trên Cloudinary:
 * - `tro-mate/listings/` → ảnh phòng trọ
 * - `tro-mate/avatars/` → avatar người dùng
 */
@Injectable()
export class UploadService implements OnModuleInit {
  private readonly logger = new Logger(UploadService.name);
  private isConfigured = false;

  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly aiModerationService?: AiModerationService,
  ) {}

  onModuleInit() {
    const appConfig = this.configService.get<AppConfig>('app');
    const { cloudName, apiKey, apiSecret } = appConfig?.cloudinary || {};

    if (!cloudName || !apiKey || !apiSecret) {
      this.logger.warn(
        'Cloudinary credentials not configured. Upload features will be unavailable. ' +
          'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET in .env',
      );
      return;
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });

    this.isConfigured = true;
    this.logger.log(
      `Cloudinary configured successfully (cloud: ${cloudName})`,
    );
  }

  /**
   * Upload một ảnh lên Cloudinary (có tích hợp AI Vision quét vi phạm tức thì).
   */
  async uploadImage(
    file: Express.Multer.File,
    folder = 'tro-mate/listings',
  ): Promise<UploadResponseDto> {
    this.ensureConfigured();
    this.validateFile(file);

    // AI Vision Moderation: Chặn ngay lập tức nếu ảnh vi phạm tiêu chuẩn
    if (folder.includes('listings') && this.aiModerationService) {
      const check = await this.aiModerationService.validateImageBuffer(
        file.buffer,
        file.mimetype,
      );
      if (check.isViolation && check.violationType !== 'NONE') {
        throw new BadRequestException(
          `Hình ảnh không phù hợp với quy chuẩn đăng tin của Trọ Mate (${check.reason}). Vui lòng chọn hình ảnh khác.`,
        );
      }
    }

    const result = await this.uploadToCloudinary(file.buffer, folder);

    return {
      url: result.secure_url,
      publicId: result.public_id,
    };
  }

  /**
   * Upload nhiều ảnh song song (có tích hợp AI Vision quét vi phạm tức thì).
   */
  async uploadImages(
    files: Express.Multer.File[],
    folder = 'tro-mate/listings',
  ): Promise<UploadResponseDto[]> {
    this.ensureConfigured();
    files.forEach((file) => this.validateFile(file));

    // AI Vision Moderation: Chặn ngay lập tức nếu có ảnh vi phạm
    const moderation = this.aiModerationService;
    if (folder.includes('listings') && moderation) {
      await Promise.all(
        files.map(async (file) => {
          const check = await moderation.validateImageBuffer(
            file.buffer,
            file.mimetype,
          );
          if (check.isViolation && check.violationType !== 'NONE') {
            throw new BadRequestException(
              `Hình ảnh không phù hợp với quy chuẩn đăng tin của Trọ Mate (${check.reason}). Vui lòng chọn hình ảnh khác.`,
            );
          }
        }),
      );
    }

    const results = await Promise.all(
      files.map((file) => this.uploadToCloudinary(file.buffer, folder)),
    );

    return results.map((result: UploadApiResponse) => ({
      url: result.secure_url,
      publicId: result.public_id,
    }));
  }

  /**
   * Xóa một ảnh khỏi Cloudinary bằng publicId.
   *
   * @param publicId - Cloudinary public ID (ví dụ: 'tro-mate/listings/abc123')
   *
   * @example
   * ```typescript
   * await uploadService.deleteImage('tro-mate/listings/abc123');
   * ```
   */
  async deleteImage(publicId: string): Promise<void> {
    this.ensureConfigured();

    const result = await cloudinary.uploader.destroy(publicId);
    if (result.result !== 'ok' && result.result !== 'not found') {
      this.logger.warn(`Failed to delete image ${publicId}: ${result.result}`);
    }
  }

  /**
   * Xóa nhiều ảnh cùng lúc.
   *
   * @param publicIds - Mảng Cloudinary public IDs
   */
  async deleteImages(publicIds: string[]): Promise<void> {
    if (publicIds.length === 0) return;
    this.ensureConfigured();

    await cloudinary.api.delete_resources(publicIds);
  }

  /**
   * Upload một video thực tế phòng trọ lên Cloudinary (Single Video Tour).
   * Tối đa 50MB, tự động tối ưu hóa codec & nén chất lượng, tự trích xuất thumbnail.
   *
   * @param file - File video từ Multer
   * @param folder - Folder trên Cloudinary (mặc định: 'tro-mate/videos')
   * @returns { url, publicId, thumbnailUrl, duration }
   */
  async uploadVideo(
    file: Express.Multer.File,
    folder = 'tro-mate/videos',
  ): Promise<UploadVideoResponseDto> {
    this.ensureConfigured();
    this.validateVideoFile(file);

    const result = await this.uploadVideoToCloudinary(file.buffer, folder);

    // Kiểm tra thời lượng video: Giới hạn tối đa 60 giây
    if (result.duration && result.duration > 60.5) {
      try {
        await cloudinary.uploader.destroy(result.public_id, {
          resource_type: 'video',
        });
      } catch (delErr: any) {
        this.logger.warn(`Failed to cleanup oversized video: ${delErr.message}`);
      }

      throw new BadRequestException(
        `Thời lượng video vượt quá 60 giây (thực tế: ${Math.round(result.duration)}s). Hệ thống chỉ chấp nhận video quay phòng ngắn dưới 60s.`,
      );
    }

    // AI Video Moderation: Quét kiểm duyệt video ngay tại thời điểm upload
    if (this.aiModerationService) {
      try {
        const check = await this.aiModerationService.scanVideoWithAi(result.secure_url);
        if (check && check.isViolation && check.violationType !== 'NONE') {
          // Tự động xóa ngay video vi phạm khỏi Cloudinary để dọn sạch lưu trữ
          try {
            await cloudinary.uploader.destroy(result.public_id, {
              resource_type: 'video',
            });
          } catch (delErr: any) {
            this.logger.warn(`Failed to cleanup rejected video: ${delErr.message}`);
          }

          throw new BadRequestException(
            `Video không phù hợp với quy chuẩn đăng tin của Trọ Mate (${check.reason}). Vui lòng chọn video quay thực tế không gian phòng trọ.`,
          );
        }
      } catch (modErr: any) {
        // Tự động xóa ngay video khỏi Cloudinary nếu AI từ chối HOẶC gặp lỗi kiểm duyệt
        try {
          await cloudinary.uploader.destroy(result.public_id, {
            resource_type: 'video',
          });
        } catch (delErr: any) {
          this.logger.warn(`Failed to cleanup unverified video: ${delErr.message}`);
        }

        if (modErr instanceof BadRequestException) {
          throw modErr;
        }

        throw new BadRequestException(
          `Hệ thống kiểm duyệt AI video đang gặp sự cố (${modErr.message || 'Lỗi kiểm duyệt'}). Video chưa thể được xác thực an toàn, vui lòng thử lại sau ít phút!`,
        );
      }
    }

    // Sinh thumbnail URL từ frame đầu tiên của video trên Cloudinary CDN
    const thumbnailUrl =
      result.secure_url.replace(/\.[^/.]+$/, '.jpg') ||
      cloudinary.url(result.public_id, {
        resource_type: 'video',
        format: 'jpg',
        secure: true,
      });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      thumbnailUrl,
      duration: result.duration,
    };
  }

  /**
   * Xóa video khỏi Cloudinary bằng publicId.
   *
   * @param publicId - Cloudinary public ID
   */
  async deleteVideo(publicId: string): Promise<void> {
    this.ensureConfigured();
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'video',
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      this.logger.warn(`Failed to delete video ${publicId}: ${result.result}`);
    }
  }

  // ===== Private helpers =====

  private ensureConfigured(): void {
    if (!this.isConfigured) {
      throw new BadRequestException(
        'Upload service is not configured. Please contact administrator.',
      );
    }
  }

  private validateFile(file: Express.Multer.File): void {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Invalid file type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File too large: ${(file.size / 1024 / 1024).toFixed(1)}MB. Maximum: 5MB`,
      );
    }
  }

  private validateVideoFile(file: Express.Multer.File): void {
    if (!ALLOWED_VIDEO_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Định dạng video không được hỗ trợ: ${file.mimetype}. Chỉ chấp nhận: MP4, MOV, WebM, MKV`,
      );
    }
    if (file.size > MAX_VIDEO_FILE_SIZE) {
      throw new BadRequestException(
        `Dung lượng video quá lớn: ${(file.size / 1024 / 1024).toFixed(1)}MB. Tối đa cho phép: 50MB`,
      );
    }
  }

  private uploadToCloudinary(
    buffer: Buffer,
    folder: string,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          // Tự động tối ưu chất lượng & format
          quality: 'auto',
          fetch_format: 'auto',
        },
        (error: any, result: UploadApiResponse | undefined) => {
          if (error || !result) {
            this.logger.error('Cloudinary upload failed', error);
            reject(
              new BadRequestException(
                'Image upload failed. Please try again.',
              ),
            );
          } else {
            resolve(result);
          }
        },
      );
      stream.end(buffer);
    });
  }

  private uploadVideoToCloudinary(
    buffer: Buffer,
    folder: string,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'video',
          quality: 'auto',
          chunk_size: 6000000,
        },
        (error: any, result: UploadApiResponse | undefined) => {
          if (error || !result) {
            this.logger.error('Cloudinary video upload failed', error);
            reject(
              new BadRequestException(
                'Tải video lên Cloudinary thất bại. Vui lòng thử lại.',
              ),
            );
          } else {
            resolve(result);
          }
        },
      );
      stream.end(buffer);
    });
  }
}

import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

/**
 * UploadModule quản lý việc upload ảnh qua Cloudinary.
 *
 * ## Export:
 * - `UploadService` được export để các module khác (Listings, Accounts)
 *   có thể inject và sử dụng trực tiếp (ví dụ: xóa ảnh khi xóa listing).
 *
 * ## Sử dụng trong module khác:
 * ```typescript
 * @Module({
 *   imports: [UploadModule],
 * })
 * export class ListingsModule {}
 *
 * // Trong ListingsService:
 * constructor(private readonly uploadService: UploadService) {}
 * ```
 */
@Module({
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}

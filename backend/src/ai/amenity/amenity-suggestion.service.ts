import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AmenityStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CircuitBreakerService } from '../core/circuit-breaker.service';
import { InlineImagePart } from '../core/interfaces/llm-provider.interface';
import { SuggestAmenitiesDto } from '../dto/suggest-amenities.dto';
import {
  acceptPhotoFindings,
  AmenitySuggestion,
  mergeSuggestions,
  PHOTO_DETECTABLE,
  suggestFromText,
} from './amenity-suggester';

/**
 * NOT_REQUESTED: không gửi ảnh nào hợp lệ; DONE: mô hình đã đọc ảnh; UNAVAILABLE: mô hình không phản hồi,
 * kết quả chỉ dựa trên mô tả.
 */
export type PhotoScanStatus = 'NOT_REQUESTED' | 'DONE' | 'UNAVAILABLE';

export interface AmenitySuggestionResult {
  suggestions: AmenitySuggestion[];
  photoScan: PhotoScanStatus;
}

const MAX_PHOTOS = 4;
const FETCH_TIMEOUT_MS = 5000;
const VISION_TIMEOUT_MS = 15000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const CATALOGUE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class AmenitySuggestionService {
  private readonly logger = new Logger(AmenitySuggestionService.name);
  private catalogue?: { names: string[]; loadedAt: number };

  constructor(
    private readonly prisma: PrismaService,
    private readonly circuitBreaker: CircuitBreakerService,
    private readonly config: ConfigService,
  ) {}

  async suggest(dto: SuggestAmenitiesDto): Promise<AmenitySuggestionResult> {
    const catalogue = await this.loadCatalogue();
    const selected = dto.selected ?? [];
    const fromText = suggestFromText(`${dto.title ?? ''}. ${dto.description ?? ''}`, catalogue, selected);

    const urls = (dto.imageUrls ?? []).filter((url) => this.isOwnUpload(url)).slice(0, MAX_PHOTOS);
    if (urls.length === 0) return { suggestions: fromText, photoScan: 'NOT_REQUESTED' };

    const findings = await this.scanPhotos(urls, catalogue);
    if (findings === undefined) return { suggestions: fromText, photoScan: 'UNAVAILABLE' };
    return {
      suggestions: mergeSuggestions(fromText, acceptPhotoFindings(findings, catalogue, selected)),
      photoScan: 'DONE',
    };
  }

  private async loadCatalogue(): Promise<string[]> {
    if (this.catalogue && Date.now() - this.catalogue.loadedAt < CATALOGUE_TTL_MS) return this.catalogue.names;
    const rows = await this.prisma.amenity.findMany({ where: { status: AmenityStatus.ACTIVE }, select: { name: true } });
    this.catalogue = { names: rows.map((row) => row.name), loadedAt: Date.now() };
    return this.catalogue.names;
  }

  /**
   * Máy chủ chỉ tải ảnh từ kho ảnh của chính hệ thống. Không tải địa chỉ tùy ý do trình duyệt gửi lên,
   * để điểm cuối này không bị lợi dụng làm cầu nối truy cập mạng nội bộ.
   */
  private isOwnUpload(url: string): boolean {
    const cloudName = this.config.get<string>('app.cloudinary.cloudName') || process.env.CLOUDINARY_CLOUD_NAME;
    if (!cloudName) return false;
    try {
      const parsed = new URL(url);
      return (
        parsed.protocol === 'https:' &&
        parsed.hostname === 'res.cloudinary.com' &&
        parsed.pathname.startsWith(`/${cloudName}/image/upload/`)
      );
    } catch {
      return false;
    }
  }

  /** Trả về `undefined` khi không đọc được ảnh (mô hình lỗi, hết thời gian, không tải được ảnh). */
  private async scanPhotos(urls: string[], catalogue: string[]): Promise<unknown[] | undefined> {
    const provider = this.circuitBreaker.getActiveProvider();
    // Nhà cung cấp dự phòng không phải mô hình thật: không dùng kết quả của nó
    if (provider.isFallback || !provider.generateVisionJson) return undefined;

    const parts = (await Promise.all(urls.map((url) => this.fetchPhoto(url)))).filter(
      (part): part is InlineImagePart => part !== null,
    );
    if (parts.length === 0) return undefined;

    const candidates = PHOTO_DETECTABLE.filter((name) => catalogue.includes(name));
    const prompt = [
      'Đây là ảnh của một phòng cho thuê. Hãy xác định những tiện ích NHÌN THẤY RÕ trong ảnh.',
      'Chỉ được chọn trong danh sách sau, ghi đúng nguyên văn tên:',
      ...candidates.map((name) => `- ${name}`),
      '',
      'Quy tắc:',
      '- Chỉ nêu tiện ích bạn thấy trực tiếp trong ảnh. Không suy đoán từ kiểu phòng, không nêu thứ không có trong ảnh.',
      '- "Vệ sinh khép kín" chỉ chọn khi ảnh cho thấy nhà vệ sinh nằm trong phòng.',
      '- "Máy giặt riêng" chỉ chọn khi máy giặt nằm trong phòng.',
      '- Không chắc thì bỏ qua.',
      '',
      'Trả về JSON đúng dạng:',
      '{"amenities":[{"name":"<tên trong danh sách>","confidence":0.0-1.0,"seen":"<mô tả ngắn dưới 15 từ điều bạn thấy>"}]}',
    ].join('\n');

    try {
      const answer = await provider.generateVisionJson<{ amenities?: unknown[] }>(prompt, parts, {
        timeoutMs: VISION_TIMEOUT_MS,
        temperature: 0,
        maxOutputTokens: 600,
      });
      return Array.isArray(answer?.amenities) ? answer.amenities : [];
    } catch (error: any) {
      // Không ghi nhận vào bộ ngắt mạch dùng chung: một gợi ý phụ lỗi không được làm kiểm duyệt chuyển sang dự phòng
      this.logger.warn(`Amenity photo scan failed: ${error?.message}`);
      return undefined;
    }
  }

  private async fetchPhoto(url: string): Promise<InlineImagePart | null> {
    // Ảnh thu nhỏ đủ để nhận ra đồ vật và nhẹ hơn nhiều so với ảnh gốc
    const resized = url.replace('/image/upload/', '/image/upload/w_768,c_limit,q_auto,f_jpg/');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(resized, { signal: controller.signal, redirect: 'error' });
      if (!response.ok) return null;
      const mimeType = response.headers.get('content-type') || 'image/jpeg';
      if (!mimeType.startsWith('image/')) return null;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) return null;
      return { data: buffer.toString('base64'), mimeType };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}

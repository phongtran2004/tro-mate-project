import { Injectable, Logger } from '@nestjs/common';
import { CircuitBreakerService } from '../core/circuit-breaker.service';

export interface ModerationInput {
  title: string;
  description: string;
  rentalPrice: number;
  deposit?: number;
  area?: number;
  province?: string;
  district?: string;
  address?: string;
  images?: { imageUrl: string }[];
  posterPhone?: string;
}

export interface ModerationResult {
  trustScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  flags: string[];
  summary: string;
  autoReject: boolean;
  rejectionReason: string | null;
}

// ══════════════════════════════════════════════════════════════════
//  TASK 2: BỘ TỪ KHÓA & QUY TẮC NHẬN DIỆN VI PHẠM (VIETNAMESE RULES)
// ══════════════════════════════════════════════════════════════════

// Từ ngữ khiêu dâm, 18+, mại dâm trá hình
const SENSITIVE_KEYWORDS = [
  'gái gọi', 'gái bao', 'gái dịch vụ', 'gái xinh phục vụ', 'gái tươi mát', 'bao gái',
  'tuyển gái', 'bán dâm', 'massage a-z', 'matxa kích dục', 'tình một đêm',
  'sugar baby', 'sugar daddy', 'bao nuôi kín đáo', 'bao nuôi', 'tìm bạn tình', 'chat sex',
  'khiêu dâm', 'lộ clip', 'phim sex', 'sex tour', 'kích dục', 'dâm đãng',
];

// Lừa đảo cọc, đa cấp, tín dụng đen, cờ bạc
const FRAUD_KEYWORDS = [
  'việc nhẹ lương cao', 'tài xỉu', 'lô đề online', 'đánh bạc', 'cá độ bóng đá',
  'vay tiền nhanh', 'bốc bát họ', 'vay nóng không thế chấp', 'giải ngân trong ngày',
  'nhận cọc giữ phòng qua thẻ cào', 'chuyển khoản cọc trước không cần xem phòng',
  'hoa hồng 50%', 'đầu tư sinh lời khủng',
];

// Từ ngữ thô tục, xúc phạm
const PROFANITY_KEYWORDS = [
  'địt', 'đụ', 'lồn', 'buồi', 'cặc', 'chó đẻ', 'mẹ mày', 'bố mày',
  'dân bắc kỳ', 'dân nam kỳ', 'bọn mọi', 'óc chó', 'thằng ngu',
];

@Injectable()
export class AiModerationService {
  private readonly logger = new Logger(AiModerationService.name);

  constructor(private readonly circuitBreaker: CircuitBreakerService) {}

  /**
   * Pipeline tiền kiểm duyệt AI kết hợp Rule-based Heuristics và LLM
   */
  async moderateListing(input: ModerationInput): Promise<ModerationResult> {
    const textCorpus = `${input.title} ${input.description}`.toLowerCase();
    const flags: string[] = [];
    let detectedSevereReason: string | null = null;

    // ── 1. RULE-BASED SCANNERS (Heuristics 0ms) ───────────────────
    
    // a. Quét từ ngữ nhạy cảm / 18+
    for (const kw of SENSITIVE_KEYWORDS) {
      if (textCorpus.includes(kw)) {
        flags.push('SENSITIVE_CONTENT');
        detectedSevereReason = `Nội dung chứa từ ngữ nhạy cảm, không phù hợp môi trường thuê trọ (${kw})`;
        break;
      }
    }

    // b. Quét lừa đảo / cờ bạc / đa cấp
    for (const kw of FRAUD_KEYWORDS) {
      if (textCorpus.includes(kw)) {
        flags.push('FRAUD_SCAM');
        detectedSevereReason = `Phát hiện dấu hiệu lừa đảo, cờ bạc hoặc tài chính đáng ngờ (${kw})`;
        break;
      }
    }

    // c. Quét từ ngữ thô tục, xúc phạm
    for (const kw of PROFANITY_KEYWORDS) {
      if (textCorpus.includes(kw)) {
        flags.push('PROFANITY');
        detectedSevereReason = `Nội dung chứa từ ngữ thiếu văn hóa hoặc xúc phạm (${kw})`;
        break;
      }
    }

    // d. Kiểm tra giá bất thường (Giá < 200k hoặc > 100 triệu)
    const price = Number(input.rentalPrice) || 0;
    if (price > 0 && price < 200_000) {
      flags.push('PRICE_ANOMALY_TOO_LOW');
    } else if (price > 100_000_000) {
      flags.push('PRICE_ANOMALY_TOO_HIGH');
    }

    // e. Kiểm tra diện tích bất thường (Dưới 5m2 hoặc trên 500m2)
    if (input.area !== undefined && input.area !== null) {
      const area = Number(input.area);
      if (area > 0 && area < 5) {
        flags.push('AREA_TOO_SMALL');
      } else if (area > 500) {
        flags.push('AREA_TOO_LARGE');
      }
    }

    // f. Kiểm tra chất lượng mô tả
    if (!input.description || input.description.trim().length < 25) {
      flags.push('CONTENT_TOO_SHORT');
    }

    // g. Kiểm tra hình ảnh
    if (!input.images || input.images.length === 0) {
      flags.push('NO_IMAGES');
    }

    // ── 2. XỬ LÝ VI PHẠM RÕ RÀNG (AUTO-REJECT NGAY LẬP TỨC) ─────────
    if (detectedSevereReason) {
      this.logger.warn(`🚨 [AI Moderation] Auto-rejected listing "${input.title}": ${detectedSevereReason}`);
      return {
        trustScore: 15,
        riskLevel: 'CRITICAL',
        flags,
        summary: `Hệ thống tự động từ chối do vi phạm tiêu chuẩn cộng đồng: ${detectedSevereReason}`,
        autoReject: true,
        rejectionReason: detectedSevereReason,
      };
    }

    // ── 3. AI PHÂN TÍCH NGỮ NGHĨA (GEMINI CIRCUIT BREAKER) ──────────
    try {
      const aiResult = await this.circuitBreaker.executeWithFallback(
        async (provider) => {
          const prompt = `Bạn là Trợ lý AI kiểm duyệt bài đăng phòng trọ chuyên nghiệp của nền tảng Trọ Mate.
Hãy đánh giá bài đăng sau và trả về đúng định dạng JSON:

Thông tin bài đăng:
- Tiêu đề: "${input.title}"
- Mô tả: "${input.description.slice(0, 500)}"
- Giá thuê: ${price.toLocaleString('vi-VN')} đ/tháng
- Diện tích: ${input.area || 'Không rõ'} m²
- Địa chỉ: ${input.address || ''}, Quận ${input.district || ''}, Tỉnh ${input.province || ''}
- Số lượng ảnh: ${input.images?.length || 0}
- Các cờ vi phạm nghi vấn sơ bộ đã ghi nhận: ${flags.join(', ') || 'Không có'}

Quy chuẩn đánh giá:
1. trustScore (số nguyên từ 0 đến 100):
   - 85-100: Bài viết chuẩn mực, mô tả chi tiết, giá hợp lý, thông tin minh bạch.
   - 50-84: Thiếu 1 vài thông tin hoặc có nghi vấn nhẹ.
   - Dưới 50: Có từ ngữ đáng ngờ hoặc giá quá phi lý.
2. riskLevel: 'LOW' (an toàn), 'MEDIUM' (cần chú ý), 'HIGH' (nghi ngờ vi phạm)
3. summary: Viết 1-2 câu ngắn gọn (dưới 45 từ) tóm tắt nhận định để Admin đọc duyệt nhanh trong 2 giây.

BẮT BUỘC chỉ trả về JSON có cấu trúc sau:
{
  "trustScore": 90,
  "riskLevel": "LOW",
  "summary": "Mô tả đầy đủ tiện ích, mức giá phù hợp với khu vực. Không phát hiện vi phạm."
}`;

          return await provider.generateJson<{
            trustScore: number;
            riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
            summary: string;
          }>(prompt);
        },
        async () => {
          // Deterministic Fallback khi AI bận hoặc chưa cấu hình API Key
          return this.generateDeterministicReview(input, flags);
        },
      );

      // Tính toán kết hợp điểm và cờ
      const trustScore = Math.min(100, Math.max(10, aiResult.trustScore || 85));
      const riskLevel = aiResult.riskLevel || (trustScore >= 80 ? 'LOW' : trustScore >= 50 ? 'MEDIUM' : 'HIGH');
      const summary = aiResult.summary || 'Thông tin phòng trọ hợp lệ, sẵn sàng duyệt.';

      // AI quyết định chặn tự động nếu phân tích ngữ nghĩa phát hiện vi phạm nghiêm trọng (TrustScore < 35 và Risk HIGH)
      const isAiHighRisk = trustScore < 35 && riskLevel === 'HIGH';
      const autoReject = isAiHighRisk;
      const rejectionReason = autoReject
        ? `Mô hình AI phát hiện nội dung tiềm ẩn rủi ro lừa đảo hoặc vi phạm tiêu chuẩn: ${summary}`
        : null;

      return {
        trustScore,
        riskLevel,
        flags,
        summary,
        autoReject,
        rejectionReason,
      };
    } catch (err: any) {
      this.logger.warn(`AI moderation failed fallback to rules: ${err.message}`);
      const fallback = this.generateDeterministicReview(input, flags);
      return {
        ...fallback,
        flags,
        autoReject: false,
        rejectionReason: null,
      };
    }
  }

  /**
   * Thuật toán dự phòng tính điểm tin cậy khi AI không phản hồi
   */
  private generateDeterministicReview(input: ModerationInput, flags: string[]) {
    let score = 95;
    const summaryParts: string[] = [];

    if (flags.includes('NO_IMAGES')) {
      score -= 25;
      summaryParts.push('Chưa có hình ảnh phòng trọ');
    }
    if (flags.includes('PRICE_ANOMALY_TOO_LOW')) {
      score -= 30;
      summaryParts.push('Giá thuê bất thường thấp (< 200k)');
    }
    if (flags.includes('PRICE_ANOMALY_TOO_HIGH')) {
      score -= 20;
      summaryParts.push('Giá thuê quá cao (> 100tr)');
    }
    if (flags.includes('CONTENT_TOO_SHORT')) {
      score -= 15;
      summaryParts.push('Mô tả quá ngắn');
    }
    if (flags.includes('AREA_TOO_SMALL')) {
      score -= 20;
      summaryParts.push('Diện tích dưới 5m²');
    }

    const trustScore = Math.max(20, Math.min(100, score));
    const riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' =
      trustScore >= 80 ? 'LOW' : trustScore >= 50 ? 'MEDIUM' : 'HIGH';

    const summary = summaryParts.length > 0
      ? `Cần lưu ý: ${summaryParts.join(', ')}.`
      : 'Thông tin phòng trọ cơ bản đầy đủ, giá và mô tả rõ ràng, an toàn phê duyệt.';

    return {
      trustScore,
      riskLevel,
      summary,
    };
  }
}

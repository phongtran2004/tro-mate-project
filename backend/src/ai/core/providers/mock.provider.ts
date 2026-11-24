import { Injectable, Logger } from '@nestjs/common';
import { ILlmProvider, LlmCallOptions } from '../interfaces/llm-provider.interface';
import { RESTRICTED_PHRASES } from '../../constants/moderation-rules.data';

@Injectable()
export class MockLlmProvider implements ILlmProvider {
  readonly name = 'MockLlmProvider';
  readonly isFallback = true;
  private readonly logger = new Logger(MockLlmProvider.name);

  isAvailable(): boolean {
    return true;
  }

  async generateText(prompt: string, _options?: LlmCallOptions): Promise<string> {
    this.logger.debug(`[Mock] Generating text for prompt: ${prompt.slice(0, 80)}...`);
    const lower = prompt.toLowerCase();

    if (
      lower.includes('hợp đồng') ||
      lower.includes('cọc') ||
      lower.includes('lừa đảo') ||
      lower.includes('pháp lý') ||
      lower.includes('lưu ý')
    ) {
      return `Chào bạn! Để thuê trọ an toàn và tránh rủi ro về tiền cọc, Trọ Mate khuyên bạn nên lưu ý:
1. 📝 Hợp đồng thuê phòng: Luôn có văn bản ký kết giữa hai bên, ghi rõ thời hạn thuê, giá thuê cố định và mức tiền cọc.
2. ⚡ Chi phí dịch vụ: Thống nhất đơn giá điện (theo công tơ riêng), nước, rác, wifi và gửi xe trước khi đặt bút ký.
3. 🔑 Điều kiện hoàn cọc: Quy định rõ thời gian báo trước (thường 30 ngày) khi chuyển đi để được nhận lại 100% tiền cọc.
4. 📷 Hiện trạng phòng: Chụp ảnh hiện trạng nội thất, tường, khóa cửa ngay khi nhận phòng làm căn cứ bàn giao sau này.`;
    }

    if (lower.includes('ở ghép') || lower.includes('bạn cùng phòng') || lower.includes('tìm bạn')) {
      return `Chào bạn! Để tìm bạn ở ghép phù hợp và sinh hoạt hòa hợp, bạn nên:
1. Thống nhất trước lịch sinh hoạt, giờ giấc đi lại và nội quy dẫn bạn về phòng.
2. Minh bạch cách chia sẻ tiền thuê, tiền điện nước và đồ dùng chung.
3. Báo với chủ nhà để đăng ký tạm trú đúng quy định pháp luật.`;
    }

    return `[Trọ Mate AI]: Hệ thống đã phân tích các tiêu chí của bạn và đề xuất các phòng trọ phù hợp nhất bên dưới. Vị trí an ninh, giờ giấc tự do và pháp lý minh bạch.`;
  }

  async generateJson<T>(prompt: string, _schema?: any, _options?: LlmCallOptions): Promise<T> {
    this.logger.debug(`[Mock] Generating JSON for prompt: ${prompt.slice(0, 80)}...`);

    // Detect if this is moderation review
    if (prompt.includes('trustScore') || prompt.includes('kiểm duyệt bài đăng')) {
      const listingSectionMatch = prompt.match(/Thông tin bài đăng:([\s\S]*?)TIÊU CHUẨN KIỂM DUYỆT/i);
      const contentToScan = (listingSectionMatch ? listingSectionMatch[1] : prompt).toLowerCase();
      const hasViolation = RESTRICTED_PHRASES.some(term => contentToScan.includes(term.toLowerCase()));
      if (hasViolation) {
        return {
          trustScore: 10,
          riskLevel: 'HIGH',
          summary: 'Phát hiện nội dung chứa từ ngữ nhạy cảm / khiêu dâm hoặc lừa đảo cọc tiền.',
        } as unknown as T;
      }
      return {
        trustScore: 88,
        riskLevel: 'LOW',
        summary: 'Mô tả chi tiết, giá thuê và diện tích hợp lý. Không phát hiện vi phạm.',
      } as unknown as T;
    }

    // Detect if this is listing generation
    if (prompt.includes('tiêu đề') || prompt.includes('mô tả') || prompt.includes('title')) {
      return {
        title: 'Phòng trọ cao cấp khép kín full nội thất, giờ giấc tự do',
        description: `✨ PHÒNG TRỌ CAO CẤP - TIỆN NGHI ĐẦY ĐỦ - GIỜ GIẤC TỰ DO\n\n📍 Vị trí: Khu vực an ninh, gần các trường đại học và trục đường chính di chuyển thuận tiện.\n\n🛋 Tiện nghi sẵn có:\n- Điều hòa, bình nóng lạnh, tủ lạnh, giường nệm cao cấp.\n- Vệ sinh khép kín sạch sẽ, có ban công thoáng mát.\n- Khóa vân tay an toàn, camera 24/7.\n\n⚡ Chi phí sinh hoạt minh bạch theo đồng hồ riêng.\n📞 Liên hệ xem phòng ngay hôm nay để nhận ưu đãi cọc!`,
      } as unknown as T;
    }

    return {
      success: true,
      message: 'Mock response generated successfully',
    } as unknown as T;
  }

  async generateVisionJson<T>(
    prompt: string,
    _images: { data: string; mimeType: string }[],
    _options?: LlmCallOptions,
  ): Promise<T> {
    this.logger.debug(`[Mock] Generating Vision JSON for prompt: ${prompt.slice(0, 80)}...`);
    return {
      isViolation: false,
      violationType: 'NONE',
      reason: '',
      confidence: 1.0,
    } as unknown as T;
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: LlmCallOptions,
  ): Promise<string> {
    this.logger.debug(`[Mock] Streaming text for prompt: ${prompt.slice(0, 80)}...`);
    const mockReply =
      'Xin chào bạn! Mình là Trợ lý AI Trọ Mate. Dưới đây là các gợi ý phòng trọ thực tế phù hợp nhất với yêu cầu của bạn trên hệ thống Trọ Mate:';

    const words = mockReply.split(' ');
    let full = '';

    for (const word of words) {
      if (options?.abortSignal?.aborted) break;
      const part = word + ' ';
      full += part;
      onChunk(part);
      await new Promise((r) => setTimeout(r, 40));
    }

    return full;
  }
}

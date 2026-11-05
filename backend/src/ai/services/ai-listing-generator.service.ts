import { Injectable, Logger } from '@nestjs/common';
import { CircuitBreakerService } from '../core/circuit-breaker.service';
import { GenerateListingContentDto, GeneratedListingContentResponse } from '../dto/generate-listing-content.dto';

@Injectable()
export class AiListingGeneratorService {
  private readonly logger = new Logger(AiListingGeneratorService.name);

  constructor(private readonly circuitBreaker: CircuitBreakerService) {}

  private formatPrice(val?: string | number): string {
    if (!val) return 'Thỏa thuận';
    const rawStr = String(val).trim();
    if (rawStr.toLowerCase().includes('thỏa thuận') || rawStr.toLowerCase().includes('triệu')) {
      return rawStr;
    }
    const cleanNum = Number(rawStr.replace(/[^0-9]/g, ''));
    if (!isNaN(cleanNum) && cleanNum > 1000) {
      return `${cleanNum.toLocaleString('vi-VN')} đ/tháng`;
    }
    return rawStr;
  }

  async generateContent(dto: GenerateListingContentDto): Promise<GeneratedListingContentResponse> {
    const style = dto.style || 'all';
    const amenitiesText = dto.amenities && dto.amenities.length > 0 ? dto.amenities.join(', ') : 'Cơ bản đầy đủ';
    const priceText = this.formatPrice(dto.price);
    const areaText = dto.area ? `${dto.area} m²` : 'Tiêu chuẩn';

    // BATCH MODE: Sinh đồng thời cả 2 phong cách trong 1 lượt gọi duy nhất (Tiết kiệm 50% thời gian & API quota)
    if (style === 'all') {
      const systemInstruction = `Bạn là chuyên gia marketing bất động sản cho thuê hàng đầu Việt Nam trên nền tảng Trọ Mate.
Nhiệm vụ của bạn là viết đồng thời 2 phong cách tin đăng cho phòng trọ:
1. "professional": Lịch sự, chuyên nghiệp, uy tín, minh bạch về chi phí và an ninh. Phù hợp người đi làm, gia đình trẻ.
2. "youthful": Trẻ trung, thân thiện, dùng emoji sinh động, làm nổi bật không gian sống, tự do giờ giấc, gần trường ĐH. Phù hợp sinh viên và Gen Z.

Định dạng đầu ra BẮT BUỘC là JSON thuần túy có đúng 2 trường:
{
  "professional": {
    "title": "Tiêu đề chuyên nghiệp dưới 90 ký tự",
    "description": "Nội dung mô tả chi tiết, dùng gạch đầu dòng rõ ràng"
  },
  "youthful": {
    "title": "Tiêu đề trẻ trung giật tít thu hút dưới 90 ký tự",
    "description": "Nội dung sinh động, nhiều emoji, gần gũi"
  }
}
KHÔNG được thêm bất kỳ lời dẫn hay markdown ticks ngoài JSON.`;

      const prompt = `Hãy viết tin đăng cho phòng trọ với các thông số sau:
- Địa chỉ: ${dto.address}
- Diện tích: ${areaText}
- Giá thuê: ${priceText}
- Loại phòng: ${dto.roomType || 'Phòng trọ / Căn hộ dịch vụ'}
- Danh sách tiện ích có sẵn: ${amenitiesText}

Yêu cầu: Viết súc tích, hấp dẫn, mỗi bài mô tả từ 120-220 từ. Viết đầy đủ cả 2 phong cách 'professional' và 'youthful' theo định dạng JSON yêu cầu.`;

      return this.circuitBreaker.executeWithFallback(
        async (provider) => {
          this.logger.log(`⚡ Batch generating listing content (both styles) using [${provider.name}]`);
          const jsonResult = await provider.generateJson<{
            professional: { title: string; description: string };
            youthful: { title: string; description: string };
          }>(prompt, null, {
            systemInstruction,
            temperature: 0.7,
            maxOutputTokens: 1200,
            timeoutMs: 25000,
          });

          const prof = jsonResult.professional || this.generateDeterministicFallback(dto, 'professional');
          const youth = jsonResult.youthful || this.generateDeterministicFallback(dto, 'youthful');

          return {
            title: prof.title,
            description: prof.description,
            style: 'all',
            provider: provider.name,
            variations: {
              professional: prof,
              youthful: youth,
            },
          };
        },
        async () => {
          this.logger.warn('⚡ Using deterministic fallback template for batch listing content');
          const prof = this.generateDeterministicFallback(dto, 'professional');
          const youth = this.generateDeterministicFallback(dto, 'youthful');
          return {
            title: prof.title,
            description: prof.description,
            style: 'all',
            provider: 'DeterministicFallback',
            variations: {
              professional: prof,
              youthful: youth,
            },
          };
        },
      );
    }

    // SINGLE STYLE MODE
    const systemInstruction = `Bạn là chuyên gia marketing bất động sản cho thuê hàng đầu tại Việt Nam trên nền tảng Trọ Mate.
Nhiệm vụ của bạn là viết Tiêu đề (chuẩn SEO, giật tít thu hút người thuê thật) và Bài viết mô tả phòng trọ chi tiết, chuyên nghiệp.
Quy định định dạng: BẮT BUỘC trả về định dạng JSON thuần có đúng 2 trường:
{
  "title": "Tiêu đề bài đăng hấp dẫn dưới 90 ký tự",
  "description": "Nội dung bài viết chi tiết, có phân đoạn, dùng gạch đầu dòng rõ ràng"
}
KHÔNG được thêm bất kỳ lời dẫn hay markdown ticks ngoài JSON.`;

    const styleInstructions = {
      professional: 'Phong cách: Lịch sự, chuyên nghiệp, uy tín, minh bạch về chi phí và an ninh. Phù hợp người đi làm, gia đình trẻ hoặc căn hộ cao cấp.',
      youthful: 'Phong cách: Trẻ trung, thân thiện, dùng emoji sinh động, làm nổi bật không gian sống, tự do giờ giấc, gần trường học. Phù hợp sinh viên và Gen Z.',
    }[style] || 'Phong cách: Lịch sự, chuyên nghiệp, uy tín.';

    const prompt = `Hãy viết tin đăng cho phòng trọ với các thông số sau:
- Địa chỉ: ${dto.address}
- Diện tích: ${areaText}
- Giá thuê: ${priceText}
- Loại phòng: ${dto.roomType || 'Phòng trọ / Căn hộ dịch vụ'}
- Danh sách tiện ích có sẵn: ${amenitiesText}
- ${styleInstructions}

Hãy viết tiêu đề và nội dung mô tả thật hấp dẫn và chân thực.`;

    return this.circuitBreaker.executeWithFallback(
      async (provider) => {
        this.logger.log(`✍️ Generating single listing content using [${provider.name}] (${style})`);
        const jsonResult = await provider.generateJson<{ title: string; description: string }>(prompt, null, {
          systemInstruction,
          temperature: 0.7,
        });

        return {
          title: jsonResult.title || 'Cho thuê phòng trọ tiện nghi, vị trí đắc địa',
          description: jsonResult.description || 'Phòng trọ sạch sẽ, thoáng mát, đầy đủ tiện nghi sinh hoạt.',
          style,
          provider: provider.name,
        };
      },
      async () => {
        this.logger.warn('⚡ Using deterministic fallback template for listing content');
        return this.generateDeterministicFallback(dto, style);
      },
    );
  }

  private generateDeterministicFallback(
    dto: GenerateListingContentDto,
    style: string,
  ): GeneratedListingContentResponse {
    const amenitiesList = dto.amenities?.length ? dto.amenities.map((a) => `- ${a}`).join('\n') : '- Đầy đủ tiện nghi cơ bản';
    const priceStr = this.formatPrice(dto.price);
    const areaStr = dto.area ? `${dto.area}m²` : 'rộng rãi';

    if (style === 'youthful') {
      return {
        title: `🔥 PHÒNG XINH GIÁ TỐT ${areaStr.toUpperCase()} - ${dto.address.split(',')[0]} - TỰ DO GIỜ GIẤC`,
        description: `✨ BẠN ĐANG TÌM MỘT KHÔNG GIAN SỐNG TRẺ TRUNG, TIỆN NGHI?\n\n📍 Vị trí cực đỉnh: ${dto.address} (Giao thông thuận tiện, tha hồ ăn uống, gần các trường ĐH)\n📐 Diện tích: ${areaStr} cực kỳ thoáng mát.\n💰 Giá thuê siêu hạt dẻ: ${priceStr}\n\n🛋 Tiện nghi sẵn sàng dọn vào ở ngay:\n${amenitiesList}\n\n🔒 An ninh tuyệt đối, khóa vân tay, không chung chủ, giờ giấc thoải mái 24/7.\n📞 Nhanh tay inbox hoặc liên hệ xem phòng kẻo lỡ bạn nhé!`,
        style: 'youthful',
        provider: 'DeterministicFallback',
      };
    }

    return {
      title: `Cho Thuê Phòng Trọ Đầy Đủ Tiện Nghi ${areaStr} - Vị Trí Thuận Tiện Tại ${dto.address.split(',')[0]}`,
      description: `CHO THUÊ PHÒNG TRỌ CAO CẤP, AN NINH, TIỆN NGHI ĐẦY ĐỦ\n\n1. Vị trí và kết nối giao thông:\n- Tọa lạc tại: ${dto.address}\n- Khu dân cư văn minh, đường xá thuận tiện đi lại, gần chợ, siêu thị và các tuyến xe buýt chính.\n\n2. Đặc điểm căn phòng:\n- Diện tích: ${areaStr}, thiết kế vuông vắn, ánh sáng tự nhiên chan hòa.\n- Mức giá cho thuê: ${priceStr}.\n\n3. Danh mục tiện nghi & trang thiết bị:\n${amenitiesList}\n\n4. An ninh và dịch vụ:\n- Khóa cửa hiện đại, camera giám sát 24/24.\n- Đồng hồ điện nước riêng biệt, thanh toán minh bạch hàng tháng.\n\nQuý khách quan tâm vui lòng liên hệ sớm để hẹn lịch xem phòng trực tiếp.`,
      style: 'professional',
      provider: 'DeterministicFallback',
    };
  }
}

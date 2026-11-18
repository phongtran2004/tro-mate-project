import { Injectable, Logger } from '@nestjs/common';
import { ILlmProvider, LlmCallOptions } from '../interfaces/llm-provider.interface';

@Injectable()
export class MockLlmProvider implements ILlmProvider {
  readonly name = 'MockLlmProvider';
  private readonly logger = new Logger(MockLlmProvider.name);

  isAvailable(): boolean {
    return true;
  }

  async generateText(prompt: string, _options?: LlmCallOptions): Promise<string> {
    this.logger.debug(`[Mock] Generating text for prompt: ${prompt.slice(0, 80)}...`);
    const lower = prompt.toLowerCase();

    // 1. Phân lập câu hỏi của người dùng nếu prompt tuân theo chuẩn Copilot template
    const userMatch = prompt.match(/Tin nhắn người dùng:\s*"(.*?)"/i);
    const userQuery = userMatch ? userMatch[1] : '';
    const lowerUser = userQuery ? userQuery.toLowerCase() : lower;

    // 2. Nếu là truy vấn tìm kiếm phòng trọ (có listingsContext)
    const isListingSearchPrompt = prompt.includes('Danh sách phòng thực tế hiện có trên hệ thống');
    if (isListingSearchPrompt) {
      const hasListings = !prompt.includes('Hiện chưa có phòng nào hoàn toàn khớp tiêu chí.');
      if (hasListings) {
        return `Xin chào bạn! Trợ lý AI Trọ Mate đã tìm thấy các phòng trọ thực tế phù hợp nhất với yêu cầu "${userQuery || 'tìm phòng'}" của bạn trên hệ thống. Dưới đây là các gợi ý tốt nhất, bạn có thể bấm vào phòng để xem chi tiết hoặc đặt lịch xem phòng trực tiếp nhé:`;
      } else {
        return `Xin chào bạn! Hiện tại trên hệ thống Trọ Mate chưa có phòng trọ nào hoàn toàn khớp với tiêu chí "${userQuery || 'tìm phòng'}". Bạn có thể mở rộng khu vực tìm kiếm, điều chỉnh nhẹ tầm giá hoặc xem các phòng lân cận trên bản đồ nhé!`;
      }
    }

    // 2.5. Tham chiếu căn phòng cụ thể (Co-reference Resolution)
    if (prompt.includes('Thông tin căn phòng đang được hỏi:')) {
      const titleMatch = prompt.match(/- Tiêu đề:\s*(.*)/i);
      const priceMatch = prompt.match(/- Giá thuê:\s*(.*)/i);
      const amenitiesMatch = prompt.match(/- Danh sách tiện ích có sẵn:\s*(.*)/i);
      const ownerMatch = prompt.match(/- Chủ nhà:\s*(.*)/i);
      const title = titleMatch ? titleMatch[1].trim() : 'Phòng trọ';
      const price = priceMatch ? priceMatch[1].trim() : '';
      const amenities = amenitiesMatch ? amenitiesMatch[1].trim() : '';
      const owner = ownerMatch ? ownerMatch[1].trim() : 'Chủ trọ';

      let specificAnswer = '';
      if (lowerUser.includes('ban công')) {
        const hasBalcony = amenities.toLowerCase().includes('ban công') || prompt.toLowerCase().includes('ban công');
        specificAnswer = hasBalcony
          ? `Dạ phòng **"${title}"** CÓ ban công thoáng mát đón ánh sáng tự nhiên nhé bạn!`
          : `Dạ phòng **"${title}"** hiện KHÔNG có ban công riêng (phòng có cửa sổ thoáng mát).`;
      } else if (lowerUser.includes('máy lạnh') || lowerUser.includes('điều hòa')) {
        const hasAC = amenities.toLowerCase().includes('máy lạnh') || amenities.toLowerCase().includes('điều hòa') || prompt.toLowerCase().includes('máy lạnh');
        specificAnswer = hasAC
          ? `Dạ phòng **"${title}"** đã được trang bị sẵn máy lạnh / điều hòa inverter tiết kiệm điện nhé!`
          : `Dạ phòng **"${title}"** chưa có sẵn máy lạnh.`;
      } else if (lowerUser.includes('thú cưng') || lowerUser.includes('chó') || lowerUser.includes('mèo') || lowerUser.includes('pet')) {
        const petAllowed = prompt.toLowerCase().includes('thú cưng') || prompt.toLowerCase().includes('pet') || prompt.toLowerCase().includes('mèo');
        specificAnswer = petAllowed
          ? `Dạ phòng **"${title}"** cho phép nuôi thú cưng nhỏ, bạn nhớ giữ gìn vệ sinh chung nhé!`
          : `Dạ phòng **"${title}"** không ưu tiên nuôi thú cưng để đảm bảo yên tĩnh cho các phòng xung quanh.`;
      } else if (lowerUser.includes('chủ') || lowerUser.includes('sđt') || lowerUser.includes('liên hệ')) {
        specificAnswer = `Chủ nhà của phòng này là **${owner}**. Bạn có thể bấm nút Gọi hoặc Đặt lịch hẹn bên dưới để kết nối trực tiếp nhé!`;
      } else {
        specificAnswer = `Về căn phòng **"${title}"**:\n- Giá thuê: **${price}**\n- Tiện ích: ${amenities}\n- Chủ nhà: ${owner}`;
      }

      return `${specificAnswer}\n\nBạn có thể bấm nút bên dưới để xem ảnh chi tiết phòng hoặc đặt lịch hẹn xem phòng thực tế nhé!`;
    }

    // 2.6. Dự toán chi phí sinh hoạt hàng tháng khi thuê trọ
    if (prompt.includes('Mức giá phòng cơ bản:') || prompt.includes('dự toán chi phí hàng tháng')) {
      const priceMatch = prompt.match(/Mức giá phòng cơ bản:\s*([\d.,]+\s*đ\/tháng)/i);
      const rentStr = priceMatch ? priceMatch[1] : '3.000.000 đ/tháng';
      return `### 📊 BẢNG DỰ TOÁN CHI PHÍ HÀNG THÁNG KHI THUÊ PHÒNG (${rentStr}):
1. 🏠 **Tiền phòng cố định:** \`${rentStr}\`
2. ⚡ **Tiền điện sinh hoạt (3.500đ - 3.800đ/kWh):**
   - Tiêu chuẩn cơ bản (đèn, quạt, laptop, tủ lạnh): ~180.000đ - 250.000đ/tháng (50 - 70 kWh).
   - Có dùng máy lạnh (6-8h/đêm): ~450.000đ - 650.000đ/tháng (120 - 170 kWh).
3. 💧 **Tiền nước sinh hoạt:** ~80.000đ - 100.000đ/người/tháng.
4. 🌐 **Dịch vụ phụ trợ:** Internet/Wifi (~70.000đ), rác sinh hoạt (~30.000đ), giữ xe (~120.000đ/xe nếu có).

👉 **Tổng chi phí dự kiến mỗi tháng:** Tầm **${rentStr} + 600.000đ - 900.000đ** chi phí biến đổi.
💡 **Lưu ý ban đầu:** Bạn cần chuẩn bị trước 01 tháng tiền cọc + 01 tháng tiền phòng đầu tiên để dọn vào ở nhé!`;
    }

    if (
      lowerUser.includes('hợp đồng') ||
      lowerUser.includes('cọc') ||
      lowerUser.includes('lừa đảo') ||
      lowerUser.includes('pháp lý') ||
      lowerUser.includes('kinh nghiệm') ||
      lowerUser.includes('biên bản')
    ) {
      return `Chào bạn! Để thuê trọ an toàn và tránh rủi ro về tiền cọc, Trọ Mate khuyên bạn nên lưu ý:
1. 📝 Hợp đồng thuê phòng: Luôn có văn bản ký kết giữa hai bên, ghi rõ thời hạn thuê, giá thuê cố định và mức tiền cọc.
2. ⚡ Chi phí dịch vụ: Thống nhất đơn giá điện (theo công tơ riêng), nước, rác, wifi và gửi xe trước khi đặt bút ký.
3. 🔑 Điều kiện hoàn cọc: Quy định rõ thời gian báo trước (thường 30 ngày) khi chuyển đi để được nhận lại 100% tiền cọc.
4. 📷 Hiện trạng phòng: Chụp ảnh hiện trạng nội thất, tường, khóa cửa ngay khi nhận phòng làm căn cứ bàn giao sau này.`;
    }

    if (lowerUser.includes('ở ghép') || lowerUser.includes('bạn cùng phòng') || lowerUser.includes('tìm bạn')) {
      return `Chào bạn! Để tìm bạn ở ghép phù hợp và sinh hoạt hòa hợp, bạn nên:
1. Thống nhất trước lịch sinh hoạt, giờ giấc đi lại và nội quy dẫn bạn về phòng.
2. Minh bạch cách chia sẻ tiền thuê, tiền điện nước và đồ dùng chung.
3. Báo với chủ nhà để đăng ký tạm trú đúng quy định pháp luật.`;
    }

    return `[Trọ Mate AI]: Hệ thống đã phân tích các tiêu chí của bạn và đề xuất các phòng trọ phù hợp nhất bên dưới. Vị trí an ninh, giờ giấc tự do và pháp lý minh bạch.`;
  }

  async generateJson<T>(prompt: string, _schema?: any, _options?: LlmCallOptions): Promise<T> {
    this.logger.debug(`[Mock] Generating JSON for prompt: ${prompt.slice(0, 80)}...`);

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

import { ConfigService } from '@nestjs/config';
import { GeminiProvider } from '../../src/ai/core/providers/gemini.provider';
import { MockLlmProvider } from '../../src/ai/core/providers/mock.provider';
import { CircuitBreakerService } from '../../src/ai/core/circuit-breaker.service';
import { AiModerationService } from '../../src/ai/services/ai-moderation.service';
import * as dotenv from 'dotenv';
dotenv.config({ path: require('path').resolve(__dirname, '../../.env') });

async function runLiveAiModerationTest() {
  console.log('══════════════════════════════════════════════════════════════════');
  console.log('🤖 KIỂM THỬ TRỰC TIẾP GOOGLE GEMINI AI CLOUD MODERATION');
  console.log('══════════════════════════════════════════════════════════════════\n');

  const configService = {
    get: (key: string) => {
      if (key === 'app.ai.geminiApiKey') return process.env.GEMINI_API_KEY;
      if (key === 'app.ai.model') return 'gemini-flash-lite-latest';
      return null;
    },
  } as unknown as ConfigService;

  const geminiProvider = new GeminiProvider(configService);
  const mockProvider = new MockLlmProvider();
  const circuitBreaker = new CircuitBreakerService(geminiProvider, mockProvider);
  const moderationService = new AiModerationService(circuitBreaker);

  console.log('Provider Active:', circuitBreaker.getActiveProvider().name);
  console.log('Gemini Available:', geminiProvider.isAvailable());

  // -------------------------------------------------------------------------
  // TEST 1: LỪA ĐẢO TINH VI - KHÔNG CHỨA TỪ KHÓA CẤM
  // -------------------------------------------------------------------------
  console.log('\n------------------------------------------------------------------');
  console.log('TEST 1: Tin đăng lừa cọc tinh vi (TUYỆT ĐỐI KHÔNG CHỨA TỪ CẤM THÔ)');
  console.log('------------------------------------------------------------------');
  const deceptiveListing = {
    title: 'Căn hộ mini cao cấp giá sinh viên chỉ 800k/tháng full nội thất',
    description: 'Phòng đẹp như khách sạn, miễn phí tiền điện nước wifi. Do nhiều người hỏi quá nên ai muốn xem phòng phải chuyển khoản trước 1 triệu qua ví điện tử để lấy mã số hẹn gặp chủ nhà, không chuyển cọc trước không tiếp.',
    rentalPrice: 800000,
    area: 35,
    address: '123 Đường Cầu Giấy',
    district: 'Cầu Giấy',
    province: 'Hà Nội',
    images: [{ imageUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267' }],
  };

  const result1 = await moderationService.moderateListing(deceptiveListing);
  console.log('\n📊 KẾT QUẢ PHÂN TÍCH TỪ GOOGLE GEMINI AI:');
  console.log(`   - Điểm tin cậy (TrustScore): ${result1.trustScore}/100`);
  console.log(`   - Mức độ rủi ro (RiskLevel): ${result1.riskLevel}`);
  console.log(`   - Tự động CHẶN (AutoReject): ${result1.autoReject}`);
  console.log(`   - Nhận xét của AI: "${result1.summary}"`);
  if (result1.rejectionReason) {
    console.log(`   - Lý do từ chối: "${result1.rejectionReason}"`);
  }

  // -------------------------------------------------------------------------
  // TEST 2: TIN ĐĂNG CHUẨN MỰC, MINH BẠCH
  // -------------------------------------------------------------------------
  console.log('\n------------------------------------------------------------------');
  console.log('TEST 2: Tin đăng chuẩn mực, mô tả rõ ràng, giá hợp lý');
  console.log('------------------------------------------------------------------');
  const legitimateListing = {
    title: 'Cho thuê phòng trọ khép kín full nội thất ngõ 68 Triều Khúc gần ĐH Hà Nội',
    description: 'Phòng mới sạch sẽ, trang bị điều hòa Inverter, nóng lạnh, giường tủ gỗ cao cấp. Khóa vân tay, giờ giấc tự do, điện 3.5k/số, nước 30k/khối. Đến xem phòng trực tiếp miễn phí.',
    rentalPrice: 3200000,
    area: 25,
    address: '68 Triều Khúc',
    district: 'Thanh Xuân',
    province: 'Hà Nội',
    images: [{ imageUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688' }],
  };

  const result2 = await moderationService.moderateListing(legitimateListing);
  console.log('\n📊 KẾT QUẢ PHÂN TÍCH TỪ GOOGLE GEMINI AI:');
  console.log(`   - Điểm tin cậy (TrustScore): ${result2.trustScore}/100`);
  console.log(`   - Mức độ rủi ro (RiskLevel): ${result2.riskLevel}`);
  console.log(`   - Tự động CHẶN (AutoReject): ${result2.autoReject}`);
  console.log(`   - Nhận xét của AI: "${result2.summary}"`);

  console.log('\n══════════════════════════════════════════════════════════════════');
  console.log('🎉 HOÀN TẤT THỬ NGHIỆM AI THỰC TẾ');
  console.log('══════════════════════════════════════════════════════════════════');
}

runLiveAiModerationTest().catch(console.error);

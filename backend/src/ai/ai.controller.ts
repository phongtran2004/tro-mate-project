import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { Public } from '../auth/decorators/public.decorator';
import { AiListingGeneratorService } from './services/ai-listing-generator.service';
import { AiCopilotService } from './services/ai-copilot.service';
import { CircuitBreakerService } from './core/circuit-breaker.service';
import { GenerateListingContentDto } from './dto/generate-listing-content.dto';
import { CopilotChatDto } from './dto/copilot-chat.dto';

@ApiTags('AI - Trí Tuệ Nhân Tạo')
@Throttle({ default: { limit: 60, ttl: 60000 } })
@Controller('ai')
export class AiController {
  constructor(
    private readonly listingGenerator: AiListingGeneratorService,
    private readonly copilotService: AiCopilotService,
    private readonly circuitBreaker: CircuitBreakerService,
    private readonly jwtService: JwtService,
  ) {}

  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Kiểm tra trạng thái sức khỏe của Module AI' })
  getStatus() {
    const activeProvider = this.circuitBreaker.getActiveProvider();
    return {
      activeProvider: activeProvider.name,
      available: activeProvider.isAvailable(),
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Post('generate-listing-content')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tự động tạo Tiêu đề và Mô tả tin đăng cho Chủ trọ' })
  @ApiResponse({ status: 200, description: 'Tạo nội dung thành công' })
  async generateListingContent(@Body() dto: GenerateListingContentDto) {
    return this.listingGenerator.generateContent(dto);
  }

  @Public()
  @Post('copilot/chat')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trò chuyện và tìm phòng thông minh cùng Trợ lý AI Trọ Mate' })
  @ApiResponse({ status: 200, description: 'Phản hồi từ AI Copilot kèm gợi ý phòng thực tế' })
  async copilotChat(@Body() dto: CopilotChatDto, @Req() req: Request) {
    const abortController = new AbortController();

    // Lắng nghe khi client tắt kết nối / hủy request
    req.on('close', () => {
      abortController.abort();
    });

    const userId = this.resolveOptionalUserId(req);

    return this.copilotService.chat(dto, abortController.signal, userId);
  }

  /**
   * Xác thực tùy chọn cho endpoint công khai: chỉ nhận diện người dùng khi access token có chữ ký
   * hợp lệ và còn hạn. Token sai, hết hạn hoặc tự chế đều được coi là khách vãng lai, nên không ai
   * có thể mạo danh người khác để hỏi thông tin cá nhân (số dư ví, lịch hẹn).
   */
  private resolveOptionalUserId(req: Request): string | undefined {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
    try {
      const payload = this.jwtService.verify<{ sub?: string }>(
        authHeader.substring(7),
      );
      return typeof payload?.sub === 'string' ? payload.sub : undefined;
    } catch {
      return undefined;
    }
  }
}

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
import { OptionalUserResolver } from '../auth/services/optional-user.resolver';
import { readVisitorId } from '../discovery/tracking/actor';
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
    private readonly optionalUser: OptionalUserResolver,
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

    const userId = this.optionalUser.resolveUserId(req);

    return this.copilotService.chat(dto, {
      userId,
      visitorId: readVisitorId(req),
      abortSignal: abortController.signal,
    });
  }
}

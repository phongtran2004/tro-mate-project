import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { DiscoveryModule } from '../discovery/discovery.module';
import { AiController } from './ai.controller';
import { AmenitySuggestionService } from './amenity/amenity-suggestion.service';
import { ListingQaService } from './listing-qa/listing-qa.service';
import { ConversationStore } from './copilot/conversation-store';
import { COPILOT_BREAKER, CopilotLlmService } from './copilot/copilot-llm.service';
import { CopilotOrchestrator } from './copilot/copilot-orchestrator.service';
import { CircuitBreakerService } from './core/circuit-breaker.service';
import { GeminiProvider } from './core/providers/gemini.provider';
import { MockLlmProvider } from './core/providers/mock.provider';
import { AiCopilotService } from './services/ai-copilot.service';
import { AiListingGeneratorService } from './services/ai-listing-generator.service';
import { AiModerationService } from './services/ai-moderation.service';

@Module({
  imports: [ConfigModule, AuthModule, DiscoveryModule],
  controllers: [AiController],
  providers: [
    GeminiProvider,
    MockLlmProvider,
    CircuitBreakerService,
    {
      // Bộ ngắt mạch riêng cho trợ lý, tách khỏi bộ dùng cho kiểm duyệt và viết tin
      provide: COPILOT_BREAKER,
      useFactory: (gemini: GeminiProvider, mock: MockLlmProvider) => new CircuitBreakerService(gemini, mock),
      inject: [GeminiProvider, MockLlmProvider],
    },
    CopilotLlmService,
    ConversationStore,
    CopilotOrchestrator,
    AiListingGeneratorService,
    AiCopilotService,
    AiModerationService,
    AmenitySuggestionService,
    ListingQaService,
  ],
  exports: [
    CircuitBreakerService,
    AiListingGeneratorService,
    AiCopilotService,
    AiModerationService,
    GeminiProvider,
  ],
})
export class AiModule {}

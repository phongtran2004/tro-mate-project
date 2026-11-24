import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { AiController } from './ai.controller';
import { GeminiProvider } from './core/providers/gemini.provider';
import { MockLlmProvider } from './core/providers/mock.provider';
import { CircuitBreakerService } from './core/circuit-breaker.service';
import { AiListingGeneratorService } from './services/ai-listing-generator.service';
import { AiCopilotService } from './services/ai-copilot.service';
import { SemanticQueryParser } from './parsers/semantic-query.parser';

import { AiModerationService } from './services/ai-moderation.service';

@Module({
  imports: [ConfigModule, AuthModule],
  controllers: [AiController],
  providers: [
    GeminiProvider,
    MockLlmProvider,
    CircuitBreakerService,
    SemanticQueryParser,
    AiListingGeneratorService,
    AiCopilotService,
    AiModerationService,
  ],
  exports: [
    CircuitBreakerService,
    SemanticQueryParser,
    AiListingGeneratorService,
    AiCopilotService,
    AiModerationService,
    GeminiProvider,
  ],
})
export class AiModule {}

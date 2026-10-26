import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiController } from './ai.controller';
import { GeminiProvider } from './core/providers/gemini.provider';
import { MockLlmProvider } from './core/providers/mock.provider';
import { CircuitBreakerService } from './core/circuit-breaker.service';
import { AiListingGeneratorService } from './services/ai-listing-generator.service';
import { AiCopilotService } from './services/ai-copilot.service';
import { SemanticQueryParser } from './parsers/semantic-query.parser';

@Module({
  imports: [ConfigModule],
  controllers: [AiController],
  providers: [
    GeminiProvider,
    MockLlmProvider,
    CircuitBreakerService,
    SemanticQueryParser,
    AiListingGeneratorService,
    AiCopilotService,
  ],
  exports: [
    CircuitBreakerService,
    SemanticQueryParser,
    AiListingGeneratorService,
    AiCopilotService,
    GeminiProvider,
  ],
})
export class AiModule {}

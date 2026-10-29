import { Injectable, Logger } from '@nestjs/common';
import { GeminiProvider } from './providers/gemini.provider';
import { MockLlmProvider } from './providers/mock.provider';
import { ILlmProvider, LlmCallOptions } from './interfaces/llm-provider.interface';

export enum CircuitState {
  CLOSED = 'CLOSED', // Hoạt động bình thường
  OPEN = 'OPEN',     // Bị ngắt mạch (chuyển sang Fallback)
  HALF_OPEN = 'HALF_OPEN', // Đang thử nghiệm phục hồi
}

@Injectable()
export class CircuitBreakerService {
  private readonly logger = new Logger(CircuitBreakerService.name);
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private readonly failureThreshold = 3;
  private readonly recoveryTimeoutMs = 60_000; // 60s
  private lastFailureTime = 0;

  constructor(
    private readonly geminiProvider: GeminiProvider,
    private readonly mockProvider: MockLlmProvider,
  ) {}

  getActiveProvider(): ILlmProvider {
    if (this.state === CircuitState.OPEN) {
      const now = Date.now();
      if (now - this.lastFailureTime > this.recoveryTimeoutMs) {
        this.state = CircuitState.HALF_OPEN;
        this.logger.log('🟡 Circuit Breaker transitioned to HALF_OPEN (Probing primary provider)');
      } else {
        return this.mockProvider;
      }
    }

    if (this.geminiProvider.isAvailable()) {
      return this.geminiProvider;
    }

    return this.mockProvider;
  }

  async executeWithFallback<T>(
    operation: (provider: ILlmProvider) => Promise<T>,
    fallbackOperation?: () => Promise<T>,
    options?: LlmCallOptions,
  ): Promise<T> {
    const provider = this.getActiveProvider();

    try {
      const result = await operation(provider);
      this.recordSuccess();
      return result;
    } catch (error: any) {
      this.recordFailure(error);

      if (fallbackOperation) {
        this.logger.warn(`Primary provider execution failed (${error.message}). Executing deterministic fallback.`);
        return await fallbackOperation();
      }

      // Default fallback: Try mock provider if we weren't already using it
      if (provider !== this.mockProvider) {
        this.logger.warn(`Switching to Mock Provider due to error: ${error.message}`);
        return await operation(this.mockProvider);
      }

      throw error;
    }
  }

  private recordSuccess(): void {
    if (this.state === CircuitState.HALF_OPEN) {
      this.state = CircuitState.CLOSED;
      this.failureCount = 0;
      this.logger.log('🟢 Circuit Breaker transitioned back to CLOSED (Primary provider healthy)');
    } else {
      this.failureCount = 0;
    }
  }

  private recordFailure(error: any): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    this.logger.warn(`⚠️ Provider failure #${this.failureCount}: ${error?.message || error}`);

    if (this.failureCount >= this.failureThreshold) {
      this.state = CircuitState.OPEN;
      this.logger.error(`🔴 Circuit Breaker tripped to OPEN! All AI calls will use Fallback for ${this.recoveryTimeoutMs / 1000}s`);
    }
  }
}

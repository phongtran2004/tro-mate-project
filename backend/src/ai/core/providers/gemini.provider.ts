import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ILlmProvider, LlmCallOptions } from '../interfaces/llm-provider.interface';

/** Tách danh sách khóa: GEMINI_API_KEY nhận một khóa hoặc nhiều khóa cách nhau bằng dấu phẩy / xuống dòng. */
export function parseApiKeys(raw: string | undefined): string[] {
  return [...new Set((raw ?? '').split(/[,\s]+/).map((key) => key.trim()).filter(Boolean))];
}

/**
 * Lỗi do chính khóa gây ra (hết hạn mức, khóa sai/bị thu hồi): đổi sang khóa khác có ích.
 * Lỗi hết giờ hay máy chủ quá tải thì không: khóa khác cũng chờ y như vậy.
 */
export function isKeyProblem(err: any): boolean {
  const status = Number(err?.status ?? err?.code);
  if (status === 429) return true;
  const message = String(err?.message ?? '').toLowerCase();
  return (
    message.includes('429') ||
    message.includes('resource_exhausted') ||
    message.includes('quota') ||
    message.includes('rate limit') ||
    message.includes('api key not valid') ||
    message.includes('api_key_invalid') ||
    message.includes('permission_denied') ||
    message.includes('403')
  );
}

/** Khóa vừa hết hạn mức thì tạm nghỉ chừng này trước khi thử lại (hạn mức theo phút của gói miễn phí). */
const KEY_COOLDOWN_MS = 60_000;

@Injectable()
export class GeminiProvider implements ILlmProvider {
  readonly name = 'GoogleGemini';
  private readonly logger = new Logger(GeminiProvider.name);
  private clients: GoogleGenerativeAI[] = [];
  /** Khóa đang dùng; chỉ chuyển khi khóa này gặp sự cố về hạn mức. */
  private current = 0;
  private readonly coolingUntil = new Map<number, number>();
  private defaultModel: string;

  constructor(private readonly configService: ConfigService) {
    this.defaultModel = this.configService.get<string>('app.ai.model') || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
    this.ensureClients();
  }

  private ensureClients(): GoogleGenerativeAI[] {
    if (this.clients.length) return this.clients;

    let raw = this.configService.get<string>('app.ai.geminiApiKey') || process.env.GEMINI_API_KEY;
    if (!raw || raw.trim().length === 0) {
      try {
        const dotenv = require('dotenv');
        const path = require('path');
        dotenv.config({ path: path.resolve(process.cwd(), '.env') });
        raw = process.env.GEMINI_API_KEY;
      } catch {}
    }

    const keys = parseApiKeys(raw);
    if (keys.length) {
      try {
        this.clients = keys.map((key) => new GoogleGenerativeAI(key));
        this.defaultModel = this.configService.get<string>('app.ai.model') || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
        this.logger.log(`🤖 GeminiProvider initialized with model [${this.defaultModel}] and ${keys.length} API key(s)`);
      } catch (err: any) {
        this.logger.error(`Failed to initialize Gemini client: ${err.message}`);
        this.clients = [];
      }
    } else {
      this.logger.warn('⚠️ GEMINI_API_KEY is not set. GeminiProvider is in inactive state (Fallback mode active).');
    }
    return this.clients;
  }

  isAvailable(): boolean {
    return this.ensureClients().length > 0;
  }

  private getCandidateModels(): string[] {
    const list = [
      this.defaultModel,
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
    ];
    return Array.from(new Set(list));
  }

  /** Thứ tự thử khóa: khóa đang dùng trước, khóa đang tạm nghỉ để sau cùng. */
  private keyOrder(now: number): number[] {
    const count = this.clients.length;
    const order = Array.from({ length: count }, (_, i) => (this.current + i) % count);
    const ready = order.filter((i) => (this.coolingUntil.get(i) ?? 0) <= now);
    const cooling = order.filter((i) => (this.coolingUntil.get(i) ?? 0) > now);
    return [...ready, ...cooling];
  }

  /**
   * Chạy một lệnh gọi qua các mô hình dự phòng của một khóa; nếu khóa đó hết hạn mức ở mọi mô hình
   * thì chuyển sang khóa kế tiếp. Lỗi không phải do khóa (hết giờ, quá tải) không làm đổi khóa.
   */
  private async run<T>(label: string, call: (client: GoogleGenerativeAI, modelName: string) => Promise<T>, options?: LlmCallOptions): Promise<T> {
    const clients = this.ensureClients();
    if (!clients.length) {
      throw new Error('Gemini API is not configured or unavailable');
    }
    if (options?.abortSignal?.aborted) {
      throw new Error('Request was aborted before execution');
    }

    let lastError: any = null;
    for (const index of this.keyOrder(Date.now())) {
      let keyFailedOnQuota = false;
      for (const modelName of this.getCandidateModels()) {
        try {
          const result = await call(clients[index], modelName);
          if (index !== this.current) {
            this.logger.warn(`Gemini switched to API key #${index + 1} of ${clients.length}`);
            this.current = index;
          }
          this.coolingUntil.delete(index);
          return result;
        } catch (err: any) {
          lastError = err;
          keyFailedOnQuota = isKeyProblem(err);
          this.logger.warn(`Gemini ${label} [${modelName}] key #${index + 1} failed: ${err.message}. Trying backup...`);
        }
      }
      if (!keyFailedOnQuota) break;
      this.coolingUntil.set(index, Date.now() + KEY_COOLDOWN_MS);
    }
    throw lastError;
  }

  private withTimeout<T>(work: Promise<T>, label: string, modelName: string, timeoutMs: number): Promise<T> {
    let timerId: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => reject(new Error(`Gemini ${label} call [${modelName}] timed out after ${timeoutMs}ms`)), timeoutMs);
    });
    return Promise.race([work, timeout]).finally(() => clearTimeout(timerId));
  }

  async generateText(prompt: string, options?: LlmCallOptions): Promise<string> {
    return this.run(
      'generateText',
      (client, modelName) => {
        const model = client.getGenerativeModel({
          model: modelName,
          systemInstruction: options?.systemInstruction,
          generationConfig: {
            temperature: options?.temperature ?? 0.7,
            maxOutputTokens: options?.maxOutputTokens,
          },
        });
        const work = (async () => (await model.generateContent(prompt)).response.text())();
        return this.withTimeout(work, 'API', modelName, options?.timeoutMs || 30000);
      },
      options,
    );
  }

  async generateJson<T>(prompt: string, schema?: any, options?: LlmCallOptions): Promise<T> {
    return this.run(
      'generateJson',
      (client, modelName) => {
        const model = client.getGenerativeModel({
          model: modelName,
          systemInstruction: options?.systemInstruction,
          generationConfig: {
            temperature: options?.temperature ?? 0.2,
            maxOutputTokens: options?.maxOutputTokens,
            responseMimeType: 'application/json',
          },
        });
        const work = (async () => this.safeJsonParse<T>((await model.generateContent(prompt)).response.text()))();
        return this.withTimeout(work, 'API', modelName, options?.timeoutMs || 30000);
      },
      options,
    );
  }

  private safeJsonParse<T>(rawText: string): T {
    if (!rawText || typeof rawText !== 'string') {
      throw new Error('Raw text is empty or not a string');
    }

    // 1. Trích xuất block ```json ... ``` hoặc ``` ... ``` nếu có
    const codeBlockMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    let target = codeBlockMatch ? codeBlockMatch[1].trim() : rawText.trim();

    // 2. Tìm vị trí dấu ngoặc JSON bao ngoài cùng ({...} hoặc [...]) để loại bỏ chữ dẫn nhập như "Here is the JSON"
    const firstBrace = target.indexOf('{');
    const firstBracket = target.indexOf('[');
    let startIdx = -1;
    let endIdx = -1;

    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      startIdx = firstBrace;
      endIdx = target.lastIndexOf('}');
    } else if (firstBracket !== -1) {
      startIdx = firstBracket;
      endIdx = target.lastIndexOf(']');
    }

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      target = target.substring(startIdx, endIdx + 1).trim();
    } else {
      throw new Error(`LLM output did not contain any valid JSON: "${rawText.substring(0, 100)}"`);
    }

    try {
      return JSON.parse(target) as T;
    } catch {
      // Robust recovery: Thay thế các dấu ngoặc kép không hợp lệ nằm trong nội dung string
      const recovered = target.replace(/([^\s:,{\[\n])"([^:,}\]\n])/g, "$1'$2");
      try {
        return JSON.parse(recovered) as T;
      } catch (err2: any) {
        this.logger.error(`JSON Parse error from Gemini output: ${rawText}`, err2);
        throw new Error(`Failed to parse structured JSON from LLM: ${err2.message}`);
      }
    }
  }

  async generateVisionJson<T>(
    prompt: string,
    images: { data: string; mimeType: string }[],
    options?: LlmCallOptions,
  ): Promise<T> {
    return this.run(
      'Vision',
      (client, modelName) => {
        const model = client.getGenerativeModel({
          model: modelName,
          systemInstruction:
            options?.systemInstruction ||
            'You are an automated evaluation system. You MUST output ONLY valid JSON without any markdown ticks, conversational text, or preamble like "Here is the JSON". Start directly with { and end with }.',
          generationConfig: {
            temperature: options?.temperature ?? 0.1,
            maxOutputTokens: options?.maxOutputTokens ?? 1024,
            responseMimeType: 'application/json',
          },
        });
        const parts: any[] = [prompt];
        for (const img of images) {
          parts.push({ inlineData: { data: img.data, mimeType: img.mimeType || 'image/jpeg' } });
        }
        const work = (async () => this.safeJsonParse<T>((await model.generateContent(parts)).response.text()))();
        return this.withTimeout(work, 'Vision API', modelName, options?.timeoutMs || 30000);
      },
      options,
    );
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: LlmCallOptions,
  ): Promise<string> {
    const clients = this.ensureClients();
    if (!clients.length) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    const model = clients[this.current].getGenerativeModel({
      model: this.defaultModel,
      systemInstruction: options?.systemInstruction,
      generationConfig: {
        temperature: options?.temperature ?? 0.7,
        maxOutputTokens: options?.maxOutputTokens,
      },
    });

    const result = await model.generateContentStream(prompt);
    let fullText = '';

    for await (const chunk of result.stream) {
      if (options?.abortSignal?.aborted) {
        this.logger.warn('Stream aborted by client AbortSignal');
        break;
      }
      const text = chunk.text();
      fullText += text;
      onChunk(text);
    }

    return fullText;
  }
}

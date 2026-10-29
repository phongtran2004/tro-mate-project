import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ILlmProvider, LlmCallOptions } from '../interfaces/llm-provider.interface';

@Injectable()
export class GeminiProvider implements ILlmProvider {
  readonly name = 'GoogleGemini';
  private readonly logger = new Logger(GeminiProvider.name);
  private client: GoogleGenerativeAI | null = null;
  private defaultModel: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('app.ai.geminiApiKey') || process.env.GEMINI_API_KEY;
    this.defaultModel = this.configService.get<string>('app.ai.model') || 'gemini-2.0-flash';

    if (apiKey && apiKey.trim().length > 0) {
      try {
        this.client = new GoogleGenerativeAI(apiKey.trim());
        this.logger.log(`🤖 GeminiProvider initialized with model [${this.defaultModel}]`);
      } catch (err: any) {
        this.logger.error(`Failed to initialize Gemini client: ${err.message}`);
        this.client = null;
      }
    } else {
      this.logger.warn('⚠️ GEMINI_API_KEY is not set. GeminiProvider is in inactive state (Fallback mode active).');
    }
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  async generateText(prompt: string, options?: LlmCallOptions): Promise<string> {
    if (!this.client) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    if (options?.abortSignal?.aborted) {
      throw new Error('Request was aborted before execution');
    }

    const model = this.client.getGenerativeModel({
      model: this.defaultModel,
      systemInstruction: options?.systemInstruction,
      generationConfig: {
        temperature: options?.temperature ?? 0.7,
        maxOutputTokens: options?.maxOutputTokens,
      },
    });

    const timeoutMs = options?.timeoutMs || 4000;
    let timerId: NodeJS.Timeout;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => reject(new Error(`Gemini API call timed out after ${timeoutMs}ms`)), timeoutMs);
    });

    const fetchText = async () => {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    };

    try {
      return await Promise.race([fetchText(), timeoutPromise]);
    } finally {
      clearTimeout(timerId!);
    }
  }

  async generateJson<T>(prompt: string, schema?: any, options?: LlmCallOptions): Promise<T> {
    if (!this.client) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    if (options?.abortSignal?.aborted) {
      throw new Error('Request was aborted before execution');
    }

    const model = this.client.getGenerativeModel({
      model: this.defaultModel,
      systemInstruction: options?.systemInstruction,
      generationConfig: {
        temperature: options?.temperature ?? 0.2,
        responseMimeType: 'application/json',
      },
    });

    const timeoutMs = options?.timeoutMs || 4000;
    let timerId: NodeJS.Timeout;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => reject(new Error(`Gemini API call timed out after ${timeoutMs}ms`)), timeoutMs);
    });

    const fetchJson = async () => {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const rawText = response.text();

      return this.safeJsonParse<T>(rawText);
    };

    try {
      return await Promise.race([fetchJson(), timeoutPromise]);
    } finally {
      clearTimeout(timerId!);
    }
  }

  private safeJsonParse<T>(rawText: string): T {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      // Robust recovery: Thay thế các dấu ngoặc kép không hợp lệ nằm trong nội dung string
      const recovered = cleaned.replace(/([^\s:,{\[\n])"([^:,}\]\n])/g, "$1'$2");
      try {
        return JSON.parse(recovered) as T;
      } catch (err2: any) {
        this.logger.error(`JSON Parse error from Gemini output: ${rawText}`, err2);
        throw new Error(`Failed to parse structured JSON from LLM: ${err2.message}`);
      }
    }
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: LlmCallOptions,
  ): Promise<string> {
    if (!this.client) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    const model = this.client.getGenerativeModel({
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

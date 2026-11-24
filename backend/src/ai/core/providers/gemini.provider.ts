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
    this.defaultModel = this.configService.get<string>('app.ai.model') || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
    this.ensureClient();
  }

  private ensureClient(): GoogleGenerativeAI | null {
    if (this.client) return this.client;

    let apiKey = this.configService.get<string>('app.ai.geminiApiKey') || process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim().length === 0) {
      try {
        const dotenv = require('dotenv');
        const path = require('path');
        dotenv.config({ path: path.resolve(process.cwd(), '.env') });
        apiKey = process.env.GEMINI_API_KEY;
      } catch {}
    }

    if (apiKey && apiKey.trim().length > 0) {
      try {
        this.client = new GoogleGenerativeAI(apiKey.trim());
        this.defaultModel = this.configService.get<string>('app.ai.model') || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
        this.logger.log(`🤖 GeminiProvider dynamically initialized with ultra-fast model [${this.defaultModel}]`);
      } catch (err: any) {
        this.logger.error(`Failed to initialize Gemini client: ${err.message}`);
        this.client = null;
      }
    } else {
      this.logger.warn('⚠️ GEMINI_API_KEY is not set. GeminiProvider is in inactive state (Fallback mode active).');
    }
    return this.client;
  }

  isAvailable(): boolean {
    return this.ensureClient() !== null;
  }
  private getCandidateModels(): string[] {
    const list = [
      this.defaultModel,
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
    ];
    return Array.from(new Set(list));
  }

  async generateText(prompt: string, options?: LlmCallOptions): Promise<string> {
    const client = this.ensureClient();
    if (!client) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    if (options?.abortSignal?.aborted) {
      throw new Error('Request was aborted before execution');
    }

    const candidateModels = this.getCandidateModels();
    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
        const model = client.getGenerativeModel({
          model: modelName,
          systemInstruction: options?.systemInstruction,
          generationConfig: {
            temperature: options?.temperature ?? 0.7,
            maxOutputTokens: options?.maxOutputTokens,
          },
        });

        const timeoutMs = options?.timeoutMs || 30000;
        let timerId: NodeJS.Timeout;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timerId = setTimeout(() => reject(new Error(`Gemini API call [${modelName}] timed out after ${timeoutMs}ms`)), timeoutMs);
        });

        const fetchText = async () => {
          const result = await model.generateContent(prompt);
          const response = await result.response;
          return response.text();
        };

        return await Promise.race([fetchText(), timeoutPromise]);
      } catch (err: any) {
        lastError = err;
        this.logger.warn(`Gemini generateText [${modelName}] failed: ${err.message}. Trying backup model...`);
      }
    }
    throw lastError;
  }

  async generateJson<T>(prompt: string, schema?: any, options?: LlmCallOptions): Promise<T> {
    const client = this.ensureClient();
    if (!client) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    if (options?.abortSignal?.aborted) {
      throw new Error('Request was aborted before execution');
    }

    const candidateModels = this.getCandidateModels();
    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
        const model = client.getGenerativeModel({
          model: modelName,
          systemInstruction: options?.systemInstruction,
          generationConfig: {
            temperature: options?.temperature ?? 0.2,
            maxOutputTokens: options?.maxOutputTokens,
            responseMimeType: 'application/json',
          },
        });

        const timeoutMs = options?.timeoutMs || 30000;
        let timerId: NodeJS.Timeout;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timerId = setTimeout(() => reject(new Error(`Gemini API call [${modelName}] timed out after ${timeoutMs}ms`)), timeoutMs);
        });

        const fetchJson = async () => {
          const result = await model.generateContent(prompt);
          const response = await result.response;
          const rawText = response.text();
          return this.safeJsonParse<T>(rawText);
        };

        return await Promise.race([fetchJson(), timeoutPromise]);
      } catch (err: any) {
        lastError = err;
        this.logger.warn(`Gemini generateJson [${modelName}] failed: ${err.message}. Trying backup model...`);
      }
    }
    throw lastError;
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
    const client = this.ensureClient();
    if (!client) {
      throw new Error('Gemini API is not configured or unavailable');
    }

    if (options?.abortSignal?.aborted) {
      throw new Error('Request was aborted before execution');
    }

    const candidateModels = this.getCandidateModels();
    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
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

        const timeoutMs = options?.timeoutMs || 30000;
        let timerId: NodeJS.Timeout;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timerId = setTimeout(
            () => reject(new Error(`Gemini Vision API call [${modelName}] timed out after ${timeoutMs}ms`)),
            timeoutMs,
          );
        });

        const fetchVision = async () => {
          const parts: any[] = [prompt];
          for (const img of images) {
            parts.push({
              inlineData: {
                data: img.data,
                mimeType: img.mimeType || 'image/jpeg',
              },
            });
          }
          const result = await model.generateContent(parts);
          const response = await result.response;
          const rawText = response.text();
          return this.safeJsonParse<T>(rawText);
        };

        return await Promise.race([fetchVision(), timeoutPromise]);
      } catch (err: any) {
        lastError = err;
        this.logger.warn(`Gemini Vision [${modelName}] failed: ${err.message}. Trying backup model...`);
      }
    }
    throw lastError;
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

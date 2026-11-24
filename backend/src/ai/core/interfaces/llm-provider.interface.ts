export interface LlmCallOptions {
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
}

export interface InlineImagePart {
  data: string; // base64 string
  mimeType: string;
}

export interface ILlmProvider {
  readonly name: string;
  /**
   * true với nhà cung cấp dự phòng (không phải mô hình AI thật). Kết quả từ nhà cung cấp dự phòng
   * không được coi là một lần kiểm duyệt AI hợp lệ.
   */
  readonly isFallback?: boolean;
  isAvailable(): boolean;

  generateText(prompt: string, options?: LlmCallOptions): Promise<string>;

  generateJson<T>(prompt: string, schema?: any, options?: LlmCallOptions): Promise<T>;

  generateVisionJson?<T>(
    prompt: string,
    images: InlineImagePart[],
    options?: LlmCallOptions,
  ): Promise<T>;

  streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: LlmCallOptions,
  ): Promise<string>;
}

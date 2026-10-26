export interface LlmCallOptions {
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
}

export interface ILlmProvider {
  readonly name: string;
  isAvailable(): boolean;

  generateText(prompt: string, options?: LlmCallOptions): Promise<string>;

  generateJson<T>(prompt: string, schema?: any, options?: LlmCallOptions): Promise<T>;

  streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: LlmCallOptions,
  ): Promise<string>;
}

import { beforeEach, describe, expect, it, vi } from 'vitest';

const behaviour: Record<string, (model: string) => Promise<string>> = {};
const calls: string[] = [];

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class {
    constructor(private readonly key: string) {}
    getGenerativeModel({ model }: { model: string }) {
      return {
        generateContent: async () => {
          calls.push(`${this.key}:${model}`);
          const text = await behaviour[this.key](model);
          return { response: { text: () => text } };
        },
      };
    }
  },
}));

import { GeminiProvider, isKeyProblem, parseApiKeys } from './gemini.provider';

const config = (keys: string) => ({ get: (name: string) => (name === 'app.ai.geminiApiKey' ? keys : name === 'app.ai.model' ? 'm1' : undefined) }) as any;
const quota = () => Promise.reject(Object.assign(new Error('[429 Too Many Requests] Resource has been exhausted (e.g. check quota).'), { status: 429 }));

describe('GeminiProvider with several API keys', () => {
  beforeEach(() => {
    calls.length = 0;
    for (const key of Object.keys(behaviour)) delete behaviour[key];
  });

  it('reads one or several keys from GEMINI_API_KEY', () => {
    expect(parseApiKeys('a')).toEqual(['a']);
    expect(parseApiKeys(' a, b ,\nc,a ')).toEqual(['a', 'b', 'c']);
    expect(parseApiKeys(undefined)).toEqual([]);
  });

  it('keeps using the first key while it works', async () => {
    behaviour.k1 = async () => 'from k1';
    behaviour.k2 = async () => 'from k2';
    const provider = new GeminiProvider(config('k1,k2'));
    expect(await provider.generateText('hi')).toBe('from k1');
    expect(calls).toEqual(['k1:m1']);
  });

  it('moves to the next key when the first runs out of quota, and stays there', async () => {
    behaviour.k1 = quota;
    behaviour.k2 = async () => 'from k2';
    const provider = new GeminiProvider(config('k1,k2'));
    expect(await provider.generateText('hi')).toBe('from k2');
    expect(calls[0]).toBe('k1:m1');
    calls.length = 0;
    expect(await provider.generateText('again')).toBe('from k2');
    expect(calls).toEqual(['k2:m1']);
  });

  it('does not multiply a timeout or outage across every key', async () => {
    behaviour.k1 = () => Promise.reject(new Error('503 Service Unavailable: model overloaded'));
    behaviour.k2 = async () => 'from k2';
    const provider = new GeminiProvider(config('k1,k2'));
    await expect(provider.generateText('hi')).rejects.toThrow('overloaded');
    expect(calls.every((call) => call.startsWith('k1:'))).toBe(true);
  });

  it('fails like before when every key is out of quota, so the rule engine takes over', async () => {
    behaviour.k1 = quota;
    behaviour.k2 = quota;
    const provider = new GeminiProvider(config('k1,k2'));
    await expect(provider.generateJson('{}')).rejects.toThrow('429');
  });

  it('tells quota and bad-key errors apart from other failures', () => {
    expect(isKeyProblem({ status: 429 })).toBe(true);
    expect(isKeyProblem(new Error('[400 Bad Request] API key not valid. Please pass a valid API key.'))).toBe(true);
    expect(isKeyProblem(new Error('Gemini API call [m1] timed out after 8000ms'))).toBe(false);
  });
});

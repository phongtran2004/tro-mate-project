import { describe, expect, it } from 'vitest';
import { LruCache } from './lru-cache';

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};

describe('LruCache', () => {
  it('bỏ phần tử lâu nhất chưa dùng khi vượt sức chứa', () => {
    const cache = new LruCache<number>({ maxEntries: 2, ttlMs: 1000 });
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBe(1); // a vừa được dùng, b thành cũ nhất
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    expect(cache.get('c')).toBe(3);
    expect(cache.size).toBe(2);
  });

  it('hết hạn sau TTL', () => {
    const time = clock();
    const cache = new LruCache<string>({ maxEntries: 10, ttlMs: 24 * 60 * 60 * 1000, now: time.now });
    cache.set('k', 'v');
    time.advance(24 * 60 * 60 * 1000 - 1);
    expect(cache.get('k')).toBe('v');
    time.advance(1);
    expect(cache.get('k')).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('lưu được giá trị null (đã hỏi, không có đường)', () => {
    const cache = new LruCache<number | null>({ maxEntries: 10, ttlMs: 1000 });
    cache.set('k', null);
    expect(cache.get('k')).toBeNull();
    expect(cache.get('missing')).toBeUndefined();
  });
});

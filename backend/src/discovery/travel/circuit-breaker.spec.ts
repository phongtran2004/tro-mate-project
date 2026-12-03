import { describe, expect, it } from 'vitest';
import { CircuitBreakerOptions, SimpleCircuitBreaker } from './circuit-breaker';

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};

describe('SimpleCircuitBreaker', () => {
  const make = () => {
    const time = clock();
    const options: CircuitBreakerOptions = { failureThreshold: 3, cooldownMs: 60_000, now: time.now };
    return { breaker: new SimpleCircuitBreaker(options), time };
  };

  it('ngắt sau 3 lỗi liên tiếp và từ chối gọi trong 60 giây', () => {
    const { breaker, time } = make();
    expect(breaker.recordFailure()).toBe(false);
    expect(breaker.recordFailure()).toBe(false);
    expect(breaker.state).toBe('CLOSED');
    expect(breaker.recordFailure()).toBe(true);
    expect(breaker.state).toBe('OPEN');
    expect(breaker.tryAcquire()).toBe(false);
    time.advance(59_999);
    expect(breaker.tryAcquire()).toBe(false);
    time.advance(1);
    expect(breaker.state).toBe('HALF_OPEN');
  });

  it('một lần thành công xoá đếm lỗi', () => {
    const { breaker } = make();
    breaker.recordFailure();
    breaker.recordFailure();
    breaker.recordSuccess();
    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.state).toBe('CLOSED');
  });

  it('hết khoảng nghỉ: cho đúng một lượt thử; thành công thì mở lại', () => {
    const { breaker, time } = make();
    for (let i = 0; i < 3; i++) breaker.recordFailure();
    time.advance(60_000);
    expect(breaker.tryAcquire()).toBe(true);
    expect(breaker.tryAcquire()).toBe(false); // lượt thử đang chạy
    breaker.recordSuccess();
    expect(breaker.state).toBe('CLOSED');
    expect(breaker.tryAcquire()).toBe(true);
  });

  it('lượt thử thất bại thì nghỉ thêm 60 giây', () => {
    const { breaker, time } = make();
    for (let i = 0; i < 3; i++) breaker.recordFailure();
    time.advance(60_000);
    expect(breaker.tryAcquire()).toBe(true);
    breaker.recordFailure();
    expect(breaker.state).toBe('OPEN');
    time.advance(30_000);
    expect(breaker.tryAcquire()).toBe(false);
    time.advance(30_000);
    expect(breaker.tryAcquire()).toBe(true);
  });

  it('trả lại lượt thử không tính thành công hay thất bại', () => {
    const { breaker, time } = make();
    for (let i = 0; i < 3; i++) breaker.recordFailure();
    time.advance(60_000);
    expect(breaker.tryAcquire()).toBe(true);
    breaker.release();
    expect(breaker.state).toBe('HALF_OPEN');
    expect(breaker.tryAcquire()).toBe(true);
  });
});

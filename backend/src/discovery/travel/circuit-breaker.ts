/**
 * Ngắt mạch tối giản cho một dịch vụ ngoài: lỗi liên tiếp đủ ngưỡng thì ngừng gọi trong một khoảng
 * nghỉ (dùng phương án dự phòng ngay, không bắt người dùng chờ hết thời gian chờ). Hết khoảng nghỉ thì
 * cho đúng một lượt gọi thử; thành công thì mở lại, thất bại thì nghỉ tiếp.
 *
 * Không dùng lại CircuitBreakerService của mô-đun AI vì lớp đó gắn với nhà cung cấp mô hình ngôn ngữ.
 */
export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  /** Số lỗi liên tiếp thì ngắt mạch. */
  failureThreshold: number;
  /** Thời gian ngừng gọi sau khi ngắt mạch, ms. */
  cooldownMs: number;
  now?: () => number;
}

export class SimpleCircuitBreaker {
  private failures = 0;
  private openedAt: number | null = null;
  private probing = false;
  private readonly now: () => number;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now;
  }

  get state(): BreakerState {
    if (this.openedAt === null) return 'CLOSED';
    return this.now() - this.openedAt >= this.options.cooldownMs ? 'HALF_OPEN' : 'OPEN';
  }

  /** Có được gọi dịch vụ lúc này không. Ở trạng thái thử lại chỉ cho một lượt gọi tại một thời điểm. */
  tryAcquire(): boolean {
    const state = this.state;
    if (state === 'CLOSED') return true;
    if (state === 'OPEN' || this.probing) return false;
    this.probing = true;
    return true;
  }

  /** Trả lại lượt gọi đã xin mà không gọi (lỗi phía bên gọi): không tính thành công hay thất bại. */
  release(): void {
    this.probing = false;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.openedAt = null;
    this.probing = false;
  }

  /** Ghi một lần lỗi; trả về true khi lần lỗi này làm mạch vừa chuyển sang ngắt. */
  recordFailure(): boolean {
    const wasProbing = this.probing;
    this.probing = false;
    this.failures += 1;
    if (wasProbing || this.openedAt !== null) {
      // Lượt thử thất bại: nghỉ thêm một khoảng nữa
      this.openedAt = this.now();
      return false;
    }
    if (this.failures >= this.options.failureThreshold) {
      this.openedAt = this.now();
      return true;
    }
    return false;
  }
}

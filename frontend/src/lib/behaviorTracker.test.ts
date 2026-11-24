import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBehaviorTracker, MAX_BATCH_SIZE } from "./behaviorTracker";

const id = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");

describe("createBehaviorTracker", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("gom nhiều sự kiện thành một lần gửi", () => {
    const send = vi.fn();
    const tracker = createBehaviorTracker(send, 1500);

    tracker.track("VIEW", id(1));
    tracker.track("MAP_VIEW", id(2));
    expect(send).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1500);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toEqual([
      { type: "VIEW", listingId: id(1) },
      { type: "MAP_VIEW", listingId: id(2) },
    ]);
  });

  it("bỏ sự kiện trùng trong cùng một lô và mã tin không hợp lệ", () => {
    const send = vi.fn();
    const tracker = createBehaviorTracker(send, 1500);

    tracker.track("VIEW", id(1));
    tracker.track("VIEW", id(1));
    tracker.track("VIEW", "listing-mau-1");
    tracker.track("VIEW", undefined);
    tracker.flush();

    expect(send.mock.calls[0][0]).toHaveLength(1);
  });

  it("gửi ngay khi đầy lô và không gửi gì khi hàng chờ rỗng", () => {
    const send = vi.fn();
    const tracker = createBehaviorTracker(send, 1500);

    tracker.flush();
    expect(send).not.toHaveBeenCalled();

    for (let i = 0; i < MAX_BATCH_SIZE; i++) tracker.track("RECOMMENDATION_IMPRESSION", id(i));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toHaveLength(MAX_BATCH_SIZE);

    vi.advanceTimersByTime(5000);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

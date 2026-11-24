import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createThrottledInvoker, routeNeedsGlobalListings } from "./listingPreload";

describe("routeNeedsGlobalListings", () => {
  it("loads the global list only on pages that use it", () => {
    for (const path of ["/ban-do", "/tro-mate-ai", "/phong-tro/phong-dep-go-vap-123"]) {
      expect(routeNeedsGlobalListings(path)).toBe(true);
    }
  });

  it("skips it on the home page, admin, landlord dashboard, posting, pricing and the paginated search page", () => {
    for (const path of [
      "/",
      "/admin",
      "/admin/tin-dang",
      "/quan-ly",
      "/quan-ly/tin-dang",
      "/dang-tin",
      "/bang-gia",
      "/thong-bao",
      "/tin-da-luu",
      "/phong-tro",
      "/phong-tro/",
      null,
      undefined,
    ]) {
      expect(routeNeedsGlobalListings(path)).toBe(false);
    }
  });
});

describe("createThrottledInvoker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs immediately, then collapses a burst into one trailing run", () => {
    const action = vi.fn();
    const invoke = createThrottledInvoker(action, 5000);

    invoke();
    expect(action).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 50; i++) invoke(); // 50 realtime events in a row
    expect(action).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5000);
    expect(action).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(60000);
    expect(action).toHaveBeenCalledTimes(2); // nothing pending, nothing runs
  });

  it("runs again immediately once the interval has passed", () => {
    const action = vi.fn();
    const invoke = createThrottledInvoker(action, 5000);

    invoke();
    vi.advanceTimersByTime(6000);
    invoke();

    expect(action).toHaveBeenCalledTimes(2);
  });

  it("cancel() drops a pending trailing run", () => {
    const action = vi.fn();
    const invoke = createThrottledInvoker(action, 5000);

    invoke();
    invoke();
    invoke.cancel();
    vi.advanceTimersByTime(10000);

    expect(action).toHaveBeenCalledTimes(1);
  });
});

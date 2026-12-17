import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({ track: vi.fn(async (_dto: any) => undefined) }));
const mockTrack = mocks.track;

vi.mock("@application/services", () => ({
  AnalyticsService: class {
    trackFlagEvaluation = mocks.track;
  },
}));

vi.mock("./analytics-tracking", () => ({
  hashApiKey: (k: string) => "hash:" + k,
}));

vi.mock("crypto", () => ({
  default: { createHash: () => ({ update: () => ({ digest: () => "x" }) }) },
}));

import { AnalyticsMiddleware } from "./analytics-middleware";

const ctx = {
  spaceId: 1,
  environmentId: 2,
  featureId: 3,
  apiKey: "sk_ok",
  userId: "user-1",
  customContext: {} as Record<string, any>,
};

describe("AnalyticsMiddleware tracking payload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTrack.mockResolvedValue(undefined);
  });

  it("EVAL-13 serializes object values with JSON.stringify", async () => {
    const mw = new AnalyticsMiddleware();
    await mw.trackEvaluation(ctx, { value: { theme: "dark" }, evaluationTimeMs: 1 });
    expect(mockTrack).toHaveBeenCalledTimes(1);
    const dto = mockTrack.mock.calls[0]?.[0];
    expect(dto.evaluation_result).toBe(JSON.stringify({ theme: "dark" }));
    expect(dto.evaluation_result).not.toContain("[object Object]");
  });

  it("EVAL-13 uses explicit inclusion flag for was_enabled", async () => {
    const mw = new AnalyticsMiddleware();
    await mw.trackEvaluation(ctx, { value: { theme: "dark" }, evaluationTimeMs: 1, included: true });
    expect(mockTrack.mock.calls[0]?.[0].was_enabled).toBe(true);
  });

  it("EVAL-13 was_enabled is false when inclusion is false even with truthy payload", async () => {
    const mw = new AnalyticsMiddleware();
    await mw.trackEvaluation(ctx, { value: "true", evaluationTimeMs: 1, included: false });
    expect(mockTrack.mock.calls[0]?.[0].was_enabled).toBe(false);
  });

  it("EVAL-13 string value 'true' without inclusion flag stays enabled for backward compatibility", async () => {
    const mw = new AnalyticsMiddleware();
    await mw.trackEvaluation(ctx, { value: "true", evaluationTimeMs: 1 });
    expect(mockTrack.mock.calls[0]?.[0].was_enabled).toBe(true);
  });
});

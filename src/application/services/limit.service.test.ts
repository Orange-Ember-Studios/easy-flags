import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  getSpaceLimit: vi.fn(),
}));
const mockExecute = mocks.execute;
const mockGetSpaceLimit = mocks.getSpaceLimit;

vi.mock("@lib/db", () => ({
  getDatabase: vi.fn(async () => ({ execute: mocks.execute })),
}));

vi.mock("./pricing.service", () => ({
  PricingService: { getInstance: () => ({ getSpaceLimit: mocks.getSpaceLimit }) },
}));

import { LimitService } from "./limit.service";

describe("LimitService date handling", () => {
  let service: LimitService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = LimitService.getInstance();
  });

  it("LIMIT-01 monthly count compares using datetime() normalization", async () => {
    mockGetSpaceLimit.mockResolvedValue(1000);
    mockExecute.mockResolvedValue({ rows: [{ count: 42 }] });

    const result = await service.checkApiRateLimit(7);

    expect(result.current).toBe(42);
    const call = mockExecute.mock.calls[0][0];
    expect(call.sql).toContain("datetime(created_at)");
    expect(call.args[1]).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(call.args[1]).not.toContain("T");
  });

  it("LIMIT-01 getApiCallUsage compares using datetime() normalization", async () => {
    mockExecute.mockResolvedValue({ rows: [{ count: 3 }] });

    const count = await service.getApiCallUsage(
      1,
      7,
      new Date("2026-12-01T00:00:00Z"),
      new Date("2026-12-31T23:59:59Z"),
    );

    expect(count).toBe(3);
    const call = mockExecute.mock.calls[0][0];
    expect(call.sql).toContain("datetime(created_at)");
    expect(call.args[0]).toBe("2026-12-01 00:00:00");
    expect(call.args[1]).toBe("2026-12-31 23:59:59");
  });

  it("LIMIT-03 recordApiCall no longer exists as a no-op", async () => {
    expect((service as any).recordApiCall).toBeUndefined();
  });

  it("LIMIT-05 getAllLimits runs limit checks concurrently", async () => {
    let active = 0;
    let maxActive = 0;
    mockGetSpaceLimit.mockImplementation(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return 10;
    });
    mockExecute.mockResolvedValue({ rows: [{ count: 1 }] });

    const results = await service.getAllLimits(7);

    expect(Object.keys(results).sort()).toEqual(
      ["api_requests_per_month", "max_api_keys", "max_environments", "max_flags", "max_team_members"].sort(),
    );
    expect(maxActive).toBeGreaterThan(1);
  });
});

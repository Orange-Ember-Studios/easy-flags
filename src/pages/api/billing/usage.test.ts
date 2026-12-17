import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getUserFromContext: vi.fn(() => ({ id: 1 })),
  getUserSubscription: vi.fn(),
  getPlanLimits: vi.fn(),
  getApiCallUsage: vi.fn(async () => 0),
  getFeatureFlagCount: vi.fn(async () => 0),
  getEnvironmentCount: vi.fn(async () => 0),
  getTeamMemberCount: vi.fn(async () => 1),
}));

vi.mock("@utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
}));

vi.mock("@application/services", () => ({
  PricingService: class {
    getUserSubscription = mocks.getUserSubscription;
  },
  LimitService: {
    getInstance: () => ({
      getPlanLimits: mocks.getPlanLimits,
      getApiCallUsage: mocks.getApiCallUsage,
      getFeatureFlagCount: mocks.getFeatureFlagCount,
      getEnvironmentCount: mocks.getEnvironmentCount,
      getTeamMemberCount: mocks.getTeamMemberCount,
    }),
  },
}));

import { GET } from "./usage";

function ctx(query: string) {
  return {
    url: new URL("http://localhost/api/billing/usage" + query),
    request: {},
  } as any;
}

describe("billing usage endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserSubscription.mockResolvedValue({
      status: "active",
      current_period_start: "2026-12-01",
      current_period_end: "2026-12-31",
      plan: { id: 2, name: "Basic", slug: "basic", is_active: true },
    });
    mocks.getPlanLimits.mockResolvedValue([
      { limit_name: "api_requests_per_month", limit_value: 100000 },
      { limit_name: "max_flags", limit_value: 50 },
      { limit_name: "max_environments", limit_value: 3 },
      { limit_name: "max_team_members", limit_value: 3 },
    ]);
    mocks.getApiCallUsage.mockResolvedValue(0);
    mocks.getFeatureFlagCount.mockResolvedValue(0);
    mocks.getEnvironmentCount.mockResolvedValue(0);
    mocks.getTeamMemberCount.mockResolvedValue(1);
  });

  it("LIMIT-04 reads team limit from max_team_members key", async () => {
    const res = await GET(ctx(""));
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.usage.team_members.limit).toBe(3);
  });

  it("LIMIT-04 default period end is end of the last day", async () => {
    await GET(ctx(""));
    const args: any[] = mocks.getApiCallUsage.mock.calls[0] as any[];
    const periodEnd: Date = args[3] as Date;
    expect(periodEnd.getHours()).toBe(23);
    expect(periodEnd.getMinutes()).toBe(59);
    expect(periodEnd.getSeconds()).toBe(59);
  });

  it("LIMIT-04 custom period end is end of the given day", async () => {
    await GET(ctx("?date_from=2026-01-01&date_to=2026-01-15"));
    const args: any[] = mocks.getApiCallUsage.mock.calls[0] as any[];
    const periodEnd: Date = args[3] as Date;
    expect(periodEnd.getDate()).toBe(15);
    expect(periodEnd.getHours()).toBe(23);
    expect(periodEnd.getMinutes()).toBe(59);
    expect(periodEnd.getSeconds()).toBe(59);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSpaceRepo = { findById: vi.fn() };
const mockSubRepo = { findByUserId: vi.fn() };
const mockLimitRepo = { findLimitByPlanAndName: vi.fn() };
const mockPlanRepo = { findBySlug: vi.fn(), findById: vi.fn() };

const mockDbExecute = vi.fn(async () => ({ rows: [] as unknown[] }));

vi.mock("@/lib/db", () => ({
  getDatabase: async () => ({ execute: mockDbExecute }),
}));

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: () => ({
    getSpaceRepository: () => mockSpaceRepo,
    getUserSubscriptionRepository: () => mockSubRepo,
    getPricingPlanLimitRepository: () => mockLimitRepo,
    getPricingPlanRepository: () => mockPlanRepo,
    getPricingPlanFeatureRepository: () => ({ findByPricingPlanId: vi.fn(async () => []) }),
  }),
}));

import { PricingService } from "./pricing.service";

function futureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

describe("PricingService.getSpaceLimit subscription status", () => {
  let service: PricingService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDbExecute.mockResolvedValue({ rows: [] });
    service = PricingService.getInstance();
    mockSpaceRepo.findById.mockResolvedValue({ id: 1, owner_id: 10 });
    mockPlanRepo.findBySlug.mockResolvedValue({ id: 1, slug: "lab" });
    mockLimitRepo.findLimitByPlanAndName.mockImplementation(async (planId: number) => ({ limit_value: planId === 1 ? 1000 : 1000000 }));
  });

  it("LIMIT-02 active subscription keeps paid plan limits", async () => {
    mockSubRepo.findByUserId.mockResolvedValue({ pricing_plan_id: 2, status: "active" });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000000);
  });

  it("LIMIT-02 canceled subscription degrades to Lab limits", async () => {
    mockSubRepo.findByUserId.mockResolvedValue({ pricing_plan_id: 2, status: "canceled" });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000);
  });

  it("LIMIT-02 past_due subscription degrades to Lab limits", async () => {
    mockSubRepo.findByUserId.mockResolvedValue({ pricing_plan_id: 2, status: "past_due" });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000);
  });

  it("LIMIT-02 trial within validity keeps plan limits", async () => {
    mockSubRepo.findByUserId.mockResolvedValue({
      pricing_plan_id: 2,
      status: "trial",
      trial_start_date: futureDate(-1),
      trial_end_date: futureDate(7),
    });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000000);
  });

  it("LIMIT-02 expired trial degrades to Lab limits", async () => {
    mockSubRepo.findByUserId.mockResolvedValue({
      pricing_plan_id: 2,
      status: "trial",
      trial_start_date: futureDate(-30),
      trial_end_date: futureDate(-1),
    });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000);
  });

  it("redeemed space subscription within validity keeps plan limits", async () => {
    mockDbExecute.mockResolvedValue({
      rows: [
        {
          pricing_plan_id: 2,
          status: "active",
          current_period_start: futureDate(-1),
          current_period_end: futureDate(30),
        },
      ],
    });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000000);
  });

  it("expired redeemed space subscription degrades to Lab limits", async () => {
    mockDbExecute.mockResolvedValue({
      rows: [
        {
          pricing_plan_id: 2,
          status: "active",
          current_period_start: futureDate(-40),
          current_period_end: futureDate(-1),
        },
      ],
    });
    await expect(service.getSpaceLimit(1, "api_requests_per_month")).resolves.toBe(1000);
  });
});

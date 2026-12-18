import { describe, it, expect, vi, beforeEach } from "vitest";
import { FeatureService, EnvironmentService, AdvancedConfigService } from "@/application/services/index";
import { PricingService } from "@/application/services/pricing.service";
import { getRepositoryRegistry } from "@infrastructure/registry";

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: vi.fn(),
}));

const featureRepo = {
  create: vi.fn(async (_spaceId: number, dto: any) => ({ id: 99, space_id: _spaceId, ...dto })),
  findBySpaceId: vi.fn(async () => []),
};
const envRepo = {
  create: vi.fn(async (_spaceId: number, dto: any) => ({ id: 88, space_id: _spaceId, ...dto })),
  findBySpaceId: vi.fn(async () => []),
};
const advancedConfigRepo = {
  findByFeatureFlagId: vi.fn(async () => ({ id: 41, feature_flag_id: 31 })),
  update: vi.fn(async (_id: number, updates: any) => ({ id: 41, feature_flag_id: 31, ...updates })),
};
const targetingRuleRepo = {
  findByFeatureFlagId: vi.fn(async () => [
    { id: 7, feature_flag_id: 31, rule_type: "email_domain", rule_value: "example.com", operator: "equals", created_at: "2026-01-01T00:00:00.000Z" },
  ]),
  replaceByFeatureFlagId: vi.fn(async (_featureFlagId: number, rules: any[]) =>
    rules.map((rule, index) => ({ id: 100 + index, feature_flag_id: _featureFlagId, ...rule, created_at: "2026-01-01T00:00:00.000Z" })),
  ),
};

function mockRegistry() {
  (getRepositoryRegistry as any).mockReturnValue({
    getFeatureRepository: () => featureRepo,
    getEnvironmentRepository: () => envRepo,
    getAdvancedConfigRepository: () => advancedConfigRepo,
    getTargetingRuleRepository: () => targetingRuleRepo,
  });
}

function mockAdvancedRegistry() {
  vi.spyOn(PricingService, "getInstance").mockReturnValue({
    hasSpaceFeature: vi.fn(async () => true),
  } as any);
}

describe("LIMIT-03 fail-closed creation limits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRegistry();
  });

  it("FeatureService rejects creation when the space limit is null", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => null),
    } as any);
    const svc = new FeatureService();
    await expect(svc.createFeature(1, { key: "f1", name: "F1" } as any)).rejects.toThrow(/not configured/i);
    expect(featureRepo.create).not.toHaveBeenCalled();
  });

  it("EnvironmentService rejects creation when the space limit is null", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => null),
    } as any);
    const svc = new EnvironmentService();
    await expect(svc.createEnvironment(1, { name: "prod", slug: "prod" } as any)).rejects.toThrow(/not configured/i);
    expect(envRepo.create).not.toHaveBeenCalled();
  });

  it("FeatureService still allows creation when limit is -1 (unlimited)", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => -1),
    } as any);
    const svc = new FeatureService();
    const created: any = await svc.createFeature(1, { key: "f1", name: "F1" } as any);
    expect(created.id).toBe(99);
    expect(featureRepo.create).toHaveBeenCalledTimes(1);
  });

  it("FeatureService rejects creation when the numeric limit is reached", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => 1),
    } as any);
    featureRepo.findBySpaceId.mockResolvedValue([{ id: 1 }] as any);
    const svc = new FeatureService();
    await expect(svc.createFeature(1, { key: "f2", name: "F2" } as any)).rejects.toThrow(/limit reached/i);
    expect(featureRepo.create).not.toHaveBeenCalled();
  });
});

describe("AdvancedConfigService targeting rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRegistry();
    mockAdvancedRegistry();
  });

  it("getAdvancedConfigByFeatureFlag returns targeting_rules", async () => {
    const svc = new AdvancedConfigService();
    const config: any = await svc.getAdvancedConfigByFeatureFlag(31);
    expect(config.targeting_rules).toEqual([
      { id: 7, feature_flag_id: 31, rule_type: "email_domain", rule_value: "example.com", operator: "equals", created_at: "2026-01-01T00:00:00.000Z" },
    ]);
  });

  it("updateAdvancedConfig replaces targeting rules when provided", async () => {
    const svc = new AdvancedConfigService();
    const config: any = await svc.updateAdvancedConfig(41, {
      rollout_percentage: 25,
      targeting_rules: [
        { feature_flag_id: 31, rule_type: "user_id", rule_value: "42", operator: "equals" },
      ],
    } as any);
    expect(advancedConfigRepo.update).toHaveBeenCalledWith(41, {
      rollout_percentage: 25,
    });
    expect(targetingRuleRepo.replaceByFeatureFlagId).toHaveBeenCalledWith(31, [
      { feature_flag_id: 31, rule_type: "user_id", rule_value: "42", operator: "equals" },
    ]);
    expect(config.targeting_rules).toEqual([
      { id: 100, feature_flag_id: 31, rule_type: "user_id", rule_value: "42", operator: "equals", created_at: "2026-01-01T00:00:00.000Z" },
    ]);
  });
});

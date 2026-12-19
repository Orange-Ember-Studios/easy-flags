import { describe, it, expect, vi, beforeEach } from "vitest";
import { FlagEvaluationService } from "./evaluation.service";
import { getRepositoryRegistry } from "@infrastructure/registry";
import type { Feature, FeatureFlag, AdvancedConfiguration } from "@domain/entities";

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: vi.fn(),
}));

describe("FlagEvaluationService", () => {
  let service: FlagEvaluationService;
  let mockFeatureRepo: any;
  let mockFlagRepo: any;
  let mockAdvancedConfigRepo: any;
  let mockTargetingRuleRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();
    
    mockFeatureRepo = { findByKey: vi.fn() };
    mockFlagRepo = { findByFeatureAndEnvironment: vi.fn() };
    mockAdvancedConfigRepo = { findByFeatureFlagId: vi.fn() };
    mockTargetingRuleRepo = { findByFeatureFlagId: vi.fn() };
    const mockApiKeyRepo = { findByKey: vi.fn().mockResolvedValue({ id: 1, environment_id: 1, key: "test-key" }) };
    const mockEnvironmentRepo = { findById: vi.fn().mockResolvedValue({ id: 1, space_id: 1 }) };

    (getRepositoryRegistry as any).mockReturnValue({
      getFeatureRepository: () => mockFeatureRepo,
      getFeatureFlagRepository: () => mockFlagRepo,
      getAdvancedConfigRepository: () => mockAdvancedConfigRepo,
      getTargetingRuleRepository: () => mockTargetingRuleRepo,
      getApiKeyRepository: () => mockApiKeyRepo,
      getEnvironmentRepository: () => mockEnvironmentRepo,
    });

    service = new FlagEvaluationService();
  });

  describe("Basic Toggle (is_enabled)", () => {
    it("should return false if flag is disabled", async () => {
      const feature: Feature = { id: 1, key: "test-feature", name: "Test", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: false, rollout_percentage: 100, created_at: "", updated_at: "" };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(null);

      const result = await service.evaluateFlag("test-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key" });

      expect(result.value).toBe(false);
    });

    it("should return true if flag is enabled and rollout is 100%", async () => {
      const feature: Feature = { id: 1, key: "test-feature", name: "Test", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(null);

      const result = await service.evaluateFlag("test-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key" });

      expect(result.value).toBe(true);
    });
  });

  describe("Rollout Percentage", () => {
    it("should be deterministic for a given user_id", async () => {
      const feature: Feature = { id: 1, key: "rollout-feature", name: "Rollout", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      // 50% rollout
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: true, rollout_percentage: 50, created_at: "", updated_at: "" };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(null);

      const result1 = await service.evaluateFlag("rollout-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key", userId: "user-3" });
      const result2 = await service.evaluateFlag("rollout-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key", userId: "user-3" });
      const resultA = await service.evaluateFlag("rollout-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key", userId: "user-1" });

      expect(result1.value).toBe(true);
      expect(result2.value).toBe(true);
      expect(resultA.value).toBe(false);
    });
  });

  describe("Scheduling", () => {
    it("should be disabled if current time is before start time", async () => {
      const feature: Feature = { id: 1, key: "scheduled-feature", name: "Scheduled", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" };
      
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);
      const startDate = futureDate.toISOString().split("T")[0];
      
      const advancedConfig: AdvancedConfiguration = {
        id: 1,
        feature_flag_id: 1,
        rollout_percentage: 100,
        scheduling_enabled: true,
        schedule_start_date: startDate,
        schedule_start_time: "00:00:00",
        created_at: "",
        updated_at: "",
        default_value: "true",
      };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(advancedConfig);

      const result = await service.evaluateFlag("scheduled-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key" });

      expect(result.value).toBe(false);
    });

    it("should be enabled if current time is within schedule", async () => {
      const feature: Feature = { id: 1, key: "scheduled-feature", name: "Scheduled", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" };
      
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      const startDate = pastDate.toISOString().split("T")[0];
      
      const advancedConfig: AdvancedConfiguration = {
        id: 1,
        feature_flag_id: 1,
        rollout_percentage: 100,
        scheduling_enabled: true,
        schedule_start_date: startDate,
        schedule_start_time: "00:00:00",
        created_at: "",
        updated_at: "",
        default_value: "true",
      };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(advancedConfig);

      const result = await service.evaluateFlag("scheduled-feature", { spaceId: 1, environmentId: 1, apiKey: "test-key" });

      expect(result.value).toBe(true);
    });
  });

  describe("Targeting Rules", () => {
    it("should return true if email domain matches rule", async () => {
      const feature: Feature = { id: 1, key: "targeting-feature", name: "Targeting", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" };
      
      const targetingRule = {
        id: 1,
        feature_flag_id: 1,
        rule_type: "email_domain",
        rule_value: "example.com",
        operator: "equals",
        created_at: "",
      };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue({ 
        id: 1, 
        feature_flag_id: 1, 
        rollout_percentage: 100, 
        scheduling_enabled: false,
        created_at: "",
        updated_at: "",
        default_value: "true",
      });
      mockTargetingRuleRepo.findByFeatureFlagId.mockResolvedValue([targetingRule]);

      const result = await service.evaluateFlag("targeting-feature", { 
        spaceId: 1, 
        environmentId: 1, 
        apiKey: "test-key",
        userId: "user-1",
        customContext: { email: "test@example.com" }
      });

      expect(result.value).toBe(true);
    });

    it("should return false if email domain does not match rule", async () => {
      const feature: Feature = { id: 1, key: "targeting-feature", name: "Targeting", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" };
      const flag: FeatureFlag = { id: 1, feature_id: 1, environment_id: 1, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" };
      
      const targetingRule = {
        id: 1,
        feature_flag_id: 1,
        rule_type: "email_domain",
        rule_value: "other.com",
        operator: "equals",
        created_at: "",
      };

      mockFeatureRepo.findByKey.mockResolvedValue(feature);
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(flag);
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue({ 
        id: 1, 
        feature_flag_id: 1, 
        rollout_percentage: 100, 
        scheduling_enabled: false,
        created_at: "",
        updated_at: "",
        default_value: "true",
      });
      mockTargetingRuleRepo.findByFeatureFlagId.mockResolvedValue([targetingRule]);

      const result = await service.evaluateFlag("targeting-feature", { 
        spaceId: 1, 
        environmentId: 1, 
        apiKey: "test-key",
        userId: "user-1",
        customContext: { email: "test@example.com" }
      });

      expect(result.value).toBe(false);
    });

    it("should match user_id with contains operator", async () => {
      const targetingRule = {
        id: 1,
        feature_flag_id: 1,
        rule_type: "user_id",
        rule_value: "vip",
        operator: "contains",
        created_at: "",
      };

      mockFeatureRepo.findByKey.mockResolvedValue({ id: 1, key: "targeting-feature", space_id: 1, type: "boolean", default_value: "false" });
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue({ id: 1, is_enabled: true, rollout_percentage: 100, value: "true" });
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(null);
      mockTargetingRuleRepo.findByFeatureFlagId.mockResolvedValue([targetingRule]);

      const result = await service.evaluateFlag("targeting-feature", { 
        spaceId: 1, 
        environmentId: 1, 
        apiKey: "test-key",
        userId: "user-vip-123"
      });

      expect(result.value).toBe(true);
    });

    it("should match user_segment with equals operator", async () => {
      const targetingRule = {
        id: 1,
        feature_flag_id: 1,
        rule_type: "user_segment",
        rule_value: "beta-testers",
        operator: "equals",
        created_at: "",
      };

      mockFeatureRepo.findByKey.mockResolvedValue({ id: 1, key: "targeting-feature", space_id: 1, type: "boolean", default_value: "false" });
      mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue({ id: 1, is_enabled: true, rollout_percentage: 100, value: "true" });
      mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(null);
      mockTargetingRuleRepo.findByFeatureFlagId.mockResolvedValue([targetingRule]);

      const result = await service.evaluateFlag("targeting-feature", { 
        spaceId: 1, 
        environmentId: 1, 
        apiKey: "test-key",
        userId: "user-1",
        customContext: { segment: "beta-testers" }
      });

      expect(result.value).toBe(true);
    });
  });
});

describe("FlagEvaluationService bug fixes", () => {
  let service: FlagEvaluationService;
  let mockFeatureRepo: any;
  let mockFlagRepo: any;
  let mockAdvancedConfigRepo: any;
  let mockTargetingRuleRepo: any;
  let mockApiKeyRepo: any;
  let mockEnvironmentRepo: any;

  const CTX = { spaceId: 1, environmentId: 2, apiKey: "sk_ok" };

  function setup(opts: any = {}) {
    mockFeatureRepo = { findByKey: vi.fn() };
    mockFlagRepo = { findByFeatureAndEnvironment: vi.fn() };
    mockAdvancedConfigRepo = { findByFeatureFlagId: vi.fn() };
    mockTargetingRuleRepo = { findByFeatureFlagId: vi.fn() };
    mockApiKeyRepo = { findByKey: vi.fn() };
    mockEnvironmentRepo = { findById: vi.fn(), findByApiKey: vi.fn() };
    (getRepositoryRegistry as any).mockReturnValue({
      getFeatureRepository: () => mockFeatureRepo,
      getFeatureFlagRepository: () => mockFlagRepo,
      getAdvancedConfigRepository: () => mockAdvancedConfigRepo,
      getTargetingRuleRepository: () => mockTargetingRuleRepo,
      getApiKeyRepository: () => mockApiKeyRepo,
      getEnvironmentRepository: () => mockEnvironmentRepo,
    });
    mockApiKeyRepo.findByKey.mockResolvedValue(
      opts.apiKeyRow === undefined ? { id: 9, environment_id: 2, key: "sk_ok" } : opts.apiKeyRow,
    );
    mockEnvironmentRepo.findById.mockResolvedValue(
      opts.environmentRow === undefined ? { id: 2, space_id: 1 } : opts.environmentRow,
    );
    mockEnvironmentRepo.findByApiKey.mockResolvedValue(opts.envByApiKey ?? null);
    mockFeatureRepo.findByKey.mockResolvedValue(
      opts.feature === undefined
        ? { id: 1, key: opts.featureKey || "rollout-feature", name: "F", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" }
        : opts.feature,
    );
    mockFlagRepo.findByFeatureAndEnvironment.mockResolvedValue(
      opts.flag === undefined
        ? { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" }
        : opts.flag,
    );
    mockAdvancedConfigRepo.findByFeatureFlagId.mockResolvedValue(opts.advancedConfig ?? null);
    mockTargetingRuleRepo.findByFeatureFlagId.mockResolvedValue(opts.rules ?? []);
    service = new FlagEvaluationService();
  }

  it("EVAL-02 rejects unknown api key", async () => {
    setup({ apiKeyRow: null });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, apiKey: "***" });
    expect(result.error).toContain("Unauthorized");
    expect(result.featureId).toBeUndefined();
  });

  it("EVAL-02 rejects api key from another environment", async () => {
    setup({ apiKeyRow: { id: 9, environment_id: 99, key: "sk_other" } });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, apiKey: "sk_other" });
    expect(result.error).toContain("Unauthorized");
  });

  it("EVAL-02 rejects api key whose environment belongs to another space", async () => {
    setup({ environmentRow: { id: 2, space_id: 777 } });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, spaceId: 1 });
    expect(result.error).toContain("Unauthorized");
  });

  it("EVAL-02 authenticates with environment api_key when api_keys has no row", async () => {
    setup({ apiKeyRow: null, envByApiKey: { id: 2, space_id: 1, api_key: "env_key_ok" } });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, apiKey: "env_key_ok" });
    expect(result.error).toBeUndefined();
    expect(result.value).toBe(true);
  });

  it("EVAL-02 environment api_key from another space is rejected as wrong space", async () => {
    setup({ apiKeyRow: null, envByApiKey: { id: 2, space_id: 777, api_key: "env_key_other" } });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, apiKey: "env_key_other" });
    expect(result.error).toContain("does not belong to this space");
  });

  it("EVAL-02 environment api_key for another environment is rejected as invalid", async () => {
    setup({ apiKeyRow: null, envByApiKey: { id: 99, space_id: 1, api_key: "env_key_other_env" } });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, apiKey: "env_key_other_env" });
    expect(result.error).toContain("invalid api key");
  });

  it("EVAL-02 unknown key with no environment api_key match is invalid", async () => {
    setup({ apiKeyRow: null, envByApiKey: null });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, apiKey: "nope" });
    expect(result.error).toContain("invalid api key");
  });

  it("EVAL-03 excluded user does not get default_value payload", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 50, value: "false", created_at: "", updated_at: "" },
      advancedConfig: { id: 1, feature_flag_id: 1, rollout_percentage: 50, scheduling_enabled: false, default_value: "true", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe(false);
  });

  it("EVAL-03 included user gets payload from default_value", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: "false", created_at: "", updated_at: "" },
      advancedConfig: { id: 1, feature_flag_id: 1, rollout_percentage: 100, scheduling_enabled: false, default_value: "true", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe(true);
  });

  it("EVAL-04 anonymous rollout without stable id is deterministic false for <100", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 50, created_at: "", updated_at: "" },
    });
    const r1 = await service.evaluateFlag("rollout-feature", { ...CTX });
    const r2 = await service.evaluateFlag("rollout-feature", { ...CTX });
    expect(r1.value).toBe(false);
    expect(r2.value).toBe(false);
  });

  it("EVAL-04 anonymous rollout uses stable context identifier when provided", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 50, created_at: "", updated_at: "" },
    });
    const r1 = await service.evaluateFlag("rollout-feature", { ...CTX, customContext: { anon_id: "anon-1" } });
    const r2 = await service.evaluateFlag("rollout-feature", { ...CTX, customContext: { anon_id: "anon-1" } });
    expect(r1.value).toBe(true);
    expect(r2.value).toBe(true);
  });

  it("EVAL-05 string flag keeps numeric-looking value as string", async () => {
    setup({
      feature: { id: 1, key: "string-feature", name: "S", type: "string", default_value: "42", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: "42", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("string-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe("42");
  });

  it("EVAL-05 string flag keeps 'true' as string", async () => {
    setup({
      feature: { id: 1, key: "string-feature", name: "S", type: "string", default_value: "true", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: "true", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("string-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe("true");
  });

  it("EVAL-05 json flag parses object payload", async () => {
    setup({
      feature: { id: 1, key: "json-feature", name: "J", type: "json", default_value: "{}", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: '{"theme":"dark"}', created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("json-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toEqual({ theme: "dark" });
  });

  it("EVAL-05 json flag with invalid JSON falls back to raw string", async () => {
    setup({
      feature: { id: 1, key: "json-feature", name: "J", type: "json", default_value: "{}", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: "not-json", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("json-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe("not-json");
  });

  it("EVAL-05 boolean flag parses 'false' payload for included user", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: "false", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe(false);
  });

  it("EVAL-05 empty default_value does not fall through via || semantics", async () => {
    setup({
      feature: { id: 1, key: "string-feature", name: "S", type: "string", default_value: "fallback", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: "flag-value", created_at: "", updated_at: "" },
      advancedConfig: { id: 1, feature_flag_id: 1, rollout_percentage: 100, scheduling_enabled: false, default_value: "", created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("string-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe("");
  });

  it("EVAL-06 anagrams fall in different buckets", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 80, created_at: "", updated_at: "" },
    });
    const a = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-12" });
    const b = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-21" });
    expect(a.value).toBe(false);
    expect(b.value).toBe(true);
  });

  it("EVAL-06 flag key seeds the bucket", async () => {
    setup({
      feature: { id: 1, key: "other-feature", name: "O", type: "boolean", default_value: "false", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 20, created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("other-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe(false);
  });

  it("EVAL-07 naive schedule time is interpreted as UTC", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" },
      advancedConfig: { id: 1, feature_flag_id: 1, rollout_percentage: 100, scheduling_enabled: true, schedule_start_date: "2099-01-01", schedule_start_time: "09:00:00", default_value: "true", created_at: "", updated_at: "" },
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2099-01-01T08:00:00Z"));
    try {
      const before = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
      expect(before.value).toBe(false);
      vi.setSystemTime(new Date("2099-01-01T09:00:00Z"));
      const at = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
      expect(at.value).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("EVAL-08 rollout window in the future excludes everyone", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" },
      advancedConfig: { id: 1, feature_flag_id: 1, rollout_percentage: 100, rollout_start_date: "2099-01-02", scheduling_enabled: false, default_value: "true", created_at: "", updated_at: "" },
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2099-01-01T12:00:00Z"));
    try {
      const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
      expect(result.value).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("EVAL-08 rollout window in the past excludes everyone", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, created_at: "", updated_at: "" },
      advancedConfig: { id: 1, feature_flag_id: 1, rollout_percentage: 100, rollout_end_date: "2098-12-31", scheduling_enabled: false, default_value: "true", created_at: "", updated_at: "" },
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2099-01-01T12:00:00Z"));
    try {
      const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
      expect(result.value).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("EVAL-09 greater_than falls back to lexicographic comparison", async () => {
    setup({
      rules: [{ id: 1, feature_flag_id: 1, rule_type: "user_segment", rule_value: "alpha", operator: "greater_than", created_at: "" }],
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1", customContext: { segment: "beta-testers" } });
    expect(result.value).toBe(true);
  });

  it("EVAL-09 greater_than numeric still compares numerically", async () => {
    setup({
      rules: [{ id: 1, feature_flag_id: 1, rule_type: "user_id", rule_value: "20", operator: "greater_than", created_at: "" }],
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "100" });
    expect(result.value).toBe(true);
  });

  it("EVAL-09 email_domain equals is case-insensitive", async () => {
    setup({
      rules: [{ id: 1, feature_flag_id: 1, rule_type: "email_domain", rule_value: "example.com", operator: "equals", created_at: "" }],
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1", customContext: { email: "Test@Example.COM" } });
    expect(result.value).toBe(true);
  });

  it("EVAL-10 percentage rule without userId uses stable anon bucket not literal anonymous", async () => {
    setup({
      rules: [{ id: 1, feature_flag_id: 1, rule_type: "percentage", rule_value: "50", operator: "equals", created_at: "" }],
    });
    const r1 = await service.evaluateFlag("targeting-feature", { ...CTX });
    const r2 = await service.evaluateFlag("targeting-feature", { ...CTX });
    expect(r1.value).toBe(false);
    expect(r2.value).toBe(false);
  });

  it("EVAL-10 percentage rule with anon_id uses that identifier", async () => {
    setup({
      rules: [{ id: 1, feature_flag_id: 1, rule_type: "percentage", rule_value: "50", operator: "equals", created_at: "" }],
    });
    const result = await service.evaluateFlag("targeting-feature", { ...CTX, customContext: { anon_id: "anon-1" } });
    expect(result.value).toBe(true);
  });

  it("EVAL-10 percentage rule ignores non-equals operators", async () => {
    setup({
      rules: [{ id: 1, feature_flag_id: 1, rule_type: "percentage", rule_value: "50", operator: "greater_than", created_at: "" }],
    });
    const result = await service.evaluateFlag("targeting-feature", { ...CTX, userId: "user-1" });
    expect(result.value).toBe(false);
  });

  it("EVAL-13 result reports inclusion separately from payload", async () => {
    setup({
      feature: { id: 1, key: "json-feature", name: "J", type: "json", default_value: "{}", space_id: 1, created_at: "", updated_at: "" },
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: true, rollout_percentage: 100, value: '{"theme":"dark"}', created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("json-feature", { ...CTX, userId: "user-1" });
    expect(result.included).toBe(true);
    expect(result.value).toEqual({ theme: "dark" });
  });

  it("EVAL-13 excluded result reports included=false", async () => {
    setup({
      flag: { id: 1, feature_id: 1, environment_id: 2, is_enabled: false, rollout_percentage: 100, created_at: "", updated_at: "" },
    });
    const result = await service.evaluateFlag("rollout-feature", { ...CTX, userId: "user-1" });
    expect(result.included).toBe(false);
  });
});


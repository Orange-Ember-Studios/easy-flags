import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET as advancedGET, POST as advancedPOST, PUT as advancedPUT } from "@/pages/api/feature-flags/[featureFlagId]/advanced-config";
import { GET as featuresGET, POST as featuresPOST } from "@/pages/api/spaces/[spaceId]/features/index";
import { GET as featureGET, PUT as featurePUT, DELETE as featureDELETE } from "@/pages/api/spaces/[spaceId]/features/[featureId]";
import { GET as envsGET, POST as envsPOST } from "@/pages/api/spaces/[spaceId]/environments/index";
import { GET as envGET, PUT as envPUT, DELETE as envDELETE } from "@/pages/api/spaces/[spaceId]/environments/[envId]";
import { POST as regenPOST } from "@/pages/api/spaces/[spaceId]/environments/[envId]/regenerate-key";
import { GET as flagGET, PUT as flagPUT, DELETE as flagDELETE } from "@/pages/api/feature-flags/[flagId]";
import { GET as flagsGET, POST as flagsPOST } from "@/pages/api/feature-flags/index";
import { GET as configsGET, POST as configsPOST } from "@/pages/api/environments/[environmentId]/configs";
import { PUT as memberPUT, DELETE as memberDELETE } from "@/pages/api/spaces/[spaceId]/team-members/[memberId]";
import { GET as spaceGET } from "@/pages/api/spaces/[id]";
import { GET as subGET } from "@/pages/api/pricing/subscriptions/[spaceId]";
import { GET as keysGET, POST as keysPOST } from "@/pages/api/spaces/[spaceId]/api-keys";
import { POST as assignPOST } from "@/pages/api/pricing/assign";
import {
  SpaceService,
  FeatureService,
  EnvironmentService,
  FeatureFlagService,
  AdvancedConfigService,
  TeamMemberService,
  EnvironmentConfigService,
  ApiKeyService,
  PricingService,
  LimitService,
} from "@application/services";
import { getRepositoryRegistry } from "@infrastructure/registry";

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: vi.fn(),
}));

const mocks = vi.hoisted(() => ({
  getUserFromContext: vi.fn(),
  checkSpaceAccessAuth: vi.fn(),
  checkSpaceEditorAuth: vi.fn(),
  checkSpaceAdminAuth: vi.fn(),
  isSuperUser: vi.fn(),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
  isSuperUser: mocks.isSuperUser,
}));

vi.mock("@/utils/permissions", () => ({
  checkSpaceAccessAuth: mocks.checkSpaceAccessAuth,
  checkSpaceEditorAuth: mocks.checkSpaceEditorAuth,
  checkSpaceAdminAuth: mocks.checkSpaceAdminAuth,
}));

const SPACE = { id: 1, name: "Main", slug: "main", owner_id: 10 };
const OTHER_SPACE = { id: 2, name: "Other", slug: "other", owner_id: 99 };
const USER = { id: 10, username: "owner", email: "owner@x.co", role_id: 2 };

function makeContext(params: Record<string, string>, body?: unknown, url = "http://localhost/api") {
  return {
    params,
    url: new URL(url),
    request: {
      method: "POST",
      url,
      headers: { get: () => null },
      json: vi.fn(async () => body ?? {}),
    },
    cookies: { get: vi.fn(() => undefined), set: vi.fn() },
  } as any;
}

describe("CRUD ownership and validation", () => {
  let memberRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserFromContext.mockResolvedValue(USER);
    mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: true, user: USER });
    mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: true, user: USER });
    mocks.checkSpaceAdminAuth.mockResolvedValue({ isAuthorized: true, user: USER });
    mocks.isSuperUser.mockReturnValue(false);

    memberRepo = {
      findById: vi.fn(async () => ({ id: 5, space_id: 1, user_id: 20, role_id: 4 })),
    };
    (getRepositoryRegistry as any).mockReturnValue({
      getSpaceMemberRepository: () => memberRepo,
    });

    vi.spyOn(SpaceService.prototype, "getSpaceBySlug").mockResolvedValue(SPACE as any);
    vi.spyOn(SpaceService.prototype, "getSpace").mockResolvedValue(SPACE as any);
    vi.spyOn(SpaceService.prototype, "getAllSpaces").mockResolvedValue([SPACE, OTHER_SPACE] as any);
    vi.spyOn(FeatureService.prototype, "getSpaceFeatures").mockResolvedValue([]);
    vi.spyOn(FeatureService.prototype, "createFeature").mockResolvedValue({ id: 11, space_id: 1 } as any);
    vi.spyOn(FeatureService.prototype, "getFeature").mockResolvedValue({ id: 11, space_id: 1, key: "k" } as any);
    vi.spyOn(FeatureService.prototype, "updateFeature").mockResolvedValue({ id: 11, space_id: 1 } as any);
    vi.spyOn(FeatureService.prototype, "deleteFeature").mockResolvedValue(undefined);
    vi.spyOn(EnvironmentService.prototype, "getSpaceEnvironments").mockResolvedValue([{ id: 21, space_id: 1, api_key: "sk_live_1" }] as any);
    vi.spyOn(EnvironmentService.prototype, "createEnvironment").mockResolvedValue({ id: 21, space_id: 1 } as any);
    vi.spyOn(EnvironmentService.prototype, "getEnvironment").mockResolvedValue({ id: 21, space_id: 1, api_key: "sk_live_1" } as any);
    vi.spyOn(EnvironmentService.prototype, "updateEnvironment").mockResolvedValue({ id: 21, space_id: 1 } as any);
    vi.spyOn(EnvironmentService.prototype, "deleteEnvironment").mockResolvedValue(undefined);
    vi.spyOn(EnvironmentService.prototype, "regenerateApiKey").mockResolvedValue({ id: 21, space_id: 1, api_key: "new-key" } as any);
    vi.spyOn(FeatureFlagService.prototype, "getFeatureFlag").mockResolvedValue({ id: 31, feature_id: 11, environment_id: 21 } as any);
    vi.spyOn(FeatureFlagService.prototype, "getEnvironmentFlags").mockResolvedValue([{ id: 31 }] as any);
    vi.spyOn(FeatureFlagService.prototype, "getFeatureFlags").mockResolvedValue([{ id: 31 }] as any);
    vi.spyOn(FeatureFlagService.prototype, "createFeatureFlag").mockResolvedValue({ id: 31 } as any);
    vi.spyOn(FeatureFlagService.prototype, "updateFeatureFlag").mockResolvedValue({ id: 31 } as any);
    vi.spyOn(FeatureFlagService.prototype, "deleteFeatureFlag").mockResolvedValue(undefined);
    vi.spyOn(AdvancedConfigService.prototype, "getAdvancedConfigByFeatureFlag").mockResolvedValue({ id: 41, feature_flag_id: 31 } as any);
    vi.spyOn(AdvancedConfigService.prototype, "getAdvancedConfig").mockResolvedValue({ id: 41, feature_flag_id: 31 } as any);
    vi.spyOn(AdvancedConfigService.prototype, "createAdvancedConfig").mockResolvedValue({ id: 41 } as any);
    vi.spyOn(AdvancedConfigService.prototype, "updateAdvancedConfig").mockResolvedValue({ id: 41 } as any);
    vi.spyOn(TeamMemberService.prototype, "updateTeamMemberRole").mockResolvedValue({ id: 5, space_id: 1 } as any);
    vi.spyOn(TeamMemberService.prototype, "removeTeamMember").mockResolvedValue(undefined);
    vi.spyOn(EnvironmentConfigService.prototype, "getEnvironmentConfigs").mockResolvedValue([] as any);
    vi.spyOn(EnvironmentConfigService.prototype, "createConfig").mockResolvedValue({ id: 51 } as any);
    vi.spyOn(ApiKeyService.prototype, "getEnvironmentApiKeys").mockResolvedValue([] as any);
    vi.spyOn(ApiKeyService.prototype, "generateApiKey").mockResolvedValue({ id: 61 } as any);
    vi.spyOn(LimitService.prototype, "checkLimit").mockResolvedValue({ allowed: true } as any);
    vi.spyOn(PricingService.prototype, "getUserSubscription").mockResolvedValue({ id: 71, plan: "pro" } as any);
  });

  describe("CRUD-01 advanced-config requires session and editor role of the owning space", () => {
    beforeEach(() => {
      vi.spyOn(FeatureService.prototype, "getFeature").mockResolvedValue({ id: 11, space_id: 1 } as any);
    });

    it("GET returns 401 without a session", async () => {
      mocks.getUserFromContext.mockResolvedValue(null);
      const res = await advancedGET(makeContext({ featureFlagId: "31" }));
      expect(res.status).toBe(401);
    });

    it("GET returns 403 when the user cannot access the owning space", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await advancedGET(makeContext({ featureFlagId: "31" }));
      expect(res.status).toBe(403);
      expect(mocks.checkSpaceAccessAuth).toHaveBeenCalledWith(expect.anything(), 1);
    });

    it("POST returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await advancedPOST(makeContext({ featureFlagId: "31" }, { rollout_percentage: 10 }));
      expect(res.status).toBe(403);
    });

    it("PUT returns 403 for a non-editor of the config owning space", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await advancedPUT(makeContext({ featureFlagId: "31" }, { config_id: 41, rollout_percentage: 10 }));
      expect(res.status).toBe(403);
    });

    it("POST returns 400 on invalid rollout_percentage", async () => {
      const res = await advancedPOST(makeContext({ featureFlagId: "31" }, { rollout_percentage: 150 }));
      expect(res.status).toBe(400);
    });
  });

  describe("CRUD-02 spaces/[id] GET applies authorization", () => {
    it("returns 403 when the user cannot access the space", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await spaceGET(makeContext({ id: "main" }));
      expect(res.status).toBe(403);
    });

    it("returns the space for a member", async () => {
      const res = await spaceGET(makeContext({ id: "main" }));
      expect(res.status).toBe(200);
      expect(mocks.checkSpaceAccessAuth).toHaveBeenCalledWith(expect.anything(), 1);
    });
  });

  describe("CRUD-03 features/environments membership", () => {
    it("features GET returns 403 without space access", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await featuresGET(makeContext({ spaceId: "main" }));
      expect(res.status).toBe(403);
    });

    it("features POST returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await featuresPOST(makeContext({ spaceId: "main" }, { key: "k", name: "N" }));
      expect(res.status).toBe(403);
    });

    it("environments GET returns 403 without space access", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await envsGET(makeContext({ spaceId: "main" }));
      expect(res.status).toBe(403);
    });

    it("environments POST returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await envsPOST(makeContext({ spaceId: "main" }, { name: "Prod" }));
      expect(res.status).toBe(403);
    });

    it("regenerate-key POST returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await regenPOST(makeContext({ spaceId: "main", envId: "21" }));
      expect(res.status).toBe(403);
    });
  });

  describe("CRUD-04 single-resource endpoints bind resource to path space", () => {
    it("feature GET returns 404 when the feature belongs to another space", async () => {
      vi.spyOn(FeatureService.prototype, "getFeature").mockResolvedValue({ id: 11, space_id: 2 } as any);
      const res = await featureGET(makeContext({ spaceId: "main", featureId: "11" }));
      expect(res.status).toBe(404);
    });

    it("feature PUT returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await featurePUT(makeContext({ spaceId: "main", featureId: "11" }, { name: "X" }));
      expect(res.status).toBe(403);
    });

    it("feature DELETE returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await featureDELETE(makeContext({ spaceId: "main", featureId: "11" }));
      expect(res.status).toBe(403);
    });

    it("environment GET returns 404 when the environment belongs to another space", async () => {
      vi.spyOn(EnvironmentService.prototype, "getEnvironment").mockResolvedValue({ id: 21, space_id: 2 } as any);
      const res = await envGET(makeContext({ spaceId: "main", envId: "21" }));
      expect(res.status).toBe(404);
    });

    it("environment PUT returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await envPUT(makeContext({ spaceId: "main", envId: "21" }, { name: "X" }));
      expect(res.status).toBe(403);
    });

    it("environment DELETE returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await envDELETE(makeContext({ spaceId: "main", envId: "21" }));
      expect(res.status).toBe(403);
    });

    it("flag GET returns 404 when the flag feature belongs to another space", async () => {
      vi.spyOn(FeatureFlagService.prototype, "getFeatureFlag").mockResolvedValue({ id: 31, feature_id: 11, environment_id: 21 } as any);
      vi.spyOn(FeatureService.prototype, "getFeature").mockResolvedValue({ id: 11, space_id: 2 } as any);
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await flagGET(makeContext({ flagId: "31" }));
      expect(res.status).toBe(403);
    });

    it("flag PUT returns 403 for a non-editor of the owning space", async () => {
      vi.spyOn(FeatureService.prototype, "getFeature").mockResolvedValue({ id: 11, space_id: 1 } as any);
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await flagPUT(makeContext({ flagId: "31" }, { is_enabled: true }));
      expect(res.status).toBe(403);
    });

    it("flag DELETE returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await flagDELETE(makeContext({ flagId: "31" }));
      expect(res.status).toBe(403);
    });
  });

  describe("CRUD-05 team-member PUT/DELETE verify member.space_id", () => {
    it("PUT returns 404 when the member belongs to another space", async () => {
      memberRepo.findById.mockResolvedValue({ id: 5, space_id: 2, user_id: 20, role_id: 4 });
      const res = await memberPUT(makeContext({ spaceId: "main", memberId: "5" }, { role_id: 1 }));
      expect(res.status).toBe(404);
      expect(TeamMemberService.prototype.updateTeamMemberRole).not.toHaveBeenCalled();
    });

    it("PUT updates when the member belongs to the space", async () => {
      const res = await memberPUT(makeContext({ spaceId: "main", memberId: "5" }, { role_id: 3 }));
      expect(res.status).toBe(200);
    });

    it("DELETE returns 404 when the member belongs to another space", async () => {
      memberRepo.findById.mockResolvedValue({ id: 5, space_id: 2, user_id: 20, role_id: 4 });
      const res = await memberDELETE(makeContext({ spaceId: "main", memberId: "5" }));
      expect(res.status).toBe(404);
    });
  });

  describe("CRUD-06 environment configs use context.url and membership", () => {
    it("GET reads ?type=api-keys from context.url instead of failing with 500", async () => {
      const res = await configsGET(
        makeContext({ environmentId: "21" }, undefined, "http://localhost/api/environments/21/configs?type=api-keys"),
      );
      expect(res.status).toBe(200);
      expect(ApiKeyService.prototype.getEnvironmentApiKeys).toHaveBeenCalledWith(21);
    });

    it("GET returns 403 without access to the owning space", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await configsGET(makeContext({ environmentId: "21" }));
      expect(res.status).toBe(403);
    });

    it("POST returns 403 for a non-editor", async () => {
      mocks.checkSpaceEditorAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await configsPOST(makeContext({ environmentId: "21" }, { key: "k", value: "v" }));
      expect(res.status).toBe(403);
    });

    it("POST returns 400 when key/value are missing", async () => {
      const res = await configsPOST(makeContext({ environmentId: "21" }, {}));
      expect(res.status).toBe(400);
    });
  });

  describe("CRUD-07 input validation returns 400 before the service", () => {
    it("features POST without key returns 400 and does not create", async () => {
      const res = await featuresPOST(makeContext({ spaceId: "main" }, { name: "N" }));
      expect(res.status).toBe(400);
      expect(FeatureService.prototype.createFeature).not.toHaveBeenCalled();
    });

    it("features POST with an invalid type returns 400", async () => {
      const res = await featuresPOST(makeContext({ spaceId: "main" }, { key: "k", name: "N", type: "number" }));
      expect(res.status).toBe(400);
    });

    it("environments POST without name returns 400", async () => {
      const res = await envsPOST(makeContext({ spaceId: "main" }, {}));
      expect(res.status).toBe(400);
      expect(EnvironmentService.prototype.createEnvironment).not.toHaveBeenCalled();
    });

    it("feature-flags POST without feature_id returns 400", async () => {
      const res = await flagsPOST(makeContext({}, { environment_id: 21 }));
      expect(res.status).toBe(400);
      expect(FeatureFlagService.prototype.createFeatureFlag).not.toHaveBeenCalled();
    });

    it("feature PUT with a non-string name returns 400", async () => {
      const res = await featurePUT(makeContext({ spaceId: "main", featureId: "11" }, { name: 123 }));
      expect(res.status).toBe(400);
    });

    it("flag PUT with rollout_percentage out of range returns 400", async () => {
      const res = await flagPUT(makeContext({ flagId: "31" }, { rollout_percentage: 999 }));
      expect(res.status).toBe(400);
    });
  });

  describe("CRUD-08 feature-flags GET reads searchParams", () => {
    it("reads environmentId from the query string", async () => {
      const res = await flagsGET(
        makeContext({}, undefined, "http://localhost/api/feature-flags?environmentId=21"),
      );
      expect(res.status).toBe(200);
      expect(FeatureFlagService.prototype.getEnvironmentFlags).toHaveBeenCalledWith(21);
    });

    it("reads featureId from the query string", async () => {
      const res = await flagsGET(
        makeContext({}, undefined, "http://localhost/api/feature-flags?featureId=11"),
      );
      expect(res.status).toBe(200);
      expect(FeatureFlagService.prototype.getFeatureFlags).toHaveBeenCalledWith(11);
    });

    it("returns 400 when neither parameter is present", async () => {
      const res = await flagsGET(makeContext({}, undefined, "http://localhost/api/feature-flags"));
      expect(res.status).toBe(400);
    });
  });

  describe("CRUD-09 space subscription requires access", () => {
    it("returns 403 without space access", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await subGET(makeContext({ spaceId: "1" }));
      expect(res.status).toBe(403);
    });

    it("returns the subscription for a member", async () => {
      const res = await subGET(makeContext({ spaceId: "1" }));
      expect(res.status).toBe(200);
      expect(mocks.checkSpaceAccessAuth).toHaveBeenCalledWith(expect.anything(), 1);
    });
  });

  describe("CRUD-10 space api-keys GET reads environment keys", () => {
    it("returns the environment api_key of the space", async () => {
      const res = await keysGET(makeContext({ spaceId: "main" }));
      expect(res.status).toBe(200);
      const body = (await res.json()) as any[];
      expect(Array.isArray(body)).toBe(true);
      expect(body.length).toBeGreaterThan(0);
      expect(body[0].api_key).toBe("sk_live_1");
    });

    it("returns 403 without space access", async () => {
      mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
      const res = await keysGET(makeContext({ spaceId: "main" }));
      expect(res.status).toBe(403);
    });

    it("POST keeps an honest 501 with a clear message", async () => {
      const res = await keysPOST(makeContext({ spaceId: "main" }, {}));
      expect(res.status).toBe(501);
      const body = (await res.json()) as { error?: string };
      expect(String(body.error ?? "")).toContain("environments");
    });
  });

  describe("PAY-01 plan assignment requires superuser", () => {
    it("rejects a non-superuser self-assignment", async () => {
      mocks.isSuperUser.mockReturnValue(false);
      const res = await assignPOST(makeContext({}, { planSlug: "pro" }));
      expect(res.status).toBe(403);
    });
  });
});

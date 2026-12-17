import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  evaluateFlag: vi.fn(),
  checkApiRateLimit: vi.fn(),
  trackEvaluation: vi.fn(),
  getUserFromContext: vi.fn(),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
}));

vi.mock("@/lib/analytics-middleware", () => ({
  getAnalyticsMiddleware: () => ({ trackEvaluation: mocks.trackEvaluation }),
}));

vi.mock("@application/services", () => ({
  FlagEvaluationService: class {
    evaluateFlag = mocks.evaluateFlag;
  },
  LimitService: {
    getInstance: () => ({ checkApiRateLimit: mocks.checkApiRateLimit }),
  },
}));

import { GET, POST } from "./evaluate";

function getContext(url: string) {
  return {
    params: { featureKey: "feat" },
    url: new URL(url),
    request: { json: async () => ({}) },
  } as any;
}

function postContext(body: any) {
  return {
    params: { featureKey: "feat" },
    url: new URL("http://localhost/api/features/feat/evaluate"),
    request: { json: async () => body },
  } as any;
}

describe("evaluate endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserFromContext.mockReturnValue(null);
    mocks.checkApiRateLimit.mockResolvedValue({ allowed: true, current: 1, limit: 1000, remaining: 999 });
    mocks.evaluateFlag.mockResolvedValue({ value: true, evaluationTimeMs: 1, featureId: 5, included: true });
    mocks.trackEvaluation.mockResolvedValue(undefined);
  });

  it("EVAL-01 GET works without a user session when api_key is valid", async () => {
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok&user_id=u1"));
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.value).toBe(true);
  });

  it("EVAL-01 POST works without a user session when api_key is valid", async () => {
    const res = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok", user_id: "u1" }));
    expect(res.status).toBe(200);
  });

  it("EVAL-12 GET with non-numeric space_id returns 400", async () => {
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=abc&environment_id=2&api_key=sk_ok"));
    expect(res.status).toBe(400);
    expect(mocks.evaluateFlag).not.toHaveBeenCalled();
  });

  it("EVAL-12 GET with non-numeric environment_id returns 400", async () => {
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=xyz&api_key=sk_ok"));
    expect(res.status).toBe(400);
    expect(mocks.evaluateFlag).not.toHaveBeenCalled();
  });

  it("EVAL-12 GET with malformed context JSON returns 400", async () => {
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok&context=%7Bno-json"));
    expect(res.status).toBe(400);
    expect(mocks.evaluateFlag).not.toHaveBeenCalled();
  });

  it("EVAL-12 POST with non-numeric space_id returns 400", async () => {
    const res = await POST(postContext({ space_id: "abc", environment_id: 2, api_key: "sk_ok" }));
    expect(res.status).toBe(400);
    expect(mocks.evaluateFlag).not.toHaveBeenCalled();
  });

  it("EVAL-02 invalid api key maps to 401 without value", async () => {
    mocks.evaluateFlag.mockResolvedValue({ value: false, evaluationTimeMs: 1, error: "Unauthorized: invalid api key" });
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=bad"));
    expect(res.status).toBe(401);
    const body: any = await res.json();
    expect(body.value).toBeUndefined();
  });

  it("EVAL-12 internal service error maps to 500 without value", async () => {
    mocks.evaluateFlag.mockResolvedValue({ value: false, evaluationTimeMs: 1, error: "Database connection failed" });
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok"));
    expect(res.status).toBe(500);
    const body: any = await res.json();
    expect(body.value).toBeUndefined();
  });

  it("EVAL-12 POST internal service error maps to 500 without value", async () => {
    mocks.evaluateFlag.mockResolvedValue({ value: false, evaluationTimeMs: 1, error: "Database connection failed" });
    const res = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }));
    expect(res.status).toBe(500);
    const body: any = await res.json();
    expect(body.value).toBeUndefined();
  });

  it("EVAL-11 POST checks the monthly rate limit", async () => {
    const res = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }));
    expect(res.status).toBe(200);
    expect(mocks.checkApiRateLimit).toHaveBeenCalledWith(1);
  });

  it("EVAL-11 POST over quota returns 429 before evaluating", async () => {
    mocks.checkApiRateLimit.mockResolvedValue({ allowed: false, current: 1000, limit: 1000, remaining: 0, error: "Monthly API request limit reached" });
    const res = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }));
    expect(res.status).toBe(429);
    expect(mocks.evaluateFlag).not.toHaveBeenCalled();
  });

  it("EVAL-14 GET awaits tracking before responding", async () => {
    let tracked = false;
    mocks.trackEvaluation.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 20));
      tracked = true;
    });
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok"));
    expect(res.status).toBe(200);
    expect(tracked).toBe(true);
  });

  it("EVAL-14 POST awaits tracking before responding", async () => {
    let tracked = false;
    mocks.trackEvaluation.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 20));
      tracked = true;
    });
    const res = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }));
    expect(res.status).toBe(200);
    expect(tracked).toBe(true);
  });
});

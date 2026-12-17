import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  evaluateFlag: vi.fn(),
  checkApiRateLimit: vi.fn(),
  trackEvaluation: vi.fn(),
  getUserFromContext: vi.fn(),
  findSpaceById: vi.fn(),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
}));

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: () => ({
    getSpaceRepository: () => ({ findById: mocks.findSpaceById }),
  }),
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

import { GET, OPTIONS, POST } from "./evaluate";

function getContext(url: string, origin?: string) {
  return {
    params: { featureKey: "feat" },
    url: new URL(url),
    request: {
      json: async () => ({}),
      headers: new Headers(origin ? { Origin: origin } : {}),
    },
  } as any;
}

function postContext(body: any, origin?: string) {
  return {
    params: { featureKey: "feat" },
    url: new URL("http://localhost/api/features/feat/evaluate"),
    request: {
      method: "POST",
      json: async () => body,
      headers: new Headers(origin ? { Origin: origin } : {}),
    },
  } as any;
}

describe("evaluate endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserFromContext.mockReturnValue(null);
    mocks.checkApiRateLimit.mockResolvedValue({ allowed: true, current: 1, limit: 1000, remaining: 999 });
    mocks.evaluateFlag.mockResolvedValue({ value: true, evaluationTimeMs: 1, featureId: 5, included: true });
    mocks.trackEvaluation.mockResolvedValue(undefined);
    mocks.findSpaceById.mockResolvedValue(null);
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

  it("CORS-01 OPTIONS preflight returns 204 with allow headers", async () => {
    const res = await OPTIONS(getContext("http://localhost/api/features/feat/evaluate", "https://app.example.com"));
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example.com");
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type, Authorization");
    expect(res.headers.get("Access-Control-Max-Age")).toBe("86400");
    expect(res.headers.get("Vary")).toBe("Origin");
  });

  it("CORS-02 allowlist blocks origins that are not permitted", async () => {
    process.env.CORS_ALLOWED_ORIGINS = "https://app.example.com";
    try {
      const preflight = await OPTIONS(getContext("http://localhost/api/features/feat/evaluate", "https://evil.example.com"));
      expect(preflight.status).toBe(204);
      expect(preflight.headers.get("Access-Control-Allow-Origin")).toBeNull();

      const get = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://evil.example.com"));
      expect(get.headers.get("Access-Control-Allow-Origin")).toBeNull();

      const post = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }, "https://evil.example.com"));
      expect(post.headers.get("Access-Control-Allow-Origin")).toBeNull();
    } finally {
      delete process.env.CORS_ALLOWED_ORIGINS;
    }
  });

  it("CORS-03 allowlist permits configured origin", async () => {
    process.env.CORS_ALLOWED_ORIGINS = "https://app.example.com, https://other.example.com";
    try {
      const res = await OPTIONS(getContext("http://localhost/api/features/feat/evaluate", "https://other.example.com"));
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://other.example.com");
    } finally {
      delete process.env.CORS_ALLOWED_ORIGINS;
    }
  });

  it("CORS-04 GET response includes CORS headers", async () => {
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://app.example.com"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example.com");
    expect(res.headers.get("Vary")).toBe("Origin");
  });

  it("CORS-05 POST response includes CORS headers", async () => {
    const res = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }, "https://app.example.com"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example.com");
    expect(res.headers.get("Vary")).toBe("Origin");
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

  it("CORS-06 space allowlist blocks a foreign origin without CORS headers", async () => {
    mocks.findSpaceById.mockResolvedValue({ id: 1, allowed_domains: "app.example.com" });
    const get = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://evil.example.com"));
    expect(get.status).toBe(200);
    expect(get.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const post = await POST(postContext({ space_id: 1, environment_id: 2, api_key: "sk_ok" }, "https://evil.example.com"));
    expect(post.status).toBe(200);
    expect(post.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const preflight = await OPTIONS(getContext("http://localhost/api/features/feat/evaluate?space_id=1", "https://evil.example.com"));
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(preflight.headers.get("Access-Control-Allow-Methods")).toBeNull();
  });

  it("CORS-07 space allowlist reflects an allowed origin", async () => {
    mocks.findSpaceById.mockResolvedValue({ id: 1, allowed_domains: "app.example.com,admin.example.com" });
    const get = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://admin.example.com"));
    expect(get.status).toBe(200);
    expect(get.headers.get("Access-Control-Allow-Origin")).toBe("https://admin.example.com");

    const preflight = await OPTIONS(getContext("http://localhost/api/features/feat/evaluate?space_id=1", "https://admin.example.com"));
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("https://admin.example.com");
    expect(preflight.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
  });

  it("CORS-08 space allowlist does not include subdomains", async () => {
    mocks.findSpaceById.mockResolvedValue({ id: 1, allowed_domains: "example.com" });
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://sub.example.com"));
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("CORS-09 requests without Origin still succeed when the space has a list", async () => {
    mocks.findSpaceById.mockResolvedValue({ id: 1, allowed_domains: "app.example.com" });
    const res = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("CORS-10 space without a list falls back to the env allowlist", async () => {
    mocks.findSpaceById.mockResolvedValue({ id: 1, allowed_domains: null });
    process.env.CORS_ALLOWED_ORIGINS = "https://env.example.com";
    try {
      const blocked = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://app.example.com"));
      expect(blocked.headers.get("Access-Control-Allow-Origin")).toBeNull();

      const allowed = await GET(getContext("http://localhost/api/features/feat/evaluate?space_id=1&environment_id=2&api_key=sk_ok", "https://env.example.com"));
      expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe("https://env.example.com");
    } finally {
      delete process.env.CORS_ALLOWED_ORIGINS;
    }
  });
});
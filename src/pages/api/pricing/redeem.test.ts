import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getUserFromContext: vi.fn(async () => ({ id: 7 })),
  isSpaceEditor: vi.fn(async () => true),
  findById: vi.fn(),
  findBySlug: vi.fn(),
  findByUserIdMemberships: vi.fn(async () => [] as unknown[]),
  findByOwnerId: vi.fn(async () => [] as unknown[]),
  execute: vi.fn(async () => ({ rows: [] as unknown[] })),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
}));

vi.mock("@/utils/permissions", () => ({
  checkSpaceEditorAuth: async () => ({
    isAuthorized: await mocks.isSpaceEditor(),
    user: { id: 7 },
  }),
}));

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: () => ({
    getPricingPlanRepository: () => ({
      findBySlug: mocks.findBySlug,
    }),
    getSpaceRepository: () => ({
      findById: mocks.findById,
      findByOwnerId: mocks.findByOwnerId,
    }),
    getSpaceMemberRepository: () => ({
      findByUserId: mocks.findByUserIdMemberships,
    }),
  }),
}));

vi.mock("@/lib/db", () => ({
  getDatabase: async () => ({ execute: mocks.execute }),
}));

vi.mock("@/lib/env", () => ({
  EnvManager: { get: (key: string) => (key === "PAY_ORIGIN" ? "" : "") },
}));

import { POST } from "./redeem";

function postCtx(body: unknown) {
  return {
    request: {
      json: async () => body,
      headers: { get: () => null },
    },
    cookies: { get: () => undefined },
    params: {},
  } as never;
}

function makeCode(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `VMX1.${encoded}.sig`;
}

function payResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/pricing/redeem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserFromContext.mockResolvedValue({ id: 7 });
    mocks.isSpaceEditor.mockResolvedValue(true);
    mocks.findById.mockResolvedValue({ id: 42, owner_id: 7 });
    mocks.findBySlug.mockImplementation(async (slug: string) =>
      slug === "pro" ? { id: 3, slug: "pro" } : { id: 2, slug: "basic" },
    );
    mocks.execute.mockResolvedValue({ rows: [] });
    mocks.findByUserIdMemberships.mockResolvedValue([]);
    mocks.findByOwnerId.mockResolvedValue([]);
  });

  it("activates pro monthly on the requested space", async () => {
    const fetchMock = vi.fn(async () =>
      payResponse(200, {
        ok: true,
        packId: "promonthly",
        cores: 0,
        unlockAll: false,
        tid: "tx-1",
        per: "m",
        plan: "pro",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "easy-flags", p: "promonthly" }), spaceId: 42 }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { plan: string; period: string } };
    expect(body.data.plan).toBe("pro");
    expect(body.data.period).toBe("m");
    expect((fetchMock.mock.calls as unknown as [string][])[0]?.[0]).toBe(
      "https://pay.orangeember.com/api/unlock/redeem",
    );
    const sqlCalls = mocks.execute.mock.calls.map(
      (c: { sql: string }[]) => c[0].sql,
    );
    expect(sqlCalls.some((s: string) => s.includes("INSERT INTO space_subscriptions"))).toBe(true);
  });

  it("activates yearly period", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        payResponse(200, {
          ok: true,
          packId: "basicyearly",
          cores: 0,
          unlockAll: false,
          tid: "tx-2",
          per: "y",
          plan: "basic",
        }),
      ),
    );
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "easy-flags", p: "basicyearly" }), spaceId: 42 }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { plan: string; period: string } };
    expect(body.data.plan).toBe("basic");
    expect(body.data.period).toBe("y");
  });

  it("rejects codes for another product", async () => {
    const fetchMock = vi.fn(async () => payResponse(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "vacumix", p: "bolt500" }), spaceId: 42 }),
    );
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid signatures reported by the pay worker", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => payResponse(404, { error: "invalid_code" })),
    );
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "easy-flags", p: "promonthly" }), spaceId: 42 }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("invalid_code");
  });

  it("maps already redeemed to 409", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => payResponse(409, { error: "already_redeemed" })),
    );
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "easy-flags", p: "promonthly" }), spaceId: 42 }),
    );
    expect(res.status).toBe(409);
  });

  it("requires editor role", async () => {
    mocks.isSpaceEditor.mockResolvedValue(false);
    vi.stubGlobal("fetch", vi.fn(async () => payResponse(200, {})));
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "easy-flags", p: "promonthly" }), spaceId: 42 }),
    );
    expect(res.status).toBe(403);
  });

  it("resolves the space from membership when spaceId is omitted", async () => {
    mocks.findById.mockResolvedValue(null);
    mocks.findByUserIdMemberships.mockResolvedValue([{ space_id: 9 }]);
    mocks.execute.mockResolvedValue({ rows: [{ id: 5 }] });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        payResponse(200, {
          ok: true,
          packId: "promonthly",
          cores: 0,
          unlockAll: false,
          tid: "tx-3",
          per: "m",
          plan: "pro",
        }),
      ),
    );
    const res = await POST(
      postCtx({ code: makeCode({ v: 2, g: "easy-flags", p: "promonthly" }) }),
    );
    expect(res.status).toBe(200);
    const sqlCalls = mocks.execute.mock.calls.map(
      (c: { sql: string }[]) => c[0].sql,
    );
    expect(sqlCalls.some((s: string) => s.includes("UPDATE space_subscriptions"))).toBe(true);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getUserFromContext: vi.fn(),
  checkSpaceAccessAuth: vi.fn(),
  checkSpaceAdminAuth: vi.fn(),
  getSpaceBySlug: vi.fn(),
  updateAllowedDomains: vi.fn(),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
}));

vi.mock("@/utils/permissions", () => ({
  checkSpaceAccessAuth: mocks.checkSpaceAccessAuth,
  checkSpaceAdminAuth: mocks.checkSpaceAdminAuth,
}));

vi.mock("@application/services", () => ({
  SpaceService: class {
    getSpaceBySlug = mocks.getSpaceBySlug;
    updateAllowedDomains = mocks.updateAllowedDomains;
  },
}));

import { GET, PUT } from "./settings";

const USER = { id: 10, username: "owner", email: "owner@x.co", role_id: 2 };

function makeContext(method: string, body?: unknown) {
  return {
    params: { spaceId: "main" },
    request: {
      method,
      headers: new Headers(),
      json: async () => {
        if (body === undefined) throw new Error("no body");
        return body;
      },
    },
    cookies: { get: vi.fn(() => undefined), set: vi.fn() },
  } as any;
}

describe("space settings endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserFromContext.mockResolvedValue(USER);
    mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: true, user: USER });
    mocks.checkSpaceAdminAuth.mockResolvedValue({ isAuthorized: true, user: USER });
    mocks.getSpaceBySlug.mockResolvedValue({
      id: 1,
      name: "Main",
      slug: "main",
      owner_id: 10,
      allowed_domains: "app.example.com",
    });
    mocks.updateAllowedDomains.mockImplementation(async (_id: number, stored: string | null) => ({
      id: 1,
      name: "Main",
      slug: "main",
      owner_id: 10,
      allowed_domains: stored,
    }));
  });

  it("returns 401 without a session", async () => {
    mocks.getUserFromContext.mockResolvedValue(null);
    expect((await GET(makeContext("GET"))).status).toBe(401);
    expect((await PUT(makeContext("PUT", { allowed_domains: "" }))).status).toBe(401);
  });

  it("returns 404 for an unknown space", async () => {
    mocks.getSpaceBySlug.mockResolvedValue(null);
    expect((await GET(makeContext("GET"))).status).toBe(404);
  });

  it("returns 403 when the user cannot access the space", async () => {
    mocks.checkSpaceAccessAuth.mockResolvedValue({ isAuthorized: false, user: USER });
    expect((await GET(makeContext("GET"))).status).toBe(403);
  });

  it("returns 403 when a non-admin tries to write", async () => {
    mocks.checkSpaceAdminAuth.mockResolvedValue({ isAuthorized: false, user: USER });
    const res = await PUT(makeContext("PUT", { allowed_domains: "a.example.com" }));
    expect(res.status).toBe(403);
    expect(mocks.updateAllowedDomains).not.toHaveBeenCalled();
  });

  it("reads the current allowed domains", async () => {
    const res = await GET(makeContext("GET"));
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.data.allowed_domains).toEqual(["app.example.com"]);
  });

  it("saves normalized domains", async () => {
    const res = await PUT(
      makeContext("PUT", { allowed_domains: "App.Example.com\nhttps://admin.example.com:443/x" }),
    );
    expect(res.status).toBe(200);
    expect(mocks.updateAllowedDomains).toHaveBeenCalledWith(
      1,
      "app.example.com,admin.example.com",
    );
    const body: any = await res.json();
    expect(body.data.allowed_domains).toEqual(["app.example.com", "admin.example.com"]);
  });

  it("clears the list when empty", async () => {
    const res = await PUT(makeContext("PUT", { allowed_domains: "" }));
    expect(res.status).toBe(200);
    expect(mocks.updateAllowedDomains).toHaveBeenCalledWith(1, null);
  });

  it("rejects malformed domains", async () => {
    const res = await PUT(makeContext("PUT", { allowed_domains: "ok.example.com\nnot a domain" }));
    expect(res.status).toBe(400);
    expect(mocks.updateAllowedDomains).not.toHaveBeenCalled();
  });

  it("rejects wildcard domains", async () => {
    const res = await PUT(makeContext("PUT", { allowed_domains: "*.example.com" }));
    expect(res.status).toBe(400);
    expect(mocks.updateAllowedDomains).not.toHaveBeenCalled();
  });

  it("rejects a missing allowed_domains field", async () => {
    const res = await PUT(makeContext("PUT", {}));
    expect(res.status).toBe(400);
  });
});

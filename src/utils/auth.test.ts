import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  envGet: vi.fn(),
  getUserById: vi.fn(),
  dbExecute: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  EnvManager: { get: mocks.envGet },
}));

vi.mock("@/lib/auth-service", () => ({
  getUserById: mocks.getUserById,
}));

vi.mock("@/lib/db", () => ({
  getDatabase: vi.fn(async () => ({ execute: mocks.dbExecute })),
}));

function makeContext(token?: string) {
  return {
    request: {
      headers: {
        get: () => null,
      },
    },
    cookies: {
      get: (name: string) =>
        name === "ff_token" && token ? { value: token } : undefined,
      set: vi.fn(),
    },
  } as any;
}

function dbUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    username: "ada",
    email: "ada@example.com",
    role_id: 3,
    is_active: true,
    token_version: 2,
    ...overrides,
  };
}

describe("utils/auth", () => {
  let auth: typeof import("./auth");

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.envGet.mockImplementation((key: string) =>
      key === "JWT_SECRET" ? "test-secret" : "",
    );
    auth = await import("./auth");
  });

  describe("AUTH-02: JWT_SECRET", () => {
    it("throws when JWT_SECRET is missing instead of using a hardcoded fallback", async () => {
      mocks.envGet.mockImplementation(() => "");
      await expect(import("./auth?missing-secret" as string)).rejects.toThrow(/JWT_SECRET/);
    });

    it("does not verify tokens signed with the public fallback secret", async () => {
      const jwt = (await import("jsonwebtoken")).default;
      const forged = jwt.sign(
        { id: 1, username: "x", email: "x@x.co", role_id: 1 },
        "your-secret-key",
        { expiresIn: "1h" },
      );
      expect(auth.verifyToken(forged)).toBeNull();
    });
  });

  describe("AUTH-01: getUserFromContext checks token_version and is_active", () => {
    it("returns null when the token version does not match the database", async () => {
      const token = auth.signToken({
        id: 7,
        username: "ada",
        email: "ada@example.com",
        role_id: 3,
        token_version: 1,
      });
      mocks.getUserById.mockResolvedValue(dbUser({ token_version: 2 }));
      await expect(auth.getUserFromContext(makeContext(token))).resolves.toBeNull();
    });

    it("returns null for a deactivated user", async () => {
      const token = auth.signToken({
        id: 7,
        username: "ada",
        email: "ada@example.com",
        role_id: 3,
        token_version: 2,
      });
      mocks.getUserById.mockResolvedValue(dbUser({ is_active: false }));
      await expect(auth.getUserFromContext(makeContext(token))).resolves.toBeNull();
    });

    it("returns null when the user no longer exists", async () => {
      const token = auth.signToken({
        id: 7,
        username: "ada",
        email: "ada@example.com",
        role_id: 3,
        token_version: 2,
      });
      mocks.getUserById.mockResolvedValue(null);
      await expect(auth.getUserFromContext(makeContext(token))).resolves.toBeNull();
    });

    it("returns null when the database check fails (fail closed)", async () => {
      const token = auth.signToken({
        id: 7,
        username: "ada",
        email: "ada@example.com",
        role_id: 3,
        token_version: 2,
      });
      mocks.getUserById.mockRejectedValue(new Error("db down"));
      await expect(auth.getUserFromContext(makeContext(token))).resolves.toBeNull();
    });

    it("rejects legacy tokens without token_version claim", async () => {
      const token = auth.signToken({
        id: 7,
        username: "ada",
        email: "ada@example.com",
        role_id: 3,
      });
      mocks.getUserById.mockResolvedValue(dbUser());
      await expect(auth.getUserFromContext(makeContext(token))).resolves.toBeNull();
    });

    it("returns fresh role_id from the database", async () => {
      const token = auth.signToken({
        id: 7,
        username: "ada",
        email: "ada@example.com",
        role_id: 4,
        token_version: 2,
      });
      mocks.getUserById.mockResolvedValue(dbUser({ role_id: 1 }));
      const user = await auth.getUserFromContext(makeContext(token));
      expect(user?.id).toBe(7);
      expect(user?.role_id).toBe(1);
    });
  });

  describe("AUTH-03: access cookie maxAge matches the 1h token", () => {
    it("defaults maxAge to 3600", () => {
      const context = makeContext();
      auth.setAuthCookie(context, "tok");
      expect(context.cookies.set).toHaveBeenCalledWith(
        "ff_token",
        "tok",
        expect.objectContaining({ maxAge: 3600, httpOnly: true }),
      );
    });
  });

  describe("AUTH-04: atomic refresh token rotation", () => {
    function setupDb(rowsAffected: number, revoked = 0) {
      const calls: Array<{ sql: string; args?: unknown[] }> = [];
      mocks.dbExecute.mockImplementation(async (stmt: any) => {
        calls.push(stmt);
        if (stmt.sql.includes("SELECT id, user_id")) {
          return {
            rows: [{ id: 42, user_id: 7, expires_at: "2999-01-01", revoked }],
            rowsAffected: 1,
          };
        }
        if (stmt.sql.includes("UPDATE refresh_tokens")) {
          return { rows: [], rowsAffected };
        }
        if (stmt.sql.includes("INSERT INTO refresh_tokens")) {
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      });
      return calls;
    }

    it("does not issue a new pair when the compare-and-swap update affects 0 rows", async () => {
      const calls = setupDb(0);
      mocks.getUserById.mockResolvedValue(dbUser());
      const result = await auth.rotateRefreshToken("old-token");
      expect(result).toBeNull();
      expect(calls.some((c) => c.sql.includes("INSERT INTO refresh_tokens"))).toBe(false);
    });

    it("issues a new pair when the compare-and-swap update affects 1 row", async () => {
      setupDb(1);
      mocks.getUserById.mockResolvedValue(dbUser());
      const result = await auth.rotateRefreshToken("old-token");
      expect(result?.accessToken).toBeTruthy();
      expect(result?.refreshToken).toBeTruthy();
      expect(result?.refreshToken).not.toBe("old-token");
    });

    it("revokes using a CAS update guarding on revoked = 0", async () => {
      const calls = setupDb(1);
      mocks.getUserById.mockResolvedValue(dbUser());
      await auth.rotateRefreshToken("old-token");
      const update = calls.find((c) => c.sql.includes("UPDATE refresh_tokens"));
      expect(update?.sql).toMatch(/revoked\s*=\s*0/);
      expect(update?.args).toContain(42);
    });

    it("returns null without updating when the token is already revoked", async () => {
      const calls = setupDb(1, 1);
      const result = await auth.rotateRefreshToken("old-token");
      expect(result).toBeNull();
      expect(calls.some((c) => c.sql.includes("UPDATE refresh_tokens"))).toBe(false);
    });
  });
});

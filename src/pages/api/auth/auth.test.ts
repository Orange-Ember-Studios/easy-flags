import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as loginPOST } from "./login";
import { POST as logoutPOST } from "./logout";
import { POST as refreshPOST } from "./refresh-token";

const mocks = vi.hoisted(() => ({
  getUserFromContext: vi.fn(),
  signToken: vi.fn(() => "access-token"),
  createRefreshToken: vi.fn(async () => "refresh-token"),
  rotateRefreshToken: vi.fn(async () => ({
    accessToken: "new-access",
    refreshToken: "new-refresh",
  })),
  verifyRefreshToken: vi.fn(),
  getRefreshTokenFromCookies: vi.fn(),
  revokeUserTokens: vi.fn(async () => undefined),
  revokeAllRefreshTokens: vi.fn(async () => undefined),
  verifyCredentials: vi.fn(),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
  signToken: mocks.signToken,
  createRefreshToken: mocks.createRefreshToken,
  rotateRefreshToken: mocks.rotateRefreshToken,
  verifyRefreshToken: mocks.verifyRefreshToken,
  getRefreshTokenFromCookies: mocks.getRefreshTokenFromCookies,
  revokeAllRefreshTokens: mocks.revokeAllRefreshTokens,
  setAuthCookie: vi.fn(),
  setRefreshTokenCookie: vi.fn(),
  clearAuthCookie: vi.fn(),
  clearRefreshTokenCookie: vi.fn(),
  isSuperUser: vi.fn(() => false),
  getUserFromContextWithVersionCheck: vi.fn(async () => null),
}));

vi.mock("@/lib/auth-service", () => ({
  verifyCredentials: mocks.verifyCredentials,
  revokeUserTokens: mocks.revokeUserTokens,
  getUserById: vi.fn(async () => null),
  createUser: vi.fn(),
}));

function makeContext(body: Record<string, unknown>) {
  return {
    params: {},
    request: {
      method: "POST",
      url: "http://localhost/api/auth/login",
      headers: { get: () => null },
      json: vi.fn(async () => body),
      clone: () => ({
        text: async () => JSON.stringify(body),
      }),
    },
    cookies: { get: vi.fn(() => undefined), set: vi.fn() },
  } as any;
}

async function jsonBody(response: Response) {
  return JSON.parse(await response.text());
}

describe("auth endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyCredentials.mockResolvedValue({
      id: 5,
      username: "ada",
      email: "ada@example.com",
      role_id: 3,
      token_version: 0,
    });
    mocks.rotateRefreshToken.mockResolvedValue({
      accessToken: "new-access",
      refreshToken: "new-refresh",
    });
  });

  describe("login (AUTH-06)", () => {
    it("does not return access or refresh tokens in the JSON body", async () => {
      const response = await loginPOST(
        makeContext({ username: "ada", password: "secret123" }),
      );
      expect(response.status).toBe(200);
      const body = await jsonBody(response);
      expect(body.data.token).toBeUndefined();
      expect(body.data.refreshToken).toBeUndefined();
      expect(body.data.user.username).toBe("ada");
      expect(body.data.expiresIn).toBe(3600);
    });

    it("never logs the password, raw body or password hash", async () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      await loginPOST(makeContext({ username: "ada", password: "secret123" }));
      const logged = [...logSpy.mock.calls, ...warnSpy.mock.calls]
        .map((call) => call.map((arg) => String(arg)).join(" "))
        .join("\n");
      expect(logged).not.toContain("secret123");
    });
  });

  describe("refresh-token (AUTH-06)", () => {
    it("does not return tokens in the JSON body", async () => {
      mocks.getRefreshTokenFromCookies.mockReturnValue("refresh-cookie");
      const response = await refreshPOST(makeContext({}));
      expect(response.status).toBe(200);
      const body = await jsonBody(response);
      expect(body.data.token).toBeUndefined();
      expect(body.data.refreshToken).toBeUndefined();
      expect(body.data.expiresIn).toBe(3600);
    });
  });

  describe("logout (AUTH-05)", () => {
    it("revokes by access token when it is still valid", async () => {
      mocks.getUserFromContext.mockResolvedValue({ id: 5 });
      const response = await logoutPOST(makeContext({}));
      expect(response.status).toBe(200);
      expect(mocks.revokeUserTokens).toHaveBeenCalledWith(5);
      expect(mocks.revokeAllRefreshTokens).toHaveBeenCalledWith(5);
    });

    it("revokes by refresh cookie when the access token expired", async () => {
      mocks.getUserFromContext.mockResolvedValue(null);
      mocks.getRefreshTokenFromCookies.mockReturnValue("still-valid-refresh");
      mocks.verifyRefreshToken.mockResolvedValue({ userId: 9, tokenId: 3 });
      const response = await logoutPOST(makeContext({}));
      expect(response.status).toBe(200);
      expect(mocks.revokeUserTokens).toHaveBeenCalledWith(9);
      expect(mocks.revokeAllRefreshTokens).toHaveBeenCalledWith(9);
    });

    it("returns 401 when neither access nor refresh credentials are valid", async () => {
      mocks.getUserFromContext.mockResolvedValue(null);
      mocks.getRefreshTokenFromCookies.mockReturnValue(null);
      mocks.verifyRefreshToken.mockResolvedValue(null);
      const response = await logoutPOST(makeContext({}));
      expect(response.status).toBe(401);
      expect(mocks.revokeUserTokens).not.toHaveBeenCalled();
    });
  });
});

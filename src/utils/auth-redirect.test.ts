import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getUserFromContext: vi.fn(),
}));

vi.mock("@/utils/auth", () => ({
  getUserFromContext: mocks.getUserFromContext,
}));

import {
  getUserFromAstroContext,
  requireAuth,
  redirectIfAuthenticated,
} from "@/utils/auth-redirect";

function makeAstroContext(search = "") {
  return {
    url: new URL(`http://localhost/spaces${search}`),
    request: { headers: new Headers() },
    cookies: { get: () => undefined },
  } as any;
}

const USER = { id: 7, username: "ana", email: "ana@x.co", role_id: 2, token_version: 1 };

describe("auth-redirect async helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getUserFromAstroContext resolves the user payload", async () => {
    mocks.getUserFromContext.mockResolvedValue(USER);
    const user = await getUserFromAstroContext(makeAstroContext());
    expect(user).toEqual(USER);
  });

  it("getUserFromAstroContext resolves null when unauthenticated", async () => {
    mocks.getUserFromContext.mockResolvedValue(null);
    await expect(getUserFromAstroContext(makeAstroContext())).resolves.toBeNull();
  });

  it("requireAuth is true only when a user resolves", async () => {
    mocks.getUserFromContext.mockResolvedValue(USER);
    await expect(requireAuth(makeAstroContext())).resolves.toBe(true);
    mocks.getUserFromContext.mockResolvedValue(null);
    await expect(requireAuth(makeAstroContext())).resolves.toBe(false);
  });

  it("redirectIfAuthenticated is true only when a user resolves", async () => {
    mocks.getUserFromContext.mockResolvedValue(USER);
    await expect(redirectIfAuthenticated(makeAstroContext())).resolves.toBe(true);
    mocks.getUserFromContext.mockResolvedValue(null);
    await expect(redirectIfAuthenticated(makeAstroContext())).resolves.toBe(false);
  });
});

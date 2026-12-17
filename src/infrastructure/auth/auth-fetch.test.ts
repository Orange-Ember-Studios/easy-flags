import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { authFetch, refreshAccessToken } from "./auth-fetch";

describe("authFetch (AUTH-03)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the first response when it is not 401", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("ok", { status: 200 }));
    const response = await authFetch("/api/spaces");
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes the token and retries once after a 401", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("no", { status: 401 }))
      .mockResolvedValueOnce(new Response("refreshed", { status: 200 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    const response = await authFetch("/api/spaces");
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls[1]).toContain("/api/auth/refresh-token");
    expect(urls[2]).toContain("/api/spaces");
  });

  it("returns the original 401 when refresh fails", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("no", { status: 401 }))
      .mockResolvedValueOnce(new Response("no", { status: 401 }));
    const response = await authFetch("/api/spaces");
    expect(response.status).toBe(401);
  });

  it("shares a single in-flight refresh across concurrent calls", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("no", { status: 401 }));
    await Promise.all([refreshAccessToken(), refreshAccessToken(), refreshAccessToken()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("always sends credentials so httpOnly cookies are used", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("ok", { status: 200 }));
    await authFetch("/api/spaces");
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("include");
  });
});

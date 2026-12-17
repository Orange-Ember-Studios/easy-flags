import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import AlertManager from "@/components/react/alerts/AlertManager";

vi.mock("@/infrastructure/i18n/context", () => ({
  useTranslate: () => (key: string) => key,
}));

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("AlertManager authFetch refresh", () => {
  let fetchMock: any;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refreshes the token once after a 401 and then loads alerts", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: "unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: "unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse({ ok: true }, 200))
      .mockResolvedValueOnce(jsonResponse({ alerts: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ config: [] }, 200));

    render(<AlertManager userId="1" />);

    await waitFor(() => {
      expect(screen.queryByText("common.loading")).not.toBeInTheDocument();
    });

    const urls = fetchMock.mock.calls.map((c: any[]) => String(c[0]));
    expect(urls.some((u: string) => u.includes("/api/auth/refresh-token"))).toBe(true);
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe("include");
  });

  it("does not call refresh when the first responses are not 401", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ alerts: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ config: [] }, 200));

    render(<AlertManager userId="1" />);

    await waitFor(() => {
      expect(screen.queryByText("common.loading")).not.toBeInTheDocument();
    });

    const urls = fetchMock.mock.calls.map((c: any[]) => String(c[0]));
    expect(urls.some((u: string) => u.includes("/api/auth/refresh-token"))).toBe(false);
    expect(urls.some((u: string) => u.includes("/api/alerts/check"))).toBe(true);
    expect(urls.some((u: string) => u.includes("/api/alerts/config"))).toBe(true);
  });
});

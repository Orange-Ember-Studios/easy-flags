import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/pages/api/payments/checkout";
import { getUserFromContext } from "@/utils/auth";
import { PaymentService } from "@/application/services/payment.service";

vi.mock("@/utils/auth", () => ({
  getUserFromContext: vi.fn(),
}));

const initializePayment = vi.fn(async () => ({ transaction: { id: 1 }, currency: "COP", country: "CO" }));

vi.mock("@/application/services/payment.service", () => ({
  PaymentService: {
    getInstance: () => ({ initializePayment }),
  },
}));

function makeContext(headers: Record<string, string> = {}, clientAddress = "203.0.113.9") {
  return {
    clientAddress,
    request: {
      json: vi.fn(async () => ({ planSlug: "pro" })),
      headers: {
        get: (name: string) => headers[name.toLowerCase()] ?? null,
      },
    },
    cookies: { get: () => undefined },
  } as any;
}

describe("POST /api/payments/checkout PAY-06", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    initializePayment.mockResolvedValue({ transaction: { id: 1 }, currency: "COP", country: "CO" });
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(getUserFromContext).mockResolvedValue(null);
    const res = await POST(makeContext() as any);
    expect(res.status).toBe(401);
    expect(initializePayment).not.toHaveBeenCalled();
  });

  it("does not derive country from client-supplied forwarded headers", async () => {
    vi.mocked(getUserFromContext).mockResolvedValue({ id: 5, username: "u", email: "u@x.co" } as any);
    const ctx = makeContext({ "x-forwarded-for": "198.51.100.23", "x-real-ip": "198.51.100.23" });
    const res = await POST(ctx as any);
    expect(res.status).toBe(200);
    const ipArg = (initializePayment.mock.calls[0] as any[])[2];
    expect(ipArg).not.toBe("198.51.100.23");
    expect(ipArg).toBeFalsy();
  });
});

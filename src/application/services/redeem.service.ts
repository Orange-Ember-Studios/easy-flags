import { getDatabase } from "@/lib/db";
import { EnvManager } from "@/lib/env";
import { getRepositoryRegistry } from "@infrastructure/registry";

export type RedeemPeriod = "m" | "y";
export type RedeemPlanSlug = "basic" | "pro";

export interface PayRedeemSuccess {
  ok: true;
  packId: string;
  cores: number;
  unlockAll: boolean;
  tid: string;
  per: RedeemPeriod | null;
  plan: RedeemPlanSlug | null;
}

export type PayRedeemResult =
  | { status: "ok"; payload: PayRedeemSuccess }
  | { status: "invalid_code"; reason: string }
  | { status: "already_redeemed"; reason: string }
  | { status: "rejected"; reason: string; code?: string };

export interface RedeemCodeResult {
  plan: RedeemPlanSlug;
  period: RedeemPeriod;
  periodStart: Date;
  periodEnd: Date;
}

export class RedeemError extends Error {
  readonly httpStatus: number;
  readonly code: string;
  constructor(httpStatus: number, code: string, message: string) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
  }
}

const PRODUCT = "easy-flags";
const DEFAULT_PAY_ORIGIN = "https://pay.orangeember.com";

export function getPayOrigin(): string {
  const configured = EnvManager.get("PAY_ORIGIN").trim();
  return (configured || DEFAULT_PAY_ORIGIN).replace(/\/+$/, "");
}

export function addCalendarPeriod(from: Date, period: RedeemPeriod): Date {
  const next = new Date(from.getTime());
  if (period === "y") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}

export function formatDbDateTime(date: Date): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function isRedeemPlanSlug(value: unknown): value is RedeemPlanSlug {
  return value === "basic" || value === "pro";
}

function isRedeemPeriod(value: unknown): value is RedeemPeriod {
  return value === "m" || value === "y";
}

export function decodeCodeGame(code: string): string | null {
  const parts = code.trim().split(".");
  if (parts.length !== 3 || parts[0] !== "VMX1") return null;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
    const decoded = JSON.parse(
      Buffer.from(padded, "base64").toString("utf-8"),
    ) as { g?: unknown };
    return typeof decoded.g === "string" ? decoded.g : null;
  } catch {
    return null;
  }
}

async function callPayRedeem(code: string): Promise<PayRedeemResult> {
  const origin = getPayOrigin();
  let response: Response;
  try {
    response = await fetch(`${origin}/api/unlock/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim(), game: PRODUCT }),
    });
  } catch {
    return { status: "rejected", reason: "pay_worker_unreachable" };
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const errorCode = typeof record.error === "string" ? record.error : undefined;
  if (response.status === 409 || errorCode === "already_redeemed") {
    return { status: "already_redeemed", reason: errorCode ?? "already_redeemed" };
  }
  if (!response.ok) {
    if (response.status === 400 || response.status === 404) {
      return { status: "invalid_code", reason: errorCode ?? "invalid_code" };
    }
    return {
      status: "rejected",
      reason: errorCode ?? "pay_redeem_failed",
      code: errorCode,
    };
  }
  const per = record.per;
  const plan = record.plan;
  if (!isRedeemPeriod(per) || !isRedeemPlanSlug(plan)) {
    return { status: "rejected", reason: "missing_plan_or_period" };
  }
  return {
    status: "ok",
    payload: {
      ok: true,
      packId: typeof record.packId === "string" ? record.packId : "",
      cores: typeof record.cores === "number" ? record.cores : 0,
      unlockAll: record.unlockAll === true,
      tid: typeof record.tid === "string" ? record.tid : "",
      per,
      plan,
    },
  };
}

export async function redeemCodeForSpace(input: {
  code: string;
  spaceId: number;
  userId: number;
  now?: Date;
}): Promise<RedeemCodeResult> {
  const code = input.code.trim();
  if (!code) {
    throw new RedeemError(400, "bad_code", "Code is required");
  }
  const game = decodeCodeGame(code);
  if (game !== PRODUCT) {
    throw new RedeemError(
      400,
      "wrong_product",
      game
        ? `Code belongs to ${game}, not ${PRODUCT}`
        : "Invalid code format",
    );
  }
  const outcome = await callPayRedeem(code);
  if (outcome.status === "already_redeemed") {
    throw new RedeemError(409, "already_redeemed", "Code already redeemed");
  }
  if (outcome.status === "invalid_code") {
    throw new RedeemError(400, "invalid_code", `Invalid code: ${outcome.reason}`);
  }
  if (outcome.status === "rejected") {
    throw new RedeemError(400, "rejected", `Code rejected: ${outcome.reason}`);
  }
  const plan = outcome.payload.plan;
  const per = outcome.payload.per;
  if (!plan || !per) {
    throw new RedeemError(400, "rejected", "Code rejected: missing_plan_or_period");
  }
  const registry = getRepositoryRegistry();
  const planRow = await registry.getPricingPlanRepository().findBySlug(plan);
  if (!planRow) {
    throw new RedeemError(400, "unknown_plan", `Unknown plan: ${plan}`);
  }
  const now = input.now ?? new Date();
  const periodStart = new Date(now.getTime());
  const periodEnd = addCalendarPeriod(now, per);
  const db = await getDatabase();
  const existing = await db.execute({
    sql: "SELECT id FROM space_subscriptions WHERE space_id = ?",
    args: [input.spaceId],
  });
  const startText = formatDbDateTime(periodStart);
  const endText = formatDbDateTime(periodEnd);
  if (existing.rows.length > 0) {
    await db.execute({
      sql: "UPDATE space_subscriptions SET pricing_plan_id = ?, status = 'active', current_period_start = ?, current_period_end = ?, updated_at = CURRENT_TIMESTAMP WHERE space_id = ?",
      args: [planRow.id, startText, endText, input.spaceId],
    });
  } else {
    await db.execute({
      sql: "INSERT INTO space_subscriptions (space_id, pricing_plan_id, status, current_period_start, current_period_end) VALUES (?, ?, 'active', ?, ?)",
      args: [input.spaceId, planRow.id, startText, endText],
    });
  }
  return { plan, period: per, periodStart, periodEnd };
}

export async function resolveSpaceForRedeem(input: {
  userId: number;
  spaceId?: number;
}): Promise<number> {
  const registry = getRepositoryRegistry();
  if (typeof input.spaceId === "number" && Number.isInteger(input.spaceId) && input.spaceId > 0) {
    const space = await registry.getSpaceRepository().findById(input.spaceId);
    if (!space) {
      throw new RedeemError(404, "space_not_found", "Space not found");
    }
    return space.id;
  }
  const memberships = await registry.getSpaceMemberRepository().findByUserId(input.userId);
  if (memberships.length > 0) {
    return memberships[0].space_id;
  }
  const owned = await registry.getSpaceRepository().findByOwnerId(input.userId);
  if (owned.length > 0) {
    return owned[0].id;
  }
  throw new RedeemError(400, "space_required", "spaceId is required");
}

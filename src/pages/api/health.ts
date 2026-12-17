import type { APIRoute } from "astro";
import { EnvManager, getD1Binding } from "@/lib/env";

export const prerender = false;

export const GET: APIRoute = async () => {
  const checks: Record<string, { status: string; latency?: number; error?: string }> = {};
  let allHealthy = true;

  // Check database
  const dbStart = Date.now();
  try {
    const { getDatabase } = await import("@/lib/db");
    const db = await getDatabase();
    await db.execute("SELECT 1");
    checks.database = { status: "healthy", latency: Date.now() - dbStart };
  } catch (error) {
    checks.database = {
      status: "unhealthy",
      latency: Date.now() - dbStart,
      error: error instanceof Error ? error.message : "Unknown error",
    };
    allHealthy = false;
  }

  // Check rate limiter (in-memory store is always up)
  checks.rateLimiter = { status: "healthy" };

  // Check environment variables
  const hasDb = Boolean(getD1Binding()) || Boolean(EnvManager.get("DATABASE_URL"));
  const requiredEnvVars = ["JWT_SECRET", "SITE_URL"];
  const missing = requiredEnvVars.filter((v) => !EnvManager.get(v));
  if (!hasDb) missing.push("DATABASE_URL");
  if (missing.length > 0) {
    checks.environment = {
      status: "degraded",
      error: `Missing: ${missing.join(", ")}`,
    };
  } else {
    checks.environment = { status: "healthy" };
  }

  const status = allHealthy ? 200 : 503;
  const statusText = allHealthy ? "healthy" : "degraded";

  return new Response(
    JSON.stringify({
      status: statusText,
      timestamp: new Date().toISOString(),
      checks,
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
};
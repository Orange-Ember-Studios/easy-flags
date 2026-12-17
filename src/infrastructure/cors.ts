import type { APIRoute } from "astro";
import { getRuntimeEnv } from "@/lib/env";

const ALLOWED_METHODS = "GET, POST, OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization";
const MAX_AGE_SECONDS = "86400";

function configuredOrigins(): string[] {
  const raw = getRuntimeEnv("CORS_ALLOWED_ORIGINS");
  if (!raw) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export function resolveAllowedOrigin(requestOrigin: string | null): string | null {
  const origins = configuredOrigins();
  if (origins.length === 0) return requestOrigin ?? "*";
  if (!requestOrigin) return null;
  return origins.includes(requestOrigin) ? requestOrigin : null;
}

export function corsHeaders(requestOrigin: string | null): Headers {
  const headers = new Headers({ Vary: "Origin" });
  const allowedOrigin = resolveAllowedOrigin(requestOrigin);
  if (allowedOrigin) headers.set("Access-Control-Allow-Origin", allowedOrigin);
  return headers;
}

export function preflightResponse(requestOrigin: string | null): Response {
  const headers = corsHeaders(requestOrigin);
  if (headers.has("Access-Control-Allow-Origin")) {
    headers.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
    headers.set("Access-Control-Allow-Headers", ALLOWED_HEADERS);
    headers.set("Access-Control-Max-Age", MAX_AGE_SECONDS);
  }
  return new Response(null, { status: 204, headers });
}

export function withCors(handler: APIRoute): APIRoute {
  return async (context) => {
    const response = await handler(context);
    const requestOrigin = context.request?.headers?.get?.("Origin") ?? null;
    corsHeaders(requestOrigin).forEach((value, key) => response.headers.set(key, value));
    return response;
  };
}
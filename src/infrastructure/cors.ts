import type { APIRoute } from "astro";
import { getRuntimeEnv } from "@/lib/env";
import { getRepositoryRegistry } from "@infrastructure/registry";
import { splitAllowedDomains } from "@domain/validators/domain.validator";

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

function originHostname(origin: string): string | null {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export async function getAllowedDomains(spaceId: number | null): Promise<string[]> {
  if (spaceId === null) return [];
  try {
    const space = await getRepositoryRegistry().getSpaceRepository().findById(spaceId);
    return splitAllowedDomains(space?.allowed_domains);
  } catch {
    return [];
  }
}

export function resolveOrigin(
  requestOrigin: string | null,
  allowedDomains: string[] = [],
): string | null {
  if (allowedDomains.length > 0) {
    if (!requestOrigin) return null;
    const hostname = originHostname(requestOrigin);
    if (hostname && allowedDomains.includes(hostname)) return requestOrigin;
    return null;
  }
  const origins = configuredOrigins();
  if (origins.length === 0) return requestOrigin ?? "*";
  if (!requestOrigin) return null;
  return origins.includes(requestOrigin) ? requestOrigin : null;
}

export function resolveAllowedOrigin(requestOrigin: string | null): string | null {
  return resolveOrigin(requestOrigin, []);
}

export function headersForOrigin(
  requestOrigin: string | null,
  allowedDomains: string[] = [],
): Headers {
  const headers = new Headers({ Vary: "Origin" });
  const allowedOrigin = resolveOrigin(requestOrigin, allowedDomains);
  if (allowedOrigin) headers.set("Access-Control-Allow-Origin", allowedOrigin);
  return headers;
}

export function corsHeaders(requestOrigin: string | null): Headers {
  return headersForOrigin(requestOrigin, []);
}

export function preflightResponse(
  requestOrigin: string | null,
  allowedDomains: string[] = [],
): Response {
  const headers = headersForOrigin(requestOrigin, allowedDomains);
  if (headers.has("Access-Control-Allow-Origin")) {
    headers.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
    headers.set("Access-Control-Allow-Headers", ALLOWED_HEADERS);
    headers.set("Access-Control-Max-Age", MAX_AGE_SECONDS);
  }
  return new Response(null, { status: 204, headers });
}

function spaceIdFromUrl(url: URL, body: Record<string, unknown> | null): number | null {
  const raw = url.searchParams.get("space_id") ?? body?.space_id;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const source = typeof request.clone === "function" ? request.clone() : request;
    const parsed = await source.json();
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function withCors(handler: APIRoute): APIRoute {
  return async (context) => {
    const response = await handler(context);
    const requestOrigin = context.request?.headers?.get?.("Origin") ?? null;
    const body =
      context.request?.method === "POST" ? await readJsonBody(context.request) : null;
    const spaceId = spaceIdFromUrl(context.url, body);
    const allowedDomains = await getAllowedDomains(spaceId);
    headersForOrigin(requestOrigin, allowedDomains).forEach((value, key) =>
      response.headers.set(key, value),
    );
    return response;
  };
}

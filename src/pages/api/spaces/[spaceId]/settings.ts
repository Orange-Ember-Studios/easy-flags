import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { successResponse, unauthorizedResponse, forbiddenResponse, badRequestResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceAdminAuth } from "@/utils/permissions";
import { SpaceService } from "@application/services";
import { parseAllowedDomains, splitAllowedDomains } from "@domain/validators/domain.validator";

export const prerender = false;

async function resolveSpace(context: Parameters<APIRoute>[0]) {
  const spaceService = new SpaceService();
  const space = await spaceService.getSpaceBySlug(context.params.spaceId as string);
  return space ? { spaceService, space } : null;
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const resolved = await resolveSpace(context);
    if (!resolved) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, resolved.space.id);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    return new Response(
      JSON.stringify(
        successResponse({
          allowed_domains: splitAllowedDomains(resolved.space.allowed_domains),
        }),
      ),
      { status: 200 },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

export const PUT: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const resolved = await resolveSpace(context);
    if (!resolved) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const admin = await checkSpaceAdminAuth(context, resolved.space.id);
    if (!admin.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    let body: unknown;
    try {
      body = await context.request.json();
    } catch {
      return new Response(JSON.stringify(badRequestResponse("Request body must be valid JSON")), { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return new Response(JSON.stringify(badRequestResponse("Request body must be an object")), { status: 400 });
    }
    const parsed = parseAllowedDomains((body as Record<string, unknown>).allowed_domains);
    if ("error" in parsed) {
      return new Response(JSON.stringify(badRequestResponse(parsed.error)), { status: 400 });
    }
    const stored = parsed.domains.length > 0 ? parsed.domains.join(",") : null;
    const updated = await resolved.spaceService.updateAllowedDomains(resolved.space.id, stored);
    return new Response(
      JSON.stringify(
        successResponse({
          allowed_domains: splitAllowedDomains(updated.allowed_domains),
        }),
      ),
      { status: 200 },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

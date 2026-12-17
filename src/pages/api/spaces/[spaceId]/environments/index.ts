import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse, badRequestResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { EnvironmentService, SpaceService, LimitService } from "@application/services";
import { validateBody, environmentSchemas, validationErrorResponse } from "@/lib/validation";
import { toPlainObject, toPlainObjects } from "@/lib/serialize";

const limitService = LimitService.getInstance();

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const spaceSlug = context.params.spaceId as string;
    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, space.id);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const environmentService = new EnvironmentService();
    const environments = await environmentService.getSpaceEnvironments(space.id);
    return new Response(JSON.stringify(toPlainObjects(environments)), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

export const POST: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const spaceSlug = context.params.spaceId as string;
    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, space.id);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const body = (await context.request.json()) as {
      name?: string;
      description?: string;
      type?: "production" | "staging" | "development" | "other";
    };
    const validation = validateBody(body, environmentSchemas.create);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const limitCheck = await limitService.checkLimit(space.id, "max_environments");
    if (!limitCheck.allowed) {
      return new Response(
        JSON.stringify(badRequestResponse(limitCheck.error || "Environment limit reached")),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    const environmentService = new EnvironmentService();
    const environment = await environmentService.createEnvironment(space.id, {
      name: body.name ?? "",
      description: body.description,
      type: body.type || "other",
    });
    return new Response(JSON.stringify(toPlainObject(environment)), { status: 201 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

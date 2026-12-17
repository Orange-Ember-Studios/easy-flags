import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { EnvironmentService, SpaceService } from "@application/services";
import { validateBody, environmentSchemas, validationErrorResponse } from "@/lib/validation";
import { toPlainObject } from "@/lib/serialize";

export const prerender = false;

async function resolveSpaceAndEnvironment(context: Parameters<APIRoute>[0]) {
  const spaceSlug = context.params.spaceId as string;
  const spaceService = new SpaceService();
  const space = spaceSlug ? await spaceService.getSpaceBySlug(spaceSlug) : null;
  const envId = parseInt(context.params.envId as string);
  const environmentService = new EnvironmentService();
  const environment = Number.isInteger(envId) ? await environmentService.getEnvironment(envId) : null;
  return { space, envId, environment, environmentService };
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const { space, environment } = await resolveSpaceAndEnvironment(context);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    if (!environment || environment.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, space.id);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    return new Response(JSON.stringify(toPlainObject(environment)), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

async function updateHandler(context: Parameters<APIRoute>[0]) {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const { space, envId, environment, environmentService } = await resolveSpaceAndEnvironment(context);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    if (!environment || environment.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, space.id);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const body = (await context.request.json()) as {
      name?: string;
      description?: string;
    };
    const validation = validateBody(body, environmentSchemas.update);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const updated = await environmentService.updateEnvironment(envId, {
      name: body.name,
      description: body.description,
    });
    return new Response(JSON.stringify(toPlainObject(updated)), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
}

export const PUT: APIRoute = updateHandler;
export const PATCH: APIRoute = updateHandler;

export const DELETE: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const { space, envId, environment, environmentService } = await resolveSpaceAndEnvironment(context);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    if (!environment || environment.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, space.id);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    await environmentService.deleteEnvironment(envId);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

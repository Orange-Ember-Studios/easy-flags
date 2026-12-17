import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { SpaceService, FeatureService } from "@application/services";
import { validateBody, featureSchemas, validationErrorResponse } from "@/lib/validation";
import { toPlainObject } from "@/lib/serialize";

export const prerender = false;

async function resolveSpace(context: Parameters<APIRoute>[0]) {
  const spaceSlug = context.params.spaceId as string;
  if (!spaceSlug) return null;
  const spaceService = new SpaceService();
  return spaceService.getSpaceBySlug(spaceSlug);
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const space = await resolveSpace(context);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const featureId = parseInt(context.params.featureId as string);
    const featureService = new FeatureService();
    const feature = await featureService.getFeature(featureId);
    if (!feature || feature.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Feature not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, space.id);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    return new Response(JSON.stringify(toPlainObject(feature)), { status: 200 });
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
    const space = await resolveSpace(context);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const featureId = parseInt(context.params.featureId as string);
    const featureService = new FeatureService();
    const existing = await featureService.getFeature(featureId);
    if (!existing || existing.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Feature not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, space.id);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const body = (await context.request.json()) as {
      name?: string;
      description?: string;
      default_value?: string;
    };
    const validation = validateBody(body, featureSchemas.update);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const feature = await featureService.updateFeature(featureId, {
      name: body.name,
      description: body.description,
      default_value: body.default_value,
    });
    return new Response(JSON.stringify(toPlainObject(feature)), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const space = await resolveSpace(context);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const featureId = parseInt(context.params.featureId as string);
    const featureService = new FeatureService();
    const existing = await featureService.getFeature(featureId);
    if (!existing || existing.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Feature not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, space.id);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    await featureService.deleteFeature(featureId);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

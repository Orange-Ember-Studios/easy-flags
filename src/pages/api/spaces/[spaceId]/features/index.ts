import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse, badRequestResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { SpaceService, FeatureService, LimitService } from "@application/services";
import { validateBody, featureSchemas, validationErrorResponse } from "@/lib/validation";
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
    const featureService = new FeatureService();
    const features = await featureService.getSpaceFeatures(space.id);
    return new Response(JSON.stringify(toPlainObjects(features)), { status: 200 });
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
      key?: string;
      name?: string;
      description?: string;
      type?: string;
      default_value?: string;
    };
    const validation = validateBody(body, featureSchemas.create);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const limitCheck = await limitService.checkLimit(space.id, "max_flags");
    if (!limitCheck.allowed) {
      return new Response(
        JSON.stringify(badRequestResponse(limitCheck.error || "Flag limit reached")),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    const featureService = new FeatureService();
    const feature = await featureService.createFeature(space.id, {
      key: body.key ?? "",
      name: body.name ?? "",
      description: body.description,
      type: (body.type as "boolean" | "string" | "json" | undefined) || "boolean",
      default_value: body.default_value ?? "false",
    });
    return new Response(JSON.stringify(toPlainObject(feature)), { status: 201 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

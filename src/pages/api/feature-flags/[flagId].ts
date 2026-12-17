import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { FeatureFlagService, FeatureService, EnvironmentService } from "@application/services";
import { validateBody, featureFlagSchemas, validationErrorResponse } from "@/lib/validation";

export const prerender = false;

async function resolveFlagSpaceId(flagService: FeatureFlagService, flagId: number): Promise<number | null> {
  const flag = await flagService.getFeatureFlag(flagId);
  if (!flag) return null;
  const featureService = new FeatureService();
  const feature = await featureService.getFeature(flag.feature_id);
  if (feature) return feature.space_id;
  const environmentService = new EnvironmentService();
  const environment = await environmentService.getEnvironment(flag.environment_id);
  return environment?.space_id ?? null;
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const flagService = new FeatureFlagService();
    const flagId = parseInt(context.params.flagId as string);
    const flag = await flagService.getFeatureFlag(flagId);
    if (!flag) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const spaceId = await resolveFlagSpaceId(flagService, flagId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, spaceId);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    return new Response(JSON.stringify(flag), { status: 200 });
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
    const flagService = new FeatureFlagService();
    const flagId = parseInt(context.params.flagId as string);
    const spaceId = await resolveFlagSpaceId(flagService, flagId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, spaceId);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const body = (await context.request.json()) as {
      is_enabled?: boolean;
      rollout_percentage?: number;
      value?: string;
    };
    const validation = validateBody(body, featureFlagSchemas.update);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const flag = await flagService.updateFeatureFlag(flagId, {
      is_enabled: body.is_enabled,
      rollout_percentage: body.rollout_percentage,
      value: body.value,
    });
    return new Response(JSON.stringify(flag), { status: 200 });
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
    const flagService = new FeatureFlagService();
    const flagId = parseInt(context.params.flagId as string);
    const spaceId = await resolveFlagSpaceId(flagService, flagId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, spaceId);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    await flagService.deleteFeatureFlag(flagId);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

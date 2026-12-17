import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { FeatureFlagService, FeatureService, EnvironmentService } from "@application/services";
import { validateBody, featureFlagSchemas, validationErrorResponse } from "@/lib/validation";

export const prerender = false;

function parsePositiveInt(value: string | null): number | null {
  if (!value) return null;
  const parsed = parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const flagService = new FeatureFlagService();
    const environmentId = parsePositiveInt(context.url.searchParams.get("environmentId"));
    const featureId = parsePositiveInt(context.url.searchParams.get("featureId"));
    if (environmentId !== null) {
      const environmentService = new EnvironmentService();
      const environment = await environmentService.getEnvironment(environmentId);
      if (!environment) {
        return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
      }
      const access = await checkSpaceAccessAuth(context, environment.space_id);
      if (!access.isAuthorized) {
        return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
      }
      const flags = await flagService.getEnvironmentFlags(environmentId);
      return new Response(JSON.stringify(flags), { status: 200 });
    }
    if (featureId !== null) {
      const featureService = new FeatureService();
      const feature = await featureService.getFeature(featureId);
      if (!feature) {
        return new Response(JSON.stringify({ error: "Feature not found" }), { status: 404 });
      }
      const access = await checkSpaceAccessAuth(context, feature.space_id);
      if (!access.isAuthorized) {
        return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
      }
      const flags = await flagService.getFeatureFlags(featureId);
      return new Response(JSON.stringify(flags), { status: 200 });
    }
    return new Response(JSON.stringify({ error: "Missing parameters" }), { status: 400 });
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
    const body = (await context.request.json()) as {
      feature_id?: number;
      environment_id?: number;
    };
    const validation = validateBody(body, featureFlagSchemas.create);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const featureId = body.feature_id ?? 0;
    const environmentId = body.environment_id ?? 0;
    const featureService = new FeatureService();
    const feature = await featureService.getFeature(featureId);
    if (!feature) {
      return new Response(JSON.stringify({ error: "Feature not found" }), { status: 404 });
    }
    const environmentService = new EnvironmentService();
    const environment = await environmentService.getEnvironment(environmentId);
    if (!environment) {
      return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
    }
    if (feature.space_id !== environment.space_id) {
      return new Response(JSON.stringify({ error: "Feature and environment belong to different spaces" }), { status: 400 });
    }
    const editor = await checkSpaceEditorAuth(context, feature.space_id);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const flagService = new FeatureFlagService();
    const flag = await flagService.createFeatureFlag(featureId, environmentId);
    return new Response(JSON.stringify(flag), { status: 201 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

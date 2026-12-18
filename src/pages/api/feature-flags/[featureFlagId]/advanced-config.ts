import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { AdvancedConfigService, FeatureFlagService, FeatureService } from "@application/services";
import { validateBody, advancedConfigSchemas, validationErrorResponse } from "@/lib/validation";
import type {
  AdvancedConfiguration,
  CreateAdvancedConfigDTO,
} from "@/domain/entities";

export const prerender = false;

interface AdvancedConfigCreateBody {
  rollout_percentage?: number;
  rollout_start_date?: string;
  rollout_end_date?: string;
  default_value?: string;
  scheduling_enabled?: boolean;
  schedule_start_date?: string;
  schedule_start_time?: string;
  schedule_end_date?: string;
  schedule_end_time?: string;
  targeting_rules?: CreateAdvancedConfigDTO["targeting_rules"];
}

interface AdvancedConfigUpdateBody extends AdvancedConfigCreateBody {
  config_id?: number;
  rollout_start_date?: string;
  rollout_end_date?: string;
  schedule_start_date?: string;
  schedule_start_time?: string;
  schedule_end_date?: string;
  schedule_end_time?: string;
}

async function resolveFlagSpaceId(featureFlagId: number): Promise<number | null> {
  const flagService = new FeatureFlagService();
  const flag = await flagService.getFeatureFlag(featureFlagId);
  if (!flag) return null;
  const featureService = new FeatureService();
  const feature = await featureService.getFeature(flag.feature_id);
  return feature?.space_id ?? null;
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const featureFlagId = parseInt(context.params.featureFlagId as string);
    if (!Number.isInteger(featureFlagId) || featureFlagId <= 0) {
      return new Response(JSON.stringify({ error: "Invalid feature flag id" }), { status: 400 });
    }
    const spaceId = await resolveFlagSpaceId(featureFlagId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, spaceId);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const advConfigService = new AdvancedConfigService();
    const config = await advConfigService.getAdvancedConfigByFeatureFlag(featureFlagId);
    if (!config) {
      return new Response(JSON.stringify({ error: "Configuration not found" }), { status: 404 });
    }
    return new Response(JSON.stringify(config), { status: 200 });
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
    const featureFlagId = parseInt(context.params.featureFlagId as string);
    if (!Number.isInteger(featureFlagId) || featureFlagId <= 0) {
      return new Response(JSON.stringify({ error: "Invalid feature flag id" }), { status: 400 });
    }
    const spaceId = await resolveFlagSpaceId(featureFlagId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, spaceId);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const body =
      (await context.request.json()) as AdvancedConfigCreateBody;
    const validation = validateBody(body, advancedConfigSchemas.create);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const advConfigService = new AdvancedConfigService();
    const config = await advConfigService.createAdvancedConfig({
      feature_flag_id: featureFlagId,
      rollout_percentage: body.rollout_percentage ?? 0,
      rollout_start_date: body.rollout_start_date,
      rollout_end_date: body.rollout_end_date,
      default_value: body.default_value ?? "",
      scheduling_enabled: body.scheduling_enabled ?? false,
      schedule_start_date: body.schedule_start_date,
      schedule_start_time: body.schedule_start_time,
      schedule_end_date: body.schedule_end_date,
      schedule_end_time: body.schedule_end_time,
      targeting_rules: body.targeting_rules ?? [],
    });
    return new Response(JSON.stringify(config), { status: 201 });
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
    const body =
      (await context.request.json()) as AdvancedConfigUpdateBody;
    const validation = validateBody(body, advancedConfigSchemas.update);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const advConfigService = new AdvancedConfigService();
    const configId = body.config_id ?? 0;
    const existing = await advConfigService.getAdvancedConfig(configId);
    if (!existing) {
      return new Response(JSON.stringify({ error: "Configuration not found" }), { status: 404 });
    }
    const spaceId = await resolveFlagSpaceId(existing.feature_flag_id);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Feature flag not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, spaceId);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const { config_id, ...updates } = body;
    if (config_id === undefined) {
      return new Response(JSON.stringify({ error: "config_id is required" }), { status: 400 });
    }
    if (updates.targeting_rules !== undefined) {
      if (!Array.isArray(updates.targeting_rules)) {
        return new Response(JSON.stringify({ error: "targeting_rules must be an array" }), { status: 400 });
      }
      for (const rule of updates.targeting_rules as Array<Record<string, unknown>>) {
        if (!rule || typeof rule !== "object") {
          return new Response(JSON.stringify({ error: "Each targeting rule must be an object" }), { status: 400 });
        }
        if (!["email_domain", "user_id", "user_segment", "percentage"].includes(rule.rule_type as string)) {
          return new Response(JSON.stringify({ error: `Invalid targeting rule type: ${String(rule.rule_type)}` }), { status: 400 });
        }
        if (!["equals", "contains", "greater_than"].includes(rule.operator as string)) {
          return new Response(JSON.stringify({ error: `Invalid targeting rule operator: ${String(rule.operator)}` }), { status: 400 });
        }
        if (typeof rule.rule_value !== "string") {
          return new Response(JSON.stringify({ error: "Targeting rule value must be a string" }), { status: 400 });
        }
      }
    }
    const config = await advConfigService.updateAdvancedConfig(
      config_id,
      updates as Partial<AdvancedConfiguration>,
    );
    return new Response(JSON.stringify(config), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceEditorAuth } from "@/utils/permissions";
import { EnvironmentConfigService, ApiKeyService, EnvironmentService } from "@application/services";
import { validateBody, environmentConfigSchemas, validationErrorResponse } from "@/lib/validation";

export const prerender = false;

async function resolveEnvironmentSpaceId(environmentId: number): Promise<number | null> {
  const environmentService = new EnvironmentService();
  const environment = await environmentService.getEnvironment(environmentId);
  return environment?.space_id ?? null;
}

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const environmentId = parseInt(context.params.environmentId as string);
    if (!Number.isInteger(environmentId) || environmentId <= 0) {
      return new Response(JSON.stringify({ error: "Invalid environment id" }), { status: 400 });
    }
    const spaceId = await resolveEnvironmentSpaceId(environmentId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, spaceId);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    if (context.url.searchParams.get("type") === "api-keys") {
      const apiKeyService = new ApiKeyService();
      const keys = await apiKeyService.getEnvironmentApiKeys(environmentId);
      return new Response(JSON.stringify(keys), { status: 200 });
    }
    const envConfigService = new EnvironmentConfigService();
    const configs = await envConfigService.getEnvironmentConfigs(environmentId);
    return new Response(JSON.stringify(configs), { status: 200 });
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
    const environmentId = parseInt(context.params.environmentId as string);
    if (!Number.isInteger(environmentId) || environmentId <= 0) {
      return new Response(JSON.stringify({ error: "Invalid environment id" }), { status: 400 });
    }
    const spaceId = await resolveEnvironmentSpaceId(environmentId);
    if (spaceId === null) {
      return new Response(JSON.stringify({ error: "Environment not found" }), { status: 404 });
    }
    const editor = await checkSpaceEditorAuth(context, spaceId);
    if (!editor.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const body = (await context.request.json()) as {
      type?: string;
      key?: string;
      value?: string;
    };
    if (body.type === "api-key") {
      const apiKeyService = new ApiKeyService();
      const key = await apiKeyService.generateApiKey(environmentId);
      return new Response(JSON.stringify(key), { status: 201 });
    }
    const validation = validateBody(body, environmentConfigSchemas.create);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const envConfigService = new EnvironmentConfigService();
    const config = await envConfigService.createConfig(
      environmentId,
      body.key ?? "",
      body.value ?? "",
    );
    return new Response(JSON.stringify(config), { status: 201 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

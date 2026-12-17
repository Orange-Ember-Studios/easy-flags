/**
 * Flag Evaluation Endpoint
 * GET /api/features/[featureKey]/evaluate
 * Evaluates a feature flag and automatically tracks the evaluation
 */

export const prerender = false;

import type { APIRoute } from "astro";
import { badRequestResponse } from "@/utils/api";
import { getAnalyticsMiddleware, type EvaluationContext } from "@/lib/analytics-middleware";
import { FlagEvaluationService, LimitService } from "@application/services";
import { getAllowedDomains, preflightResponse, withCors } from "@infrastructure/cors";

const analyticsMiddleware = getAnalyticsMiddleware();
const evaluationService = new FlagEvaluationService();
const limitService = LimitService.getInstance();

const TRACK_TIMEOUT_MS = 1500;

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function parseIntParam(raw: string | undefined | null): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : null;
}

function parseBodyInt(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isInteger(raw) ? raw : null;
  if (typeof raw === "string" && raw.trim() !== "") {
    const value = Number(raw);
    return Number.isInteger(value) ? value : null;
  }
  return null;
}

async function trackWithTimeout(fn: () => Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      fn(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("tracking timeout")), TRACK_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error("Failed to track evaluation:", error);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapEvaluationError(error: string | undefined, featureKey: string): Response | null {
  if (!error) return null;
  if (error.startsWith("Unauthorized")) {
    return jsonResponse({ error, feature_key: featureKey }, 401);
  }
  if (error.includes("not found")) {
    return jsonResponse({ error, feature_key: featureKey }, 404);
  }
  return jsonResponse({ error: "Failed to evaluate feature flag", feature_key: featureKey }, 500);
}

/**
 * GET /api/features/[featureKey]/evaluate
 *
 * Evaluate a feature flag for a user and automatically track the evaluation
 *
 * Query parameters:
 * - space_id: number (required) - The space ID
 * - environment_id: number (required) - The environment to evaluate in
 * - api_key: string (required) - API key for authentication
 * - user_id?: string - Optional user ID for context
 * - context?: object - Optional custom context data (JSON stringified)
 *
 * Response:
 * {
 *   "feature_key": string,
 *   "value": boolean | string | object,
 *   "evaluation_time_ms": number,
 *   "environment": string,
 *   "tracked": boolean
 * }
 */
const handleGet: APIRoute = async (context) => {
  try {

    const { params } = context;
    const featureKey = params.featureKey as string;

    if (!featureKey) {
      return new Response(
        JSON.stringify(badRequestResponse("featureKey is required")),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const spaceId = context.url.searchParams.get("space_id");
    const environmentId = context.url.searchParams.get("environment_id");
    const apiKey = context.url.searchParams.get("api_key");
    const userId = context.url.searchParams.get("user_id");
    const contextData = context.url.searchParams.get("context");

    if (!spaceId || !environmentId || !apiKey) {
      return new Response(
        JSON.stringify(
          badRequestResponse(
            "space_id, environment_id, and api_key are required",
          ),
        ),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const parsedSpaceId = parseIntParam(spaceId);
    const parsedEnvironmentId = parseIntParam(environmentId);
    if (parsedSpaceId === null || parsedEnvironmentId === null) {
      return jsonResponse(badRequestResponse("space_id and environment_id must be integers"), 400);
    }

    let parsedContext: Record<string, any> = {};
    if (contextData) {
      try {
        parsedContext = JSON.parse(contextData);
      } catch {
        return jsonResponse(badRequestResponse("context must be valid JSON"), 400);
      }
      if (parsedContext === null || typeof parsedContext !== "object" || Array.isArray(parsedContext)) {
        return jsonResponse(badRequestResponse("context must be a JSON object"), 400);
      }
    }

    const rateLimit = await limitService.checkApiRateLimit(parsedSpaceId);
    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify(badRequestResponse(rateLimit.error || "API rate limit exceeded")),
        {
          status: 429,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    // Evaluate using our core service
    const result = await evaluationService.evaluateFlag(featureKey, {
      spaceId: parsedSpaceId,
      environmentId: parsedEnvironmentId,
      apiKey,
      userId: userId || undefined,
      customContext: parsedContext,
    });

    const mappedError = mapEvaluationError(result.error, featureKey);
    if (mappedError) return mappedError;

    // Track the evaluation asynchronously if we got a featureId
    if (result.featureId) {
      const trackContext: EvaluationContext = {
        spaceId: parsedSpaceId,
        environmentId: parsedEnvironmentId,
        featureId: result.featureId,
        apiKey,
        userId: userId || undefined,
        customContext: parsedContext,
      };

      await trackWithTimeout(() => analyticsMiddleware.trackEvaluation(trackContext, result));
    }

    return new Response(
      JSON.stringify({
        feature_key: featureKey,
        value: result.value,
        evaluation_time_ms: result.evaluationTimeMs,
        environment: parsedEnvironmentId,
        tracked: !!result.featureId,
        error: result.error,
        rate_limit: {
          remaining: rateLimit.remaining,
          limit: rateLimit.limit,
        },
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error evaluating feature flag:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to evaluate feature flag",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};

/**
 * POST /api/features/[featureKey]/evaluate
 *
 * Evaluate a feature flag with POST body for complex context
 *
 * Body:
 * {
 *   "space_id": number (required),
 *   "environment_id": number (required),
 *   "api_key": string (required),
 *   "user_id"?: string,
 *   "context"?: object
 * }
 */
const handlePost: APIRoute = async (context) => {
  try {

    const { params } = context;
    const featureKey = params.featureKey as string;

    let body: any;
    try {
      body = await context.request.json();
    } catch {
      return jsonResponse(badRequestResponse("Request body must be valid JSON"), 400);
    }

    const { space_id, environment_id, api_key, user_id, context: customContext } =
      body;

    if (!featureKey || !space_id || !environment_id || !api_key) {
      return new Response(
        JSON.stringify(
          badRequestResponse(
            "featureKey, space_id, environment_id, and api_key are required",
          ),
        ),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const parsedSpaceId = parseBodyInt(space_id);
    const parsedEnvironmentId = parseBodyInt(environment_id);
    if (parsedSpaceId === null || parsedEnvironmentId === null) {
      return jsonResponse(badRequestResponse("space_id and environment_id must be integers"), 400);
    }

    if (customContext !== undefined && (customContext === null || typeof customContext !== "object" || Array.isArray(customContext))) {
      return jsonResponse(badRequestResponse("context must be an object"), 400);
    }

    const rateLimit = await limitService.checkApiRateLimit(parsedSpaceId);
    if (!rateLimit.allowed) {
      return jsonResponse(badRequestResponse(rateLimit.error || "API rate limit exceeded"), 429);
    }

    const result = await evaluationService.evaluateFlag(featureKey, {
      spaceId: parsedSpaceId,
      environmentId: parsedEnvironmentId,
      apiKey: api_key,
      userId: user_id,
      customContext: customContext || {},
    });

    const mappedError = mapEvaluationError(result.error, featureKey);
    if (mappedError) return mappedError;

    // Prepare evaluation context for tracking
    if (result.featureId) {
      const trackContext: EvaluationContext = {
        spaceId: parsedSpaceId,
        environmentId: parsedEnvironmentId,
        featureId: result.featureId,
        apiKey: api_key,
        userId: user_id,
        customContext: customContext || {},
      };

      // Track the evaluation
      await trackWithTimeout(() => analyticsMiddleware.trackEvaluation(trackContext, result));
    }

    return new Response(
      JSON.stringify({
        feature_key: featureKey,
        value: result.value,
        evaluation_time_ms: result.evaluationTimeMs,
        environment: parsedEnvironmentId,
        tracked: !!result.featureId,
        rate_limit: {
          remaining: rateLimit.remaining,
          limit: rateLimit.limit,
        },
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error evaluating feature flag:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to evaluate feature flag",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};

export const OPTIONS: APIRoute = async (context) => {
  const spaceId = parseIntParam(context.url.searchParams.get("space_id"));
  const allowedDomains = await getAllowedDomains(spaceId);
  return preflightResponse(context.request?.headers?.get?.("Origin") ?? null, allowedDomains);
};

export const GET: APIRoute = withCors(handleGet);

export const POST: APIRoute = withCors(handlePost);

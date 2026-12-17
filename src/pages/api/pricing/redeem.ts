import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { checkSpaceEditorAuth } from "@/utils/permissions";
import {
  redeemCodeForSpace,
  resolveSpaceForRedeem,
  RedeemError,
} from "@/application/services/redeem.service";

export const prerender = false;

function jsonResponse(body: object, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const POST: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return jsonResponse({ success: false, error: "Unauthorized" }, 401);
  }
  let body: { code?: unknown; spaceId?: unknown } = {};
  try {
    body = (await context.request.json()) as { code?: unknown; spaceId?: unknown };
  } catch {
    return jsonResponse(
      { success: false, error: "Invalid request body", code: "bad_body" },
      400,
    );
  }
  const code = typeof body.code === "string" ? body.code : "";
  if (!code.trim()) {
    return jsonResponse(
      { success: false, error: "Code is required", code: "bad_code" },
      400,
    );
  }
  const requestedSpaceId =
    typeof body.spaceId === "number" && parsedSpaceId(body.spaceId) !== null
      ? parsedSpaceId(body.spaceId)!
      : undefined;
  let spaceId: number;
  try {
    spaceId = await resolveSpaceForRedeem({
      userId: user.id,
      spaceId: requestedSpaceId,
    });
  } catch (error) {
    if (error instanceof RedeemError) {
      return jsonResponse(
        { success: false, error: error.message, code: error.code },
        error.httpStatus,
      );
    }
    throw error;
  }
  const editor = await checkSpaceEditorAuth(context, spaceId);
  if (!editor.isAuthorized) {
    return jsonResponse(
      { success: false, error: "Forbidden: editor role required" },
      403,
    );
  }
  try {
    const result = await redeemCodeForSpace({
      code,
      spaceId,
      userId: user.id,
    });
    return jsonResponse(
      {
        success: true,
        data: {
          plan: result.plan,
          period: result.period,
          spaceId,
          current_period_start: result.periodStart.toISOString(),
          current_period_end: result.periodEnd.toISOString(),
        },
      },
      200,
    );
  } catch (error) {
    if (error instanceof RedeemError) {
      return jsonResponse(
        { success: false, error: error.message, code: error.code },
        error.httpStatus,
      );
    }
    console.error("Error redeeming code:", error);
    return jsonResponse(
      { success: false, error: "Failed to redeem code" },
      500,
    );
  }
};

function parsedSpaceId(value: number): number | null {
  return Number.isInteger(value) && value > 0 ? value : null;
}

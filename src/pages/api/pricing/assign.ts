import type { APIRoute } from "astro";
import { PricingService } from "@application/services";
import { getUserFromContext, isSuperUser } from "@/utils/auth";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!isSuperUser(user)) {
    return new Response(JSON.stringify({ error: "Forbidden: plan assignment requires superuser privileges" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }
  const body = (await context.request.json().catch(() => ({}))) as { planSlug?: string; userId?: number };
  const { planSlug, userId } = body;
  if (!planSlug) {
    return new Response(JSON.stringify({ error: "planSlug is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const targetUserId = typeof userId === "number" ? userId : user.id;
  try {
    const pricingService = PricingService.getInstance();
    await pricingService.assignPlanToUser(targetUserId, planSlug);
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error assigning plan to user:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { successResponse, unauthorizedResponse, forbiddenResponse, badRequestResponse } from "@/utils/api";
import { checkSpaceAccessAuth } from "@/utils/permissions";
import { PricingService, SpaceService } from "@application/services";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const { spaceId } = context.params;
    if (!spaceId || typeof spaceId !== "string") {
      return new Response(JSON.stringify(badRequestResponse("Space ID is required")), { status: 400 });
    }
    const spaceService = new SpaceService();
    const space = await spaceService.getSpace(Number(spaceId));
    if (!space) {
      return new Response(JSON.stringify(badRequestResponse("Space not found")), { status: 404 });
    }
    const access = await checkSpaceAccessAuth(context, space.id);
    if (!access.isAuthorized) {
      return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
    }
    const pricingService = PricingService.getInstance();
    const subscription = await pricingService.getUserSubscription(space.owner_id);
    return new Response(JSON.stringify(successResponse(subscription)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching space subscription:", error);
    return new Response(JSON.stringify(badRequestResponse("Failed to fetch subscription")), { status: 400 });
  }
};

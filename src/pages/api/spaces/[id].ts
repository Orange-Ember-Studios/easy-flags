import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, forbiddenResponse, badRequestResponse } from "@/utils/api";
import { checkSpaceAccessAuth, checkSpaceAdminAuth } from "@/utils/permissions";
import { SpaceService } from "@application/services";
import { toPlainObject, toPlainObjects } from "@/lib/serialize";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  const { params } = context;
  try {
    const spaceService = new SpaceService();
    if (params.id) {
      const spaceSlug = params.id as string;
      const space = await spaceService.getSpaceBySlug(spaceSlug);
      if (!space) {
        return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
      }
      const access = await checkSpaceAccessAuth(context, space.id);
      if (!access.isAuthorized) {
        return new Response(JSON.stringify(forbiddenResponse()), { status: 403 });
      }
      return new Response(JSON.stringify(toPlainObject(space)), { status: 200 });
    }
    const spaces = await spaceService.getUserSpaces(user.id);
    return new Response(JSON.stringify(toPlainObjects(spaces)), { status: 200 });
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
    const spaceService = new SpaceService();
    const body = (await context.request.json()) as { name?: string; description?: string };
    if (!body.name) {
      return new Response(JSON.stringify(badRequestResponse("Space name is required")), { status: 400 });
    }
    const space = await spaceService.createSpace(user.id, {
      name: body.name,
      description: body.description || "",
    });
    return new Response(JSON.stringify(toPlainObject(space)), { status: 201 });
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
  const { params } = context;
  try {
    const spaceSlug = params.id as string;
    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const { isAuthorized } = await checkSpaceAdminAuth(context, space.id);
    if (!isAuthorized) {
      return new Response(
        JSON.stringify({ error: "Insufficient permissions to update this space" }),
        { status: 403 },
      );
    }
    const body = (await context.request.json()) as { name?: string; description?: string };
    const updated = await spaceService.updateSpace(space.id, {
      name: body.name,
      description: body.description,
    });
    return new Response(JSON.stringify(toPlainObject(updated)), { status: 200 });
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
  const { params } = context;
  try {
    const spaceSlug = params.id as string;
    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const { isAuthorized } = await checkSpaceAdminAuth(context, space.id);
    if (!isAuthorized) {
      return new Response(
        JSON.stringify({ error: "Insufficient permissions to delete this space" }),
        { status: 403 },
      );
    }
    await spaceService.deleteSpace(space.id);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

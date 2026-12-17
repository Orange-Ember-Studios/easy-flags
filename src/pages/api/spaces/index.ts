import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import {
  successResponse,
  unauthorizedResponse,
  badRequestResponse,
} from "@/utils/api";
import { SpaceService, TeamMemberService } from "@application/services";
import { toPlainObject, toPlainObjects } from "@/lib/serialize";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);

  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), {
      status: 401,
    });
  }

  try {
    const spaceService = new SpaceService();
    const spaces = await spaceService.getUserSpaces(user.id);
    return new Response(JSON.stringify(successResponse(toPlainObjects(spaces))), {
      status: 200,
    });
  } catch (error) {
    console.error("Error fetching spaces:", error);
    return new Response(
      JSON.stringify(badRequestResponse("Failed to fetch spaces")),
      { status: 400 },
    );
  }
};

export const POST: APIRoute = async (context) => {
  const user = await getUserFromContext(context);

  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), {
      status: 401,
    });
  }

  try {
    const body = (await context.request.json()) as {
      name?: string;
      description?: string;
    };
    const { name, description } = body;

    if (!name) {
      return new Response(
        JSON.stringify(badRequestResponse("Space name is required")),
        { status: 400 },
      );
    }

    const spaceService = new SpaceService();
    const newSpace = await spaceService.createSpace(user.id, {
      name,
      description: description || "",
    });

    try {
      const teamMemberService = new TeamMemberService();
      await teamMemberService.addTeamMember(newSpace.id, user.id, 2); // 2 = admin role
    } catch (err) {
      console.error("Warning: Failed to add space owner as team member:", err);
    }

    return new Response(JSON.stringify(successResponse(toPlainObject(newSpace))), {
      status: 201,
    });
  } catch (error) {
    console.error("Error creating space:", error);
    return new Response(
      JSON.stringify(badRequestResponse("Failed to create space")),
      { status: 400 },
    );
  }
};

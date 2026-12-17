

import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse } from "@/utils/api";
import { checkSpaceAdminAuth } from "@/utils/permissions";
import { TeamMemberService, SpaceService, EmailService } from "@application/services";
import { getRepositoryRegistry } from "@infrastructure/registry";
import { toPlainObjects } from "@/lib/serialize";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), {
      status: 401,
    });
  }

  try {
    const { params } = context;
    const spaceSlug = params.spaceId as string;

    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), {
        status: 404,
      });
    }

    const teamMemberService = new TeamMemberService();
    const members = await teamMemberService.getTeamMembers(space.id);
    return new Response(JSON.stringify(toPlainObjects(members)), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Internal server error",
      }),
      { status: 500 },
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
    const { params } = context;
    const spaceSlug = params.spaceId as string;

    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), {
        status: 404,
      });
    }

    const { isAuthorized } = await checkSpaceAdminAuth(context, space.id);
    if (!isAuthorized) {
      return new Response(
        JSON.stringify({
          error: "Insufficient permissions to manage team members",
        }),
        { status: 403 },
      );
    }

    const teamMemberService = new TeamMemberService();
    const registry = getRepositoryRegistry();
    const body = (await context.request.json()) as {
      email?: string;
      role_id?: number;
    };

    const userRepo = registry.getUserRepository();
    const email = body.email ?? "";
    let targetUser = await userRepo.findByEmail(email);

     if (!targetUser) {
       targetUser = await userRepo.create({
         username: email.split('@')[0],
         email,
         is_verified: false,
       });
     }

    const token = await teamMemberService.generateInvitationToken(
      space.id,
      targetUser.email,
      body.role_id || 4
    );

    await EmailService.getInstance().sendTeamInvitationEmail(
      targetUser.email,
      targetUser.username,
      token
    );
    return new Response(JSON.stringify({ message: "Invitation sent" }), { status: 201 });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Internal server error",
      }),
      { status: 500 },
    );
  }
};

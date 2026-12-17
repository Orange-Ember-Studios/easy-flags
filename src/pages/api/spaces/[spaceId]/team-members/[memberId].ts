import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { unauthorizedResponse, badRequestResponse } from "@/utils/api";
import { checkSpaceAdminAuth } from "@/utils/permissions";
import { TeamMemberService, SpaceService } from "@application/services";
import { getRepositoryRegistry } from "@infrastructure/registry";

export const prerender = false;

export const PUT: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), { status: 401 });
  }
  try {
    const spaceSlug = context.params.spaceId as string;
    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const { isAuthorized } = await checkSpaceAdminAuth(context, space.id);
    if (!isAuthorized) {
      return new Response(
        JSON.stringify({ error: "Insufficient permissions to modify team member roles" }),
        { status: 403 },
      );
    }
    const memberId = parseInt(context.params.memberId as string);
    const registry = getRepositoryRegistry();
    const spaceMemberRepo = registry.getSpaceMemberRepository();
    const existing = await spaceMemberRepo.findById(memberId);
    if (!existing || existing.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Team member not found" }), { status: 404 });
    }
    const body = (await context.request.json()) as { role_id?: number };
    if (!body.role_id || !Number.isInteger(body.role_id) || body.role_id <= 0) {
      return new Response(JSON.stringify(badRequestResponse("role_id is required and must be a positive integer")), { status: 400 });
    }
    const teamMemberService = new TeamMemberService();
    const member = await teamMemberService.updateTeamMemberRole(memberId, body.role_id);
    return new Response(JSON.stringify(member), { status: 200 });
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
  try {
    const spaceSlug = context.params.spaceId as string;
    const spaceService = new SpaceService();
    const space = await spaceService.getSpaceBySlug(spaceSlug);
    if (!space) {
      return new Response(JSON.stringify({ error: "Space not found" }), { status: 404 });
    }
    const { isAuthorized } = await checkSpaceAdminAuth(context, space.id);
    if (!isAuthorized) {
      return new Response(
        JSON.stringify({ error: "Insufficient permissions to remove team members" }),
        { status: 403 },
      );
    }
    const teamMemberService = new TeamMemberService();
    const registry = getRepositoryRegistry();
    const memberId = parseInt(context.params.memberId as string);
    const spaceMemberRepo = registry.getSpaceMemberRepository();
    const member = await spaceMemberRepo.findById(memberId);
    if (!member || member.space_id !== space.id) {
      return new Response(JSON.stringify({ error: "Team member not found" }), { status: 404 });
    }
    await teamMemberService.removeTeamMember(space.id, member.user_id);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500 },
    );
  }
};

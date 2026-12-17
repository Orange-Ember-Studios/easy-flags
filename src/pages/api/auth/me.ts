import type { APIRoute } from "astro";
import { getUserFromContext } from "@/utils/auth";
import { getUserById } from "@/lib/auth-service";
import { successResponse, unauthorizedResponse } from "@/utils/api";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const payload = await getUserFromContext(context);

  if (!payload) {
    return new Response(JSON.stringify(unauthorizedResponse()), {
      status: 401,
    });
  }

  const user = await getUserById(payload.id);

  if (!user) {
    return new Response(JSON.stringify(unauthorizedResponse()), {
      status: 401,
    });
  }

  return new Response(JSON.stringify(successResponse(user)), { status: 200 });
};

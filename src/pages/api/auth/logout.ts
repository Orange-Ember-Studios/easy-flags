import type { APIRoute } from "astro";
import {
  clearAuthCookie,
  clearRefreshTokenCookie,
  getUserFromContext,
  getRefreshTokenFromCookies,
  verifyRefreshToken,
  revokeAllRefreshTokens,
} from "@/utils/auth";
import { revokeUserTokens } from "@/lib/auth-service";
import { successResponse, unauthorizedResponse } from "@/utils/api";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const user = await getUserFromContext(context);
  let userId: number | null = user?.id ?? null;
  if (!userId) {
    const refreshToken = getRefreshTokenFromCookies(context);
    if (refreshToken) {
      const verified = await verifyRefreshToken(refreshToken);
      if (verified) {
        userId = verified.userId;
      }
    }
  }
  if (!userId) {
    clearAuthCookie(context);
    clearRefreshTokenCookie(context);
    return new Response(JSON.stringify(unauthorizedResponse()), {
      status: 401,
    });
  }
  await revokeUserTokens(userId);
  await revokeAllRefreshTokens(userId);
  clearAuthCookie(context);
  clearRefreshTokenCookie(context);
  return new Response(
    JSON.stringify(
      successResponse({
        message: "Logged out successfully. All sessions revoked.",
      }),
    ),
    { status: 200 },
  );
};

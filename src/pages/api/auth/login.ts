import type { APIRoute } from "astro";
import { setAuthCookie, setRefreshTokenCookie, signToken, createRefreshToken } from "@/utils/auth";
import { successResponse, badRequestResponse } from "@/utils/api";
import { getSafeRedirectUrl } from "@/utils/redirect";
import { verifyCredentials } from "@/lib/auth-service";
import { validateBody, authSchemas, validationErrorResponse } from "@/lib/validation";
import {
  checkRateLimit,
  getRateLimitConfig,
  getClientIdentifier,
  getRateLimitHeaders,
} from "@/lib/rate-limit";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const clientId = getClientIdentifier(context.request, "auth");
  const config = getRateLimitConfig("auth");
  const rateLimit = checkRateLimit(clientId, config);

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify(badRequestResponse("Too many requests. Please try again later.")),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          ...getRateLimitHeaders(rateLimit.remaining, rateLimit.resetAt),
        },
      },
    );
  }

  try {
    let body;
    try {
      const clonedRequest = context.request.clone();
      const text = await clonedRequest.text();
      if (!text || text.trim() === "") {
        return new Response(
          JSON.stringify(badRequestResponse("Request body cannot be empty")),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
      body = JSON.parse(text);
    } catch {
      return new Response(
        JSON.stringify(
          badRequestResponse("Invalid request format. Please send valid JSON."),
        ),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const { username, password, redirectUrl } = body;

    const validation = validateBody(body, authSchemas.login);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }

    const sanitizedRedirectUrl = getSafeRedirectUrl(redirectUrl);

    const user = await verifyCredentials(username, password);

    if (!user) {
      return new Response(
        JSON.stringify(badRequestResponse("Invalid username or password")),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            ...getRateLimitHeaders(rateLimit.remaining, rateLimit.resetAt),
          },
        }
      );
    }

    const token = signToken({
      id: user.id,
      username: user.username,
      email: user.email,
      role_id: user.role_id,
      token_version: user.token_version,
    });

    const refreshToken = await createRefreshToken(user.id);

    setAuthCookie(context, token);
    setRefreshTokenCookie(context, refreshToken);

    return new Response(
      JSON.stringify(
        successResponse({
          user: {
            id: user.id,
            username: user.username,
            email: user.email,
            role_id: user.role_id,
          },
          expiresIn: 3600,
          redirectUrl: sanitizedRedirectUrl,
        })
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...getRateLimitHeaders(rateLimit.remaining, rateLimit.resetAt),
        },
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Login failed";
    if (errorMessage === "ACCOUNT_NOT_VERIFIED") {
      return new Response(
        JSON.stringify(badRequestResponse("Account verification required. Please check your email.", "ACCOUNT_NOT_VERIFIED")),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify(
        badRequestResponse(
          error instanceof Error
            ? `Login failed: ${error.message}`
            : "Login failed. Please try again.",
        ),
      ),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
};

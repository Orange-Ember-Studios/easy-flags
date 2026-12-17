import type { APIRoute } from "astro";
import { successResponse, badRequestResponse } from "@/utils/api";
import { createUser } from "@/lib/auth-service";
import { validateBody, authSchemas, validationErrorResponse } from "@/lib/validation";
import { validateEmail } from "@/domain/validators/email.validator";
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

    const { username, email, password } = body;

    if (!validateEmail(email)) {
      return new Response(
        JSON.stringify(badRequestResponse("Invalid email format")),
        { status: 400 }
      );
    }
    const validation = validateBody(body, authSchemas.register);
    if (validation) {
      return validationErrorResponse(validation.errors);
    }
    const user = await createUser(username, email, password, 2);

    return new Response(
      JSON.stringify(
        successResponse({
          message: "Registration successful. Please check your email to verify your account.",
          user: {
            id: user.id,
            username: user.username,
            email: user.email,
            role_id: user.role_id,
          },
        })
      ),
      {
        status: 201,
        headers: {
          "Content-Type": "application/json",
          ...getRateLimitHeaders(rateLimit.remaining, rateLimit.resetAt),
        },
      }
    );
  } catch (error) {
    console.error("Registration error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Registration failed";
    const isDuplicateError =
      errorMessage.includes("already exists") ||
      errorMessage.includes("UNIQUE");
    return new Response(JSON.stringify(badRequestResponse(errorMessage)), {
      status: isDuplicateError ? 409 : 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

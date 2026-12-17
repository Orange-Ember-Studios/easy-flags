
/// <reference types="@cloudflare/workers-types" />
import type { D1Database as WorkersD1Database } from "@cloudflare/workers-types";

declare namespace Cloudflare {
  interface Env {
    DB: WorkersD1Database;
    JWT_SECRET?: string;
    DATABASE_URL?: string;
    DATABASE_AUTH_TOKEN?: string;
    SITE_URL?: string;
    ADMIN_USER?: string;
    ADMIN_PASS?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
    SENTRY_DSN?: string;
    PUBLIC_WOMPI_PUBLIC_KEY?: string;
    WOMPI_PUBLIC_KEY?: string;
    WOMPI_PRIVATE_KEY?: string;
    WOMPI_INTEGRITY_SECRET?: string;
    WOMPI_EVENT_SECRET?: string;
    NODE_ENV?: string;
  }
}

declare global {
  type D1Database = WorkersD1Database;
}

import { defineConfig, envField } from "astro/config";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import robotsTxt from "astro-robots-txt";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  site: "https://easy-flags.orangeember.com",
  output: "server",
  server: {
    port: 3000,
    host: true,
  },
  env: {
    schema: {
      JWT_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
      DATABASE_URL: envField.string({ context: "server", access: "public", optional: true }),
      DATABASE_AUTH_TOKEN: envField.string({ context: "server", access: "secret", optional: true }),
      SITE_URL: envField.string({ context: "server", access: "public", optional: true }),
      ADMIN_USER: envField.string({ context: "server", access: "public", optional: true }),
      ADMIN_PASS: envField.string({ context: "server", access: "secret", optional: true }),
      RESEND_API_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      EMAIL_FROM: envField.string({ context: "server", access: "public", optional: true }),
      SENTRY_DSN: envField.string({ context: "server", access: "secret", optional: true }),
      PUBLIC_WOMPI_PUBLIC_KEY: envField.string({ context: "server", access: "public", optional: true }),
      WOMPI_PUBLIC_KEY: envField.string({ context: "server", access: "public", optional: true }),
      WOMPI_PRIVATE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      WOMPI_INTEGRITY_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
      WOMPI_EVENT_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
      NODE_ENV: envField.string({ context: "server", access: "public", optional: true }),
    },
  },
  vite: {
    plugins: [tailwindcss(), tsconfigPaths()],
  },
  integrations: [react({ include: ["**/react/**"] }), sitemap(), robotsTxt()],
  i18n: {
    defaultLocale: "en",
    locales: ["en", "es", "fr"],
    routing: {
      prefixDefaultLocale: true,
      strategy: "pathname",
    },
  },
  adapter: cloudflare(),
});

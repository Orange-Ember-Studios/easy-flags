import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    alias: [
      {
        find: "astro:env/server",
        replacement: fileURLToPath(new URL("./src/test/astro-env-server-stub.ts", import.meta.url)),
      },
      {
        find: "astro:env/client",
        replacement: fileURLToPath(new URL("./src/test/astro-env-server-stub.ts", import.meta.url)),
      },
      {
        find: "cloudflare:workers",
        replacement: fileURLToPath(new URL("./src/test/astro-env-server-stub.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    globals: true,
    css: false,
  },
});

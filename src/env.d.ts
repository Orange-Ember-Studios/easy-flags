/// <reference path="../.astro/types.d.ts" />
/// <reference path="./cloudflare-env.d.ts" />

interface Window {
  WidgetCheckout: any;
}

declare namespace App {
  interface Locals {
    runtime?: {
      env?: Record<string, unknown>;
      cf?: unknown;
      ctx?: unknown;
    };
    cfContext?: unknown;
  }
}

import { env as workerEnv } from "cloudflare:workers";
import { getSecret } from "astro:env/server";

let runtimeBinding: unknown;

export function setRuntimeD1Binding(binding: unknown): void {
  runtimeBinding = binding;
}

export function getRuntimeEnv(key: string): string | undefined {
  if (runtimeBinding && key === "DB") return undefined;

  try {
    const secret = getSecret(key);
    if (typeof secret === "string" && secret.length > 0) return secret;
  } catch {
  }

  try {
    const fromMeta = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env?.[key];
    if (typeof fromMeta === "string" && fromMeta.length > 0) return fromMeta;
    if (typeof fromMeta === "number" || typeof fromMeta === "boolean") return String(fromMeta);
  } catch {
  }

  try {
    const fromProcess = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[key];
    if (typeof fromProcess === "string" && fromProcess.length > 0) return fromProcess;
  } catch {
  }

  return undefined;
}

export function getD1Binding(): D1Database | undefined {
  if (runtimeBinding && typeof runtimeBinding === "object" && "prepare" in (runtimeBinding as Record<string, unknown>)) {
    return runtimeBinding as D1Database;
  }
  try {
    const binding = (workerEnv as unknown as Record<string, unknown>)?.DB;
    if (binding && typeof binding === "object" && "prepare" in (binding as Record<string, unknown>)) {
      return binding as D1Database;
    }
  } catch {
  }
  return undefined;
}

export const EnvManager = {
  get(key: string): string {
    return getRuntimeEnv(key) ?? "";
  },
};

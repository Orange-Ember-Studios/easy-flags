export const env: Record<string, unknown> = {};

export function getSecret(key: string): string | undefined {
  try {
    const fromMeta = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env?.[key];
    if (typeof fromMeta === "string" && fromMeta.length > 0) return fromMeta;
  } catch {
  }
  try {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[key];
    if (typeof proc === "string" && proc.length > 0) return proc;
  } catch {
  }
  return undefined;
}

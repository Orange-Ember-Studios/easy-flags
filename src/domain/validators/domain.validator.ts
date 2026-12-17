const HOSTNAME_PATTERN =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeDomain(raw: string): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim().toLowerCase();
  if (!value || value.includes("*")) return null;
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  const slashIndex = value.indexOf("/");
  if (slashIndex !== -1) value = value.slice(0, slashIndex);
  value = value.replace(/:\d+$/, "").replace(/\.$/, "");
  if (!value || value.length > 253 || !HOSTNAME_PATTERN.test(value)) return null;
  return value;
}

export function parseAllowedDomains(
  input: unknown,
): { domains: string[] } | { error: string } {
  let entries: string[];
  if (input === undefined) {
    return { error: "allowed_domains is required" };
  }
  if (input === null) {
    entries = [];
  } else if (typeof input === "string") {
    entries = input.split(/[\n,]/);
  } else if (Array.isArray(input) && input.every((entry) => typeof entry === "string")) {
    entries = input as string[];
  } else {
    return { error: "allowed_domains must be a string or an array of strings" };
  }

  const domains: string[] = [];
  for (const entry of entries) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const normalized = normalizeDomain(trimmed);
    if (!normalized) return { error: `Invalid domain: ${trimmed}` };
    if (!domains.includes(normalized)) domains.push(normalized);
  }
  return { domains };
}

export function splitAllowedDomains(stored: string | null | undefined): string[] {
  if (!stored) return [];
  return stored
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);
}

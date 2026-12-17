import type { AstroGlobal } from "astro";
import { getUserFromContext, type UserPayload } from "./auth";
import { getLocalizedPath } from "@/infrastructure/i18n/translator";
import { translations } from "@/infrastructure/i18n/locales";

export async function getUserFromAstroContext(
  astroContext: AstroGlobal,
): Promise<UserPayload | null> {
  return await getUserFromContext(astroContext as any);
}

export async function requireAuth(astroContext: AstroGlobal): Promise<boolean> {
  const user = await getUserFromContext(astroContext as any);
  return user !== null;
}

function getCurrentLocale(url: URL): string {
  const parts = url.pathname.split("/");
  const firstPart = parts[1];
  const supportedLocales = Object.keys(translations);
  return supportedLocales.includes(firstPart) ? firstPart : "en";
}

export function getLoginUrl(astroContext: AstroGlobal): string {
  const currentUrl = astroContext.url.pathname + astroContext.url.search;
  const locale = getCurrentLocale(astroContext.url);
  const localizedLogin = getLocalizedPath("/login", locale, Object.keys(translations));
  return `${localizedLogin}?redirect=${encodeURIComponent(currentUrl)}`;
}

export async function redirectIfAuthenticated(
  astroContext: AstroGlobal,
  redirectTo: string = "/spaces",
): Promise<boolean> {
  const user = await getUserFromContext(astroContext);
  if (!user) return false;
  const urlRedirect = astroContext.url.searchParams.get("redirect");
  if (urlRedirect) return true;
  return true;
}

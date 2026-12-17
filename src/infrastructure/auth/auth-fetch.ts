let refreshPromise: Promise<Response> | null = null;

export async function refreshAccessToken(): Promise<Response> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh-token", {
      method: "POST",
      credentials: "include",
    }).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const first = await fetch(input, { ...init, credentials: "include" });
  if (first.status !== 401) {
    return first;
  }
  const refresh = await refreshAccessToken();
  if (!refresh.ok) {
    return first;
  }
  return fetch(input, { ...init, credentials: "include" });
}

export function isUnauthorizedResponse(response: Response): boolean {
  return response.status === 401;
}

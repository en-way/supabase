const KNOWN_STATIC_ROUTES = /^\/(mistakes|vocabulary|profile|exam|practice|login|admin)$/;

export function normalizeRouteTrailingSlash(pathname: string): string {
  return KNOWN_STATIC_ROUTES.test(pathname) ? `${pathname}/` : pathname;
}

export function getSafeRedirectTarget(): string {
  if (typeof window === "undefined") return "/";
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get("redirect");
    if (!r) return "/";

    if (r.startsWith("//") || r.startsWith("/\\") || r.includes("\\")) {
      return "/";
    }

    const parsed = new URL(r, window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return "/";
    }

    if (
      parsed.pathname === "/login" ||
      parsed.pathname === "/login/" ||
      parsed.pathname.startsWith("/login")
    ) {
      return "/";
    }

    return normalizeRouteTrailingSlash(parsed.pathname) + parsed.search;
  } catch {
    return "/";
  }
}

export function getSafeAnnouncementHref(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("/\\") &&
    !trimmed.includes("\\")
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

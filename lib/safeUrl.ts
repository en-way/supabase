const KNOWN_STATIC_ROUTES = /^\/(mistakes|vocabulary|profile|settings|exam|practice|login|admin)$/;

export function normalizeRouteTrailingSlash(pathname: string): string {
  return KNOWN_STATIC_ROUTES.test(pathname) ? `${pathname}/` : pathname;
}

const CONTROL_OR_BACKSLASH_RE = /[\u0000-\u001f\u007f\\]/;

export function getSafeRedirectTarget(): string {
  if (typeof window === "undefined") return "/";
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get("redirect");
    if (!r) return "/";

    if (CONTROL_OR_BACKSLASH_RE.test(r) || !r.startsWith("/") || r.startsWith("//")) {
      return "/";
    }

    const parsed = new URL(r, window.location.origin);
    if (
      parsed.origin !== window.location.origin ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return "/";
    }

    if (
      parsed.pathname === "/login" ||
      parsed.pathname === "/login/" ||
      parsed.pathname.startsWith("/login")
    ) {
      return "/";
    }

    const target = normalizeRouteTrailingSlash(parsed.pathname) + parsed.search;
    const finalParsed = new URL(target, window.location.origin);
    if (
      finalParsed.origin !== window.location.origin ||
      !finalParsed.pathname.startsWith("/") ||
      finalParsed.pathname.startsWith("//")
    ) {
      return "/";
    }
    return target;
  } catch {
    return "/";
  }
}

export function getSafeAnnouncementHref(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_OR_BACKSLASH_RE.test(trimmed)) return null;
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) return null;
    try {
      const parsedRelative = new URL(trimmed, "https://enway.local");
      if (
        parsedRelative.origin !== "https://enway.local" ||
        !parsedRelative.pathname.startsWith("/") ||
        parsedRelative.pathname.startsWith("//")
      ) {
        return null;
      }
      return parsedRelative.pathname + parsedRelative.search + parsedRelative.hash;
    } catch {
      return null;
    }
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

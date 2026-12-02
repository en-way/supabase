export type ThemeColorId = "emerald" | "violet" | "ocean" | "rose" | "amber";

export interface ThemeColorOption {
  id: ThemeColorId;
  label: string;
  desc: string;
  swatchClass: string;
}

export const DEFAULT_THEME_COLOR: ThemeColorId = "emerald";
export const THEME_COLOR_STORAGE_KEY = "enway_theme_color";
export const THEME_COLOR_EVENT_NAME = "enway_theme_color_changed";

export const VALID_THEME_COLORS: readonly ThemeColorId[] = [
  "emerald",
  "violet",
  "ocean",
  "rose",
  "amber",
] as const;

export const THEME_COLOR_OPTIONS: readonly ThemeColorOption[] = [
  {
    id: "emerald",
    label: "翡翠绿",
    desc: "清透护眼森系青绿（默认）",
    swatchClass: "swatch-emerald",
  },
  {
    id: "violet",
    label: "靛紫",
    desc: "活力紫靛渐变",
    swatchClass: "swatch-violet",
  },
  {
    id: "ocean",
    label: "晴空蓝",
    desc: "沉静理性海洋天蓝",
    swatchClass: "swatch-ocean",
  },
  {
    id: "rose",
    label: "绯樱红",
    desc: "明快热忱绯红珊瑚",
    swatchClass: "swatch-rose",
  },
  {
    id: "amber",
    label: "琥珀橙",
    desc: "温暖晨光琥珀暖橘",
    swatchClass: "swatch-amber",
  },
] as const;

export function isValidThemeColor(value: string | null | undefined): value is ThemeColorId {
  return (
    value === "emerald" ||
    value === "violet" ||
    value === "ocean" ||
    value === "rose" ||
    value === "amber"
  );
}

export function getSavedThemeColor(): ThemeColorId {
  if (typeof window === "undefined") return DEFAULT_THEME_COLOR;
  try {
    const raw = localStorage.getItem(THEME_COLOR_STORAGE_KEY);
    if (isValidThemeColor(raw)) return raw;
  } catch {}
  return DEFAULT_THEME_COLOR;
}

export function getActiveThemeColor(): ThemeColorId {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.themeColor;
    if (isValidThemeColor(attr)) return attr;
  }
  return getSavedThemeColor();
}

export function applyThemeColor(color: ThemeColorId, persist = true): void {
  const safeColor: ThemeColorId = isValidThemeColor(color) ? color : DEFAULT_THEME_COLOR;
  if (typeof document !== "undefined") {
    if (safeColor === "violet") {
      delete document.documentElement.dataset.themeColor;
    } else {
      document.documentElement.dataset.themeColor = safeColor;
    }
  }
  if (persist && typeof window !== "undefined") {
    try {
      localStorage.setItem(THEME_COLOR_STORAGE_KEY, safeColor);
    } catch {}
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(THEME_COLOR_EVENT_NAME, { detail: { color: safeColor } })
    );
  }
}

export const THEME_MODE_EVENT_NAME = "enway_theme_mode_changed";

export function syncThemeFromPreferences(isLoginRoute: boolean): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (isLoginRoute) {
    // Login/Register page always uses clean default Emerald + system dark/light preference
    document.documentElement.dataset.themeColor = DEFAULT_THEME_COLOR;
    let isDark = false;
    try {
      isDark = Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", isDark);
    } catch {}
    window.dispatchEvent(
      new CustomEvent(THEME_COLOR_EVENT_NAME, { detail: { color: DEFAULT_THEME_COLOR } })
    );
    window.dispatchEvent(
      new CustomEvent(THEME_MODE_EVENT_NAME, { detail: { isDark } })
    );
    return;
  }

  const savedColor = getSavedThemeColor();
  if (savedColor === "violet") {
    delete document.documentElement.dataset.themeColor;
  } else {
    document.documentElement.dataset.themeColor = savedColor;
  }

  let isDark = false;
  try {
    const savedTheme = localStorage.getItem("enway_theme");
    isDark =
      savedTheme === "dark"
        ? true
        : savedTheme === "light"
          ? false
          : Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", isDark);
  } catch {}

  window.dispatchEvent(
    new CustomEvent(THEME_COLOR_EVENT_NAME, { detail: { color: savedColor } })
  );
  window.dispatchEvent(
    new CustomEvent(THEME_MODE_EVENT_NAME, { detail: { isDark } })
  );
}

export function subscribeThemeColor(listener: (color: ThemeColorId) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleCustom = (e: Event) => {
    const detailColor = (e as CustomEvent<{ color?: ThemeColorId }>).detail?.color;
    listener(isValidThemeColor(detailColor) ? detailColor : getActiveThemeColor());
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === THEME_COLOR_STORAGE_KEY) {
      const next = getSavedThemeColor();
      if (typeof document !== "undefined") {
        if (next === "violet") {
          delete document.documentElement.dataset.themeColor;
        } else {
          document.documentElement.dataset.themeColor = next;
        }
      }
      listener(next);
    }
  };
  window.addEventListener(THEME_COLOR_EVENT_NAME, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(THEME_COLOR_EVENT_NAME, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

export type DeviceKind = "desktop" | "mobile" | "tablet" | "unknown";

export interface ParsedDeviceInfo {
  kind: DeviceKind;
  os: string;
  browser: string;
  label: string;
}

/**
 * Zero-dependency User-Agent parser for login session inspection.
 */
export function parseUserAgent(ua?: string | null): ParsedDeviceInfo {
  const raw = (ua || "").trim();
  if (!raw) {
    return {
      kind: "unknown",
      os: "未知系统",
      browser: "未知浏览器",
      label: "未知设备",
    };
  }

  let os = "未知系统";
  let kind: DeviceKind = "unknown";

  if (/iPad/i.test(raw) || (/Macintosh/i.test(raw) && /Mobile/i.test(raw))) {
    os = "iPadOS";
    kind = "tablet";
  } else if (/iPhone|iPod/i.test(raw)) {
    os = "iOS";
    kind = "mobile";
  } else if (/HarmonyOS/i.test(raw)) {
    os = "HarmonyOS";
    kind = /Tablet|Pad/i.test(raw) ? "tablet" : "mobile";
  } else if (/Android/i.test(raw)) {
    os = "Android";
    kind = /Mobile/i.test(raw) ? "mobile" : "tablet";
  } else if (/Windows NT 10\.0|Windows NT 11\.0/i.test(raw)) {
    os = "Windows 10/11";
    kind = "desktop";
  } else if (/Windows/i.test(raw)) {
    os = "Windows";
    kind = "desktop";
  } else if (/Mac OS X|Macintosh/i.test(raw)) {
    os = "macOS";
    kind = "desktop";
  } else if (/CrOS/i.test(raw)) {
    os = "ChromeOS";
    kind = "desktop";
  } else if (/Linux/i.test(raw)) {
    os = "Linux";
    kind = "desktop";
  }

  let browser = "客户端";
  if (/MicroMessenger/i.test(raw)) {
    browser = "微信内置浏览器";
  } else if (/Quark/i.test(raw)) {
    browser = "夸克浏览器";
  } else if (/\b(?:Edg|EdgA|EdgiOS|Edge)\//i.test(raw)) {
    browser = "Microsoft Edge";
  } else if (/\bOPR\/|\bOpera(?:\/|\s)/i.test(raw)) {
    browser = "Opera";
  } else if (/\b(?:Firefox|FxiOS)\//i.test(raw)) {
    browser = "Firefox";
  } else if (/\b(?:CriOS|Chrome)\//i.test(raw) && !/\bChromium\//i.test(raw)) {
    browser = "Chrome";
  } else if (/\bSafari\//i.test(raw) && !/\b(?:Chrome|Chromium)\//i.test(raw)) {
    browser = "Safari";
  } else if (/\bChromium\//i.test(raw)) {
    browser = "Chromium";
  } else if (/^(?:curl|wget|python-requests|Go-http-client|node|Undici)\b/i.test(raw)) {
    browser = "脚本/API 客户端";
    kind = "unknown";
  } else if (/Mozilla\//i.test(raw)) {
    browser = "浏览器";
  }

  return {
    kind,
    os,
    browser,
    label: `${os} · ${browser}`,
  };
}

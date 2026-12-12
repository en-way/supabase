"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { User as AuthUser } from "@supabase/supabase-js";
import type {
  SiteNotificationItem,
  SystemAnnouncementRow,
  UserProfile,
} from "@/types/user";
import { clearAllUserSessionArtifacts } from "@/lib/storage/local";
import { runWithHighPriority } from "@/lib/quotaSentinel";
import { THEME_MODE_EVENT_NAME } from "@/lib/themeColor";
import { useDismiss } from "@/hooks/useDismiss";
import { useMountTransition } from "@/components/motion/useMountTransition";
import { ThemeColorPicker } from "@/components/motion/ThemeColorPicker";
import { ThemeToggleButton, toggleThemeWithTransition } from "@/components/motion/ThemeToggle";
import { NotificationCenterPopover } from "@/components/NotificationCenterPopover";
import {
  BookOpen,
  LogOut,
  Shield,
  FileText,
  AlertCircle,
  Bookmark,
  X,
  Bell,
  Palette,
  Settings,
} from "lucide-react";
import AnnouncementBanner from "@/components/AnnouncementBanner";

const NavbarOverlays = dynamic(
  () => import("@/components/NavbarOverlays").then((m) => m.NavbarOverlays),
  { ssr: false }
);

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [isDark, setIsDark] = useState(false);

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isLoggingOutRef = useRef(false);
  const [showMobileUserMenu, setShowMobileUserMenu] = useState(false);
  const [hasOpenedOverlays, setHasOpenedOverlays] = useState(false);

  useEffect(() => {
    if (showLogoutModal || showMobileUserMenu) {
      setHasOpenedOverlays(true);
    }
  }, [showLogoutModal, showMobileUserMenu]);

  const [activeAnnouncement, setActiveAnnouncement] = useState<SystemAnnouncementRow | null>(null);
  const [siteNotifications, setSiteNotifications] = useState<SiteNotificationItem[]>([]);
  const [hasPendingUnauthReset, setHasPendingUnauthReset] = useState(false);
  const [loginSyncWarning, setLoginSyncWarning] = useState<string | null>(null);
  const [refreshingNotifs, setRefreshingNotifs] = useState(false);
  const [readAnnouncementTs, setReadAnnouncementTs] = useState<string>("");
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() => new Set());
  const [readAllBeforeMs, setReadAllBeforeMs] = useState<number>(0);
  const [showAnnouncementDetail, setShowAnnouncementDetail] = useState(false);
  const [notifMobileTopPx, setNotifMobileTopPx] = useState<number | null>(null);
  const [showMotionMenu, setShowMotionMenu] = useState(false);
  const announcementRef = useRef<HTMLDivElement>(null);
  const motionMenuRef = useRef<HTMLDivElement>(null);
  const refreshNotifsRef = useRef<(() => Promise<void>) | null>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const navLinkRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const [navPill, setNavPill] = useState<{ left: number; width: number } | null>(null);

  useDismiss(showAnnouncementDetail, () => setShowAnnouncementDetail(false), announcementRef);
  useDismiss(showMotionMenu, () => setShowMotionMenu(false), motionMenuRef);

  const motionMenuTransition = useMountTransition(showMotionMenu, 160);
  const announcementDetailTransition = useMountTransition(showAnnouncementDetail, 160);

  useEffect(() => {
    const syncDark = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncDark();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === "enway_theme") {
        try {
          const saved = e.key === "enway_theme" ? e.newValue : localStorage.getItem("enway_theme");
          if (saved === "dark" || saved === "light") {
            document.documentElement.classList.toggle("dark", saved === "dark");
          }
        } catch {}
        syncDark();
      }
    };
    window.addEventListener(THEME_MODE_EVENT_NAME, syncDark);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(THEME_MODE_EVENT_NAME, syncDark);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const toggleTheme = (e?: React.MouseEvent<HTMLElement>) => {
    const nextIsDark = !document.documentElement.classList.contains("dark");
    toggleThemeWithTransition(
      nextIsDark,
      (dark) => {
        setIsDark(dark);
        if (dark) {
          document.documentElement.classList.add("dark");
          try {
            localStorage.setItem("enway_theme", "dark");
          } catch {}
        } else {
          document.documentElement.classList.remove("dark");
          try {
            localStorage.setItem("enway_theme", "light");
          } catch {}
        }
        try {
          window.dispatchEvent(new CustomEvent(THEME_MODE_EVENT_NAME));
        } catch {}
      },
      e
    );
  };

  useEffect(() => {
    let isMounted = true;
    const NAV_ANNOUNCEMENT_CACHE_KEY = "enway_cached_nav_announcement";
    const NAV_NOTIFS_CACHE_PREFIX = "enway_cached_nav_site_notifications_";
    const NAV_PWD_ALERT_CACHE_PREFIX = "enway_cached_nav_pwd_alert_";
    const NAV_PROFILE_CACHE_PREFIX = "enway_cached_nav_profile_";
    const NAV_CACHE_TTL = 60 * 60 * 1000;
    const NOTIFS_CACHE_TTL = 15 * 60 * 1000;

    const syncLocalReadMarkersAndWarning = () => {
      try {
        const savedReadAnn = localStorage.getItem("enway_read_announcement_ts") || "";
        if (isMounted) setReadAnnouncementTs(savedReadAnn);
        const savedReadBefore = Number(localStorage.getItem("enway_read_notifications_before") || "0");
        if (isMounted) {
          setReadAllBeforeMs(Number.isFinite(savedReadBefore) && savedReadBefore > 0 ? savedReadBefore : 0);
        }
        const rawIds = localStorage.getItem("enway_read_notification_ids");
        if (rawIds) {
          const parsed = JSON.parse(rawIds);
          if (Array.isArray(parsed) && isMounted) {
            setReadNotificationIds(new Set(parsed.filter((v): v is string => typeof v === "string")));
          }
        } else if (isMounted) {
          setReadNotificationIds(new Set());
        }
        const syncWarn = sessionStorage.getItem("enway_login_sync_warning");
        if (isMounted) setLoginSyncWarning(syncWarn || null);
      } catch {}
    };

    syncLocalReadMarkersAndWarning();

    async function loadSiteNotifications(forceRefresh = false) {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const uid = session?.user?.id ?? null;
        if (!uid) {
          if (isMounted) setSiteNotifications([]);
          return;
        }
        const cacheKey = `${NAV_NOTIFS_CACHE_PREFIX}${uid}`;
        if (!forceRefresh && typeof window !== "undefined") {
          try {
            const raw = sessionStorage.getItem(cacheKey);
            if (raw) {
              const { data, timestamp } = JSON.parse(raw);
              if (Date.now() - timestamp < NOTIFS_CACHE_TTL && Array.isArray(data)) {
                if (isMounted) setSiteNotifications(data as SiteNotificationItem[]);
                return;
              }
            }
          } catch {}
        }
        const { data, error } = await supabase
          .from("site_notifications")
          .select("id, title, content, level, link_text, link_url, is_published, created_at, updated_at")
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(20);
        if (error) return;
        const rows = (data as SiteNotificationItem[] | null) || [];
        try {
          sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ data: rows, timestamp: Date.now() })
          );
        } catch {}
        if (isMounted) setSiteNotifications(rows);
      } catch {}
    }

    async function loadPendingPwdAlert(uid: string | null, forceRefresh = false) {
      if (!uid) {
        if (isMounted) setHasPendingUnauthReset(false);
        return;
      }
      const cacheKey = `${NAV_PWD_ALERT_CACHE_PREFIX}${uid}`;
      if (!forceRefresh && typeof window !== "undefined") {
        try {
          const raw = sessionStorage.getItem(cacheKey);
          if (raw) {
            const { hasAlert, timestamp } = JSON.parse(raw);
            if (Date.now() - timestamp < NOTIFS_CACHE_TTL) {
              if (isMounted) setHasPendingUnauthReset(Boolean(hasAlert));
              return;
            }
          }
        } catch {}
      }
      try {
        const nowIso = new Date().toISOString();
        const { data, error } = await supabase
          .from("password_reset_requests")
          .select("id, status, request_source, expires_at")
          .eq("user_id", uid)
          .eq("status", "pending")
          .eq("request_source", "unauthenticated")
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
          .limit(1);
        if (error) return;
        const hasAlert = Boolean(data && data.length > 0);
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ hasAlert, timestamp: Date.now() }));
        } catch {}
        if (isMounted) setHasPendingUnauthReset(hasAlert);
      } catch {}
    }

    async function loadAnnouncement(forceRefresh = false) {
      if (!forceRefresh && typeof window !== "undefined") {
        try {
          const raw = sessionStorage.getItem(NAV_ANNOUNCEMENT_CACHE_KEY);
          if (raw) {
            const { data, timestamp } = JSON.parse(raw);
            if (Date.now() - timestamp < NAV_CACHE_TTL) {
              if (!isMounted) return;
              if (data && data.announcement_enabled && data.announcement_text?.trim()) {
                setActiveAnnouncement(data);
              } else {
                setActiveAnnouncement(null);
              }
              return;
            }
          }
        } catch {}
      }

      try {
        const { data, error } = await supabase
          .from("system_settings")
          .select(
            "announcement_enabled, announcement_text, announcement_type, announcement_link_text, announcement_link_url, announcement_updated_at"
          )
          .eq("id", 1)
          .maybeSingle();

        if (error) return;

        if (typeof window !== "undefined") {
          try {
            sessionStorage.setItem(
              NAV_ANNOUNCEMENT_CACHE_KEY,
              JSON.stringify({ data, timestamp: Date.now() })
            );
          } catch {}
        }

        if (!isMounted) return;
        if (data && data.announcement_enabled && data.announcement_text?.trim()) {
          setActiveAnnouncement(data);
        } else {
          setActiveAnnouncement(null);
        }
      } catch {}
    }
    loadAnnouncement();
    loadSiteNotifications();

    let isFetchingUser = false;
    let pendingReload = false;
    let pendingForce = false;

    async function loadUser(forceRefresh = false) {
      if (!isMounted) return;
      if (isFetchingUser) {
        pendingReload = true;
        if (forceRefresh) pendingForce = true;
        return;
      }
      isFetchingUser = true;
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!isMounted) return;
        const currentUser = session?.user || null;
        setUser(currentUser);

        if (currentUser) {
          void loadPendingPwdAlert(currentUser.id, forceRefresh);
          const profileCacheKey = `${NAV_PROFILE_CACHE_PREFIX}${currentUser.id}`;
          if (!forceRefresh && typeof window !== "undefined") {
            try {
              const cached = sessionStorage.getItem(profileCacheKey);
              if (cached) {
                const { data, timestamp } = JSON.parse(cached);
                if (Date.now() - timestamp < NAV_CACHE_TTL) {
                  if (isMounted) setProfile(data);
                  return;
                }
              }
            } catch {}
          }

          const { data, error: profileError } = await supabase
            .from("profiles")
            .select("id, username, nickname, role")
            .eq("id", currentUser.id)
            .maybeSingle();

          if (!isMounted) return;
          if (profileError) {
            return;
          }
          if (data) {
            const profileRow = data as UserProfile;
            setProfile(profileRow);
            if (typeof window !== "undefined") {
              try {
                sessionStorage.setItem(
                  profileCacheKey,
                  JSON.stringify({ data: profileRow, timestamp: Date.now() })
                );
              } catch {}
            }
          } else if (currentUser.user_metadata) {
            const fallbackProfile: UserProfile = {
              id: currentUser.id,
              username: String(currentUser.user_metadata.username || currentUser.email?.split("@")[0] || "user"),
              nickname: currentUser.user_metadata.nickname || currentUser.user_metadata.username || null,
              role: "student",
            };
            setProfile(fallbackProfile);
          }
        } else {
          setProfile(null);
        }
      } catch (e) {
        if (isMounted) {
          console.error("Error loading user profile", e);
        }
      } finally {
        isFetchingUser = false;
        if (isMounted) {
          setLoading(false);
          if (pendingReload) {
            const nextForce = pendingForce;
            pendingReload = false;
            pendingForce = false;
            loadUser(nextForce);
          }
        }
      }
    }
    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (session?.user) {
        setUser(session.user);
        if (event === "SIGNED_IN" || event === "USER_UPDATED") {
          syncLocalReadMarkersAndWarning();
          loadUser(true);
          loadSiteNotifications(true);
        }
      } else {
        setUser(null);
        setProfile(null);
        setSiteNotifications([]);
        setHasPendingUnauthReset(false);
        setLoginSyncWarning(null);
        // On passive SIGNED_OUT (e.g. token expiry / password reset approval), preserve local study state & offline submission queue
        // so the same user re-logging in recovers seamlessly; explicit logout and cross-account login perform full wipe (P1-5).
        if (event === "SIGNED_OUT" && typeof window !== "undefined") {
          try {
            sessionStorage.removeItem("enway_login_sync_warning");
            sessionStorage.removeItem("enway_cached_nav_site_notifications");
            sessionStorage.removeItem("enway_cached_nav_announcement");
            sessionStorage.removeItem("enway_last_silent_backup");
            Object.keys(sessionStorage).forEach((k) => {
              if (
                k.startsWith("enway_cached_nav_profile_") ||
                k.startsWith("enway_cached_nav_site_notifications_") ||
                k.startsWith("enway_cached_nav_pwd_alert_")
              ) {
                sessionStorage.removeItem(k);
              }
            });
          } catch {}
        }
      }
    });

    const handleProfileUpdate = () => {
      loadUser(true);
    };
    const handleAnnouncementUpdate = () => {
      loadAnnouncement(true);
    };
    const handleNotificationsUpdate = () => {
      loadSiteNotifications(true);
    };
    const handleSyncWarningUpdate = () => {
      try {
        const syncWarn = sessionStorage.getItem("enway_login_sync_warning");
        if (isMounted) setLoginSyncWarning(syncWarn || null);
      } catch {}
    };
    const handlePwdRequestChanged = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        await loadPendingPwdAlert(session?.user?.id ?? null, true);
      } catch {}
    };
    const handleOpenLogout = () => {
      setShowLogoutModal(true);
    };
    const handleNotifStorageSync = (e: StorageEvent) => {
      if (
        e.key === null ||
        e.key === "enway_read_notification_ids" ||
        e.key === "enway_read_notifications_before" ||
        e.key === "enway_read_announcement_ts"
      ) {
        syncLocalReadMarkersAndWarning();
      }
    };

    refreshNotifsRef.current = async () => {
      setRefreshingNotifs(true);
      try {
        try {
          const syncWarn = sessionStorage.getItem("enway_login_sync_warning");
          if (isMounted) setLoginSyncWarning(syncWarn || null);
        } catch {}
        const {
          data: { session },
        } = await supabase.auth.getSession();
        await Promise.all([
          loadAnnouncement(true),
          loadSiteNotifications(true),
          loadPendingPwdAlert(session?.user?.id ?? null, true),
        ]);
      } finally {
        if (isMounted) setRefreshingNotifs(false);
      }
    };

    window.addEventListener("enway_profile_updated", handleProfileUpdate);
    window.addEventListener("enway_announcement_updated", handleAnnouncementUpdate);
    window.addEventListener("enway_notifications_updated", handleNotificationsUpdate);
    window.addEventListener("enway_sync_warning_updated", handleSyncWarningUpdate);
    window.addEventListener("enway_pwd_request_changed", handlePwdRequestChanged);
    window.addEventListener("enway_open_logout_modal", handleOpenLogout);
    window.addEventListener("storage", handleNotifStorageSync);

    return () => {
      isMounted = false;
      refreshNotifsRef.current = null;
      subscription.unsubscribe();
      window.removeEventListener("enway_profile_updated", handleProfileUpdate);
      window.removeEventListener("enway_announcement_updated", handleAnnouncementUpdate);
      window.removeEventListener("enway_notifications_updated", handleNotificationsUpdate);
      window.removeEventListener("enway_sync_warning_updated", handleSyncWarningUpdate);
      window.removeEventListener("enway_pwd_request_changed", handlePwdRequestChanged);
      window.removeEventListener("enway_open_logout_modal", handleOpenLogout);
      window.removeEventListener("storage", handleNotifStorageSync);
    };
  }, []);

  const cleanupLocalSessionData = () => {
    clearAllUserSessionArtifacts();
    try {
      localStorage.removeItem("enway_offline_submission_tasks");
    } catch {}
    import("@/lib/submissionQueue")
      .then((m) => m.clearPendingSubmissionTasks())
      .catch(() => {});
  };

  const purgeResidualAuthTokens = (): boolean => {
    let purgedAny = false;
    try {
      const keys = Object.keys(localStorage);
      for (const k of keys) {
        if (/^sb-.*-auth-token(?:-code-verifier)?$/.test(k)) {
          localStorage.removeItem(k);
          purgedAny = true;
        }
      }
    } catch {}
    return purgedAny;
  };

  const performForcedSignOutAndRedirect = async () => {
    try {
      sessionStorage.setItem("enway_explicit_logout", "1");
    } catch {}
    let signOutFailed = false;
    try {
      const { error } = await runWithHighPriority(() => supabase.auth.signOut());
      if (error) {
        signOutFailed = true;
        const { error: localErr } = await supabase.auth.signOut({ scope: "local" });
        if (!localErr) signOutFailed = false;
      }
    } catch {
      signOutFailed = true;
      try {
        const { error: localErr } = await supabase.auth.signOut({ scope: "local" });
        if (!localErr) signOutFailed = false;
      } catch {}
    }

    const purgedResidual = purgeResidualAuthTokens();
    setShowLogoutModal(false);
    if (signOutFailed || purgedResidual) {
      window.location.replace("/login/");
    } else {
      router.replace("/login/");
    }
  };

  const handleConfirmLogout = async (backupFirst: boolean) => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    try {
      if (backupFirst) {
        const { uploadBackupToCloud } = await import("@/lib/storage/cloud");
        // Exempt pre-logout backup from Quota Sentinel circuit breaker so unsynced study progress is never stranded (P2-5)
        const uploadRes = await runWithHighPriority(() =>
          uploadBackupToCloud({ onConflict: "merge" })
        );
        if (!uploadRes.success) {
          const confirmForce = window.confirm(
            `⚠️ 学习档案同步至云端未成功（原因: ${uploadRes.error || uploadRes.message || "网络波动/未完成"}）。\n\n如果此时退出，本终端未同步的学习记录将被清除并可能丢失。\n\n是否仍然强制退出？`
          );
          if (!confirmForce) {
            return;
          }
        }
      }
      // Always wipe local session artifacts immediately after optional backup so closing the tab during signOut never leaves user data on shared devices
      cleanupLocalSessionData();
      await performForcedSignOutAndRedirect();
    } catch (err: unknown) {
      console.error("Logout error", err);
      const errMessage = err instanceof Error ? err.message : "网络异常";
      const confirmForce = window.confirm(
        `⚠️ 登出过程遇到异常（${errMessage}）。是否强制清除本地数据并退出？`
      );
      if (!confirmForce) {
        return;
      }
      cleanupLocalSessionData();
      await performForcedSignOutAndRedirect();
    } finally {
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  };

  const isLoginPage =
    pathname === "/login" || pathname === "/login/" || pathname?.startsWith("/login");
  const isAnyAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const activeNavKey =
    pathname === "/"
      ? "/"
      : pathname?.startsWith("/mistakes")
        ? "/mistakes"
        : pathname?.startsWith("/vocabulary")
          ? "/vocabulary"
          : pathname?.startsWith("/admin")
            ? "/admin"
            : null;

  useLayoutEffect(() => {
    if (isLoginPage || !activeNavKey) {
      setNavPill(null);
      return;
    }
    const updatePill = () => {
      const activeEl = navLinkRefs.current.get(activeNavKey);
      if (!activeEl) {
        setNavPill(null);
        return;
      }
      setNavPill({ left: activeEl.offsetLeft, width: activeEl.offsetWidth });
    };
    updatePill();
    if (typeof ResizeObserver !== "undefined" && desktopNavRef.current) {
      const ro = new ResizeObserver(updatePill);
      ro.observe(desktopNavRef.current);
      return () => ro.disconnect();
    }
  }, [activeNavKey, isAnyAdmin, isLoginPage]);

  if (isLoginPage) return null;

  const displayName = profile?.nickname || profile?.username || "学员";
  const avatarInitial = displayName[0]?.toUpperCase() || "U";
  const hasPinnedAnnouncement = Boolean(
    activeAnnouncement?.announcement_enabled &&
      activeAnnouncement?.announcement_text?.trim()
  );
  const pinnedReadKey =
    activeAnnouncement?.announcement_updated_at ||
    (activeAnnouncement?.announcement_text?.trim()
      ? `text:${activeAnnouncement.announcement_text.trim().slice(0, 64)}`
      : "");
  const hasUnreadPinned = Boolean(
    hasPinnedAnnouncement && pinnedReadKey && readAnnouncementTs !== pinnedReadKey
  );
  const unreadInboxCount = siteNotifications.filter((item) => {
    if (readNotificationIds.has(item.id)) return false;
    const ts = Date.parse(item.created_at);
    if (Number.isFinite(ts) && readAllBeforeMs > 0 && ts <= readAllBeforeMs) return false;
    return true;
  }).length;
  const hasUnreadAlerts = Boolean(
    hasUnreadPinned || unreadInboxCount > 0 || hasPendingUnauthReset || loginSyncWarning
  );

  const markPinnedAsRead = () => {
    if (!pinnedReadKey) return;
    setReadAnnouncementTs(pinnedReadKey);
    try {
      localStorage.setItem("enway_read_announcement_ts", pinnedReadKey);
    } catch {}
  };

  const handleMarkItemRead = (id: string) => {
    setReadNotificationIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      const arr = Array.from(next).slice(-100);
      try {
        localStorage.setItem("enway_read_notification_ids", JSON.stringify(arr));
      } catch {}
      return next;
    });
  };

  const handleMarkAllRead = () => {
    let maxNotifMs = Date.now();
    for (const item of siteNotifications) {
      const ts = Date.parse(item.created_at);
      if (Number.isFinite(ts) && ts > maxNotifMs) {
        maxNotifMs = ts;
      }
    }
    setReadAllBeforeMs(maxNotifMs);
    markPinnedAsRead();
    setReadNotificationIds((prev) => {
      const next = new Set(prev);
      for (const item of siteNotifications) {
        next.add(item.id);
      }
      const arr = Array.from(next).slice(-100);
      try {
        localStorage.setItem("enway_read_notification_ids", JSON.stringify(arr));
      } catch {}
      return next;
    });
    try {
      localStorage.setItem("enway_read_notifications_before", String(maxNotifMs));
    } catch {}
  };

  const isSettingsPage = Boolean(pathname?.startsWith("/settings"));

  return (
    <>
      <AnnouncementBanner externalData={activeAnnouncement} />
      <header className="sticky top-0 z-nav w-full border-b border-border transition-colors duration-200">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-surface/80 backdrop-blur-md pointer-events-none"
        />
        <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-brand-wide opacity-55 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          {/* Brand Logo + Desktop Nav */}
          <div className="flex items-center gap-7">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-lg bg-brand text-primary-fg flex items-center justify-center font-bold shadow-brand group-hover:scale-105 group-hover:shadow-brand-lg transition-transform duration-200 ease-spring">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-extrabold tracking-tight text-brand-gradient leading-none">
                  ENWAY
                </span>
                <span className="text-[10px] text-fg-subtle font-semibold tracking-wider mt-0.5">
                  真题研习 · 全真模考
                </span>
              </div>
            </Link>

            <nav
              ref={desktopNavRef}
              className="relative hidden md:flex items-center gap-1 bg-surface-2/90 p-1 rounded-lg border border-border shadow-1 [contain:layout_style]"
            >
              {navPill && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 bottom-1 left-0 rounded-md bg-brand shadow-brand pointer-events-none transition-[transform,width] duration-300 ease-spring will-change-transform"
                  style={{
                    width: navPill.width,
                    transform: `translate3d(${navPill.left}px, 0, 0)`,
                  }}
                />
              )}
              <Link
                href="/"
                ref={(el) => {
                  if (el) navLinkRefs.current.set("/", el);
                  else navLinkRefs.current.delete("/");
                }}
                className={`relative z-10 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 ${
                  activeNavKey === "/"
                    ? "text-primary-fg"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>真题大厅</span>
                </span>
              </Link>

              <Link
                href="/mistakes"
                ref={(el) => {
                  if (el) navLinkRefs.current.set("/mistakes", el);
                  else navLinkRefs.current.delete("/mistakes");
                }}
                className={`relative z-10 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 ${
                  activeNavKey === "/mistakes"
                    ? "text-primary-fg"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <AlertCircle className={`w-3.5 h-3.5 ${activeNavKey === "/mistakes" ? "text-primary-fg" : "text-accent-coral"}`} />
                  <span>智能错题集</span>
                </span>
              </Link>

              <Link
                href="/vocabulary"
                ref={(el) => {
                  if (el) navLinkRefs.current.set("/vocabulary", el);
                  else navLinkRefs.current.delete("/vocabulary");
                }}
                className={`relative z-10 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 ${
                  activeNavKey === "/vocabulary"
                    ? "text-primary-fg"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Bookmark className={`w-3.5 h-3.5 ${activeNavKey === "/vocabulary" ? "text-primary-fg" : "text-accent-sky"}`} />
                  <span>核心词汇库</span>
                </span>
              </Link>

              {isAnyAdmin && (
                <Link
                  href="/admin"
                  ref={(el) => {
                    if (el) navLinkRefs.current.set("/admin", el);
                    else navLinkRefs.current.delete("/admin");
                  }}
                  className={`relative z-10 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 ${
                    activeNavKey === "/admin"
                      ? "text-primary-fg"
                      : "text-primary hover:text-primary-hover"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    <span>考务与题库</span>
                  </span>
                </Link>
              )}
            </nav>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Appearance (Theme Color) Quick Switcher (Desktop) */}
            <div ref={motionMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setShowMotionMenu((prev) => !prev)}
                aria-expanded={showMotionMenu}
                title="自定义主题配色"
                aria-label="自定义主题配色"
                className={`p-2 rounded-md border transition-[transform,background-color,border-color,color] duration-150 ease-spring active:scale-[0.94] shadow-1 ${
                  showMotionMenu
                    ? "bg-brand text-primary-fg border-transparent shadow-brand"
                    : "bg-surface border-border text-fg-muted hover:text-primary hover:border-primary/40 hover:bg-surface-2"
                }`}
              >
                <Palette className="w-4 h-4" />
              </button>
              {motionMenuTransition.mounted && (
                <div
                  role="dialog"
                  aria-label="主题配色选择"
                  data-exiting={motionMenuTransition.exiting ? "true" : undefined}
                  className={`absolute right-0 mt-2 w-56 bg-surface border border-border rounded-xl shadow-pop p-3.5 z-dropdown space-y-2.5 ${
                    motionMenuTransition.exiting
                      ? "animate-modal-out pointer-events-none"
                      : "animate-modal-in"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fg flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-primary" />
                      <span>主题配色</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMotionMenu(false)}
                      aria-label="关闭配色菜单"
                      className="p-0.5 text-fg-subtle hover:text-fg rounded-sm"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <ThemeColorPicker compact className="w-full justify-between pt-0.5" />
                </div>
              )}
            </div>

            {/* Theme Toggle with View Transition circular reveal */}
            <ThemeToggleButton isDark={isDark} onToggle={(e) => toggleTheme(e)} />

            {/* Persistent Notification Center Bell */}
            <div ref={announcementRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !showAnnouncementDetail;
                  if (nextOpen && announcementRef.current) {
                    const rect = announcementRef.current.getBoundingClientRect();
                    setNotifMobileTopPx(Math.max(56, Math.round(rect.bottom + 8)));
                  }
                  setShowAnnouncementDetail(nextOpen);
                  if (nextOpen) {
                    markPinnedAsRead();
                    try {
                      setLoginSyncWarning(
                        sessionStorage.getItem("enway_login_sync_warning") || null
                      );
                    } catch {}
                  }
                }}
                aria-expanded={showAnnouncementDetail}
                aria-label="打开通知中心"
                className={`relative p-2 rounded-md border transition-[transform,background-color,border-color,color] duration-150 ease-spring active:scale-[0.94] shadow-1 ${
                  showAnnouncementDetail
                    ? "bg-primary text-primary-fg border-primary"
                    : "bg-surface border-border text-fg-muted hover:text-fg hover:bg-surface-2"
                }`}
                title="通知中心"
              >
                <Bell className="w-4 h-4" />
                {hasUnreadAlerts && (
                  <span
                    aria-label="有未读通知"
                    className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
                      hasPendingUnauthReset ? "bg-danger" : "bg-warning"
                    }`}
                  />
                )}
              </button>

              {announcementDetailTransition.mounted && (
                <NotificationCenterPopover
                  exiting={announcementDetailTransition.exiting}
                  mobileTopPx={notifMobileTopPx}
                  activeAnnouncement={activeAnnouncement}
                  notifications={siteNotifications}
                  readNotificationIds={readNotificationIds}
                  readAllBeforeMs={readAllBeforeMs}
                  hasPendingUnauthReset={hasPendingUnauthReset}
                  loginSyncWarning={loginSyncWarning}
                  refreshing={refreshingNotifs}
                  unreadInboxCount={unreadInboxCount}
                  onRefresh={() => {
                    void refreshNotifsRef.current?.();
                  }}
                  onMarkAllRead={handleMarkAllRead}
                  onMarkItemRead={handleMarkItemRead}
                  onClose={() => setShowAnnouncementDetail(false)}
                />
              )}
            </div>

            {/* Desktop Settings Shortcut */}
            {user && (
              <Link
                href="/settings"
                aria-label="系统设置"
                title="偏好与系统设置"
                className={`hidden sm:inline-flex p-2 rounded-md border transition-[transform,background-color,border-color,color] duration-150 ease-spring active:scale-[0.94] shadow-1 ${
                  isSettingsPage
                    ? "bg-brand text-primary-fg border-transparent shadow-brand"
                    : "bg-surface border-border text-fg-muted hover:text-primary hover:border-primary/40 hover:bg-surface-2"
                }`}
              >
                <Settings className="w-4 h-4" />
              </Link>
            )}

            {loading ? (
              <div className="h-9 w-20 bg-surface-2 animate-pulse rounded-md" />
            ) : user ? (
              <>
                {/* Desktop User Pill + Logout */}
                <div className="hidden md:flex items-center gap-1.5">
                  <Link
                    href="/profile"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-border hover:border-border-strong shadow-1 transition-colors duration-150"
                  >
                    <div className="w-5 h-5 rounded-full bg-primary text-primary-fg flex items-center justify-center text-[10px] font-bold">
                      {avatarInitial}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-fg leading-tight truncate max-w-[140px]">
                        {displayName}
                      </span>
                      {profile?.role === "super_admin" && (
                        <span className="text-[10px] text-fg-muted font-mono">超管</span>
                      )}
                      {profile?.role === "admin" && (
                        <span className="text-[10px] text-fg-muted font-mono">管理</span>
                      )}
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setShowLogoutModal(true)}
                    onPointerEnter={() => {
                      void import("@/components/NavbarOverlays").catch(() => {});
                    }}
                    title="安全退出系统"
                    aria-label="安全退出系统"
                    className="p-2 text-fg-subtle hover:text-danger hover:bg-danger-soft rounded-full transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>

                {/* Mobile User Trigger (opens BottomSheet with /admin access for admins) */}
                <button
                  type="button"
                  onClick={() => setShowMobileUserMenu(true)}
                  onTouchStart={() => {
                    void import("@/components/NavbarOverlays").catch(() => {});
                  }}
                  aria-label="打开账户菜单"
                  className="md:hidden min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface border border-border shadow-1 active:scale-[0.97] transition-transform"
                >
                  <div className="w-5 h-5 rounded-full bg-primary text-primary-fg flex items-center justify-center text-[10px] font-bold">
                    {avatarInitial}
                  </div>
                  <span className="text-xs font-semibold text-fg max-w-[72px] truncate">
                    {displayName}
                  </span>
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="px-4 py-1.5 bg-primary hover:bg-primary-hover text-primary-fg text-xs font-semibold rounded-full shadow-1 active:scale-[0.98] transition-colors duration-150"
              >
                考生登录 / 注册
              </Link>
            )}
          </div>
        </div>
      </header>

      {(showMobileUserMenu || showLogoutModal || hasOpenedOverlays) && (
        <NavbarOverlays
          showMobileUserMenu={showMobileUserMenu}
          onCloseMobileUserMenu={() => setShowMobileUserMenu(false)}
          showLogoutModal={showLogoutModal}
          onCloseLogoutModal={() => setShowLogoutModal(false)}
          onRequestLogoutFromMobile={() => {
            setShowMobileUserMenu(false);
            setShowLogoutModal(true);
          }}
          isLoggingOut={isLoggingOut}
          onConfirmLogout={handleConfirmLogout}
          displayName={displayName}
          profile={profile}
          isAnyAdmin={isAnyAdmin}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
      )}
    </>
  );
}

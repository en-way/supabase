"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { User as AuthUser } from "@supabase/supabase-js";
import type { UserProfile, SystemAnnouncementRow } from "@/types/user";
import { clearAllUserSessionArtifacts } from "@/lib/storage/local";
import { runWithHighPriority } from "@/lib/quotaSentinel";
import { THEME_MODE_EVENT_NAME } from "@/lib/themeColor";
import { useDismiss } from "@/hooks/useDismiss";
import { Modal } from "@/components/ui/Modal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { MotionToggle } from "@/components/motion/MotionToggle";
import { ThemeColorPicker } from "@/components/motion/ThemeColorPicker";
import { ThemeToggleButton, toggleThemeWithTransition } from "@/components/motion/ThemeToggle";
import {
  BookOpen,
  User,
  LogOut,
  Shield,
  FileText,
  AlertCircle,
  Bookmark,
  CloudUpload,
  Trash2,
  X,
  Megaphone,
  ChevronRight,
  Sun,
  Moon,
  Sparkles,
  Palette,
} from "lucide-react";
import AnnouncementBanner from "@/components/AnnouncementBanner";
import { getSafeAnnouncementHref } from "@/lib/safeUrl";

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

  const [activeAnnouncement, setActiveAnnouncement] = useState<SystemAnnouncementRow | null>(null);
  const [showAnnouncementDetail, setShowAnnouncementDetail] = useState(false);
  const [showMotionMenu, setShowMotionMenu] = useState(false);
  const announcementRef = useRef<HTMLDivElement>(null);
  const motionMenuRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const navLinkRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const [navPill, setNavPill] = useState<{ left: number; width: number } | null>(null);

  useDismiss(showAnnouncementDetail, () => setShowAnnouncementDetail(false), announcementRef);
  useDismiss(showMotionMenu, () => setShowMotionMenu(false), motionMenuRef);

  useEffect(() => {
    const syncDark = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncDark();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === "enway_theme") {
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
      },
      e
    );
  };

  useEffect(() => {
    let isMounted = true;
    const NAV_ANNOUNCEMENT_CACHE_KEY = "enway_cached_nav_announcement";
    const NAV_PROFILE_CACHE_PREFIX = "enway_cached_nav_profile_";
    const NAV_CACHE_TTL = 60 * 60 * 1000;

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
        const { data } = await supabase
          .from("system_settings")
          .select(
            "announcement_enabled, announcement_text, announcement_type, announcement_link_text, announcement_link_url, announcement_updated_at"
          )
          .eq("id", 1)
          .maybeSingle();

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

          const { data } = await supabase
            .from("profiles")
            .select("id, username, nickname, role")
            .eq("id", currentUser.id)
            .maybeSingle();

          if (!isMounted) return;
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
            if (typeof window !== "undefined") {
              try {
                sessionStorage.setItem(
                  profileCacheKey,
                  JSON.stringify({ data: fallbackProfile, timestamp: Date.now() })
                );
              } catch {}
            }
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
          loadUser(true);
        }
      } else {
        setUser(null);
        setProfile(null);
        // On passive SIGNED_OUT (e.g. token expiry / password reset approval), preserve local study state & offline submission queue
        // so the same user re-logging in recovers seamlessly; explicit logout and cross-account login perform full wipe (P1-5).
        if (event === "SIGNED_OUT" && typeof window !== "undefined") {
          try {
            Object.keys(sessionStorage).forEach((k) => {
              if (k.startsWith("enway_cached_nav_profile_")) {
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

    window.addEventListener("enway_profile_updated", handleProfileUpdate);
    window.addEventListener("enway_announcement_updated", handleAnnouncementUpdate);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      window.removeEventListener("enway_profile_updated", handleProfileUpdate);
      window.removeEventListener("enway_announcement_updated", handleAnnouncementUpdate);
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
      try {
        await supabase.auth.signOut();
      } catch {
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch {}
      }
      setShowLogoutModal(false);
      router.push("/login");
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
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {}
      setShowLogoutModal(false);
      router.push("/login");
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

  const safeAnnouncementHref = getSafeAnnouncementHref(activeAnnouncement?.announcement_link_url);
  const displayName = profile?.nickname || profile?.username || "学员";
  const avatarInitial = displayName[0]?.toUpperCase() || "U";

  return (
    <>
      <AnnouncementBanner externalData={activeAnnouncement} />
      <header className="sticky top-0 z-nav w-full border-b border-border transition-colors duration-200">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-surface/92 sm:bg-surface/85 backdrop-blur-sm sm:backdrop-blur-lg pointer-events-none"
        />
        <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-brand-wide opacity-55 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          {/* Brand Logo + Desktop Nav */}
          <div className="flex items-center gap-7">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-lg bg-brand text-primary-fg flex items-center justify-center font-bold shadow-brand group-hover:scale-105 group-hover:shadow-brand-lg transition-[transform,box-shadow] duration-200 ease-spring">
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
              className="relative hidden md:flex items-center gap-1 bg-surface-2/90 p-1 rounded-lg border border-border shadow-1"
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
            {/* Appearance (Theme Color + Motion) Quick Switcher (Desktop) */}
            <div ref={motionMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setShowMotionMenu((prev) => !prev)}
                aria-expanded={showMotionMenu}
                title="自定义主题色与界面动效"
                aria-label="自定义主题色与界面动效"
                className={`p-2 rounded-md border transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-spring active:scale-[0.94] shadow-1 ${
                  showMotionMenu
                    ? "bg-brand text-primary-fg border-transparent shadow-brand"
                    : "bg-surface border-border text-fg-muted hover:text-primary hover:border-primary/40 hover:bg-surface-2"
                }`}
              >
                <Palette className="w-4 h-4" />
              </button>
              {showMotionMenu && (
                <div
                  role="dialog"
                  aria-label="外观主题与动效偏好"
                  className="absolute right-0 mt-2 w-64 bg-surface border border-border rounded-xl shadow-pop p-3.5 z-dropdown animate-modal-in space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fg flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-primary" />
                      <span>外观与动效</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMotionMenu(false)}
                      aria-label="关闭外观菜单"
                      className="p-0.5 text-fg-subtle hover:text-fg rounded-sm"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-fg-muted">
                      主题配色
                    </span>
                    <ThemeColorPicker compact className="w-full justify-between pt-0.5" />
                  </div>

                  <div className="pt-2.5 border-t border-border space-y-1.5">
                    <span className="block text-[11px] font-semibold text-fg-muted">
                      动效强度
                    </span>
                    <MotionToggle compact className="w-full grid grid-cols-3" />
                    <p className="text-[11px] text-fg-subtle leading-relaxed">
                      精简档关闭背景光球与模糊，关闭档消除过渡动画。
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle with View Transition circular reveal */}
            <ThemeToggleButton isDark={isDark} onToggle={(e) => toggleTheme(e)} />

            {/* Sitewide Announcement Megaphone */}
            {activeAnnouncement?.announcement_enabled &&
              activeAnnouncement?.announcement_text?.trim() && (
                <div ref={announcementRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowAnnouncementDetail((prev) => !prev)}
                    aria-expanded={showAnnouncementDetail}
                    aria-label="查看全站公告"
                    className={`relative p-2 rounded-md border transition-colors duration-150 ${
                      showAnnouncementDetail
                        ? "bg-primary text-primary-fg border-primary shadow-1"
                        : "bg-surface border-border text-fg-muted hover:text-fg hover:bg-surface-2 shadow-1"
                    }`}
                    title="全站公告通知"
                  >
                    <Megaphone className="w-4 h-4" />
                    <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-warning ring-2 ring-surface" />
                  </button>

                  {showAnnouncementDetail && (
                    <div
                      role="dialog"
                      aria-label="全站公告详情"
                      className="fixed inset-x-3 top-[calc(var(--nav-h)+0.5rem)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[22rem] sm:max-w-[calc(100vw-1.5rem)] bg-surface border border-border rounded-lg shadow-pop p-4 text-fg z-dropdown animate-in fade-in zoom-in-95 duration-150 text-left"
                    >
                      <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-sm bg-primary-soft text-primary-soft-fg flex items-center justify-center">
                            <Megaphone className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-fg">全站公告</h4>
                            <span className="text-[10px] text-fg-subtle">来自超级管理员</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAnnouncementDetail(false)}
                          aria-label="关闭公告详情"
                          className="p-1 rounded-sm text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-xs font-medium text-fg leading-relaxed whitespace-pre-wrap select-text bg-surface-2 p-3 rounded-md border border-border mb-3">
                        {activeAnnouncement.announcement_text}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            window.dispatchEvent(new CustomEvent("enway_reopen_announcement"));
                            setShowAnnouncementDetail(false);
                          }}
                          className="text-[11px] text-fg-muted hover:text-primary font-semibold hover:underline"
                        >
                          在顶部重新展示横幅
                        </button>

                        {activeAnnouncement.announcement_link_text && safeAnnouncementHref && (
                          /^https?:\/\//i.test(safeAnnouncementHref) ? (
                            <a
                              href={safeAnnouncementHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1 bg-primary hover:bg-primary-hover text-primary-fg rounded-md text-xs font-semibold flex items-center gap-1 shadow-1 transition-colors"
                            >
                              <span>{activeAnnouncement.announcement_link_text}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <Link
                              href={safeAnnouncementHref}
                              onClick={() => setShowAnnouncementDetail(false)}
                              className="px-3 py-1 bg-primary hover:bg-primary-hover text-primary-fg rounded-md text-xs font-semibold flex items-center gap-1 shadow-1 transition-colors"
                            >
                              <span>{activeAnnouncement.announcement_link_text}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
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
                  aria-label="打开账户菜单"
                  className="md:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface border border-border shadow-1 active:scale-[0.97] transition-transform"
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

      {/* Mobile User Menu BottomSheet */}
      <BottomSheet
        open={showMobileUserMenu}
        onClose={() => setShowMobileUserMenu(false)}
        title={displayName}
        subtitle={
          profile?.role === "super_admin"
            ? "超级管理员"
            : profile?.role === "admin"
            ? "考务管理员"
            : "研习学员"
        }
      >
        <div className="space-y-2">
          <Link
            href="/profile"
            onClick={() => setShowMobileUserMenu(false)}
            className="flex items-center justify-between p-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              <User className="w-4 h-4 text-primary" />
              <span>个人中心与云端归档</span>
            </span>
            <ChevronRight className="w-4 h-4 text-fg-subtle" />
          </Link>

          {isAnyAdmin && (
            <Link
              href="/admin"
              onClick={() => setShowMobileUserMenu(false)}
              className="flex items-center justify-between p-3 rounded-md bg-primary-soft border border-primary/20 text-primary-soft-fg transition-colors"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <Shield className="w-4 h-4" />
                <span>考务与题库管理台</span>
              </span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}

          <button
            type="button"
            onClick={(e) => {
              toggleTheme(e);
            }}
            className="w-full flex items-center justify-between p-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              {isDark ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4 text-primary" />}
              <span>{isDark ? "切换为活力暖白浅色模式" : "切换为深邃靛蓝暗色模式"}</span>
            </span>
          </button>

          <div className="p-3 rounded-md bg-surface-2 border border-border flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Palette className="w-4 h-4 text-primary" />
              <span>主题配色</span>
            </span>
            <ThemeColorPicker compact />
          </div>

          <div className="p-3 rounded-md bg-surface-2 border border-border flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Sparkles className="w-4 h-4 text-accent-violet" />
              <span>界面动效</span>
            </span>
            <MotionToggle compact />
          </div>

          <button
            type="button"
            onClick={() => {
              setShowMobileUserMenu(false);
              setShowLogoutModal(true);
            }}
            className="w-full flex items-center justify-between p-3 rounded-md bg-danger-soft text-danger border border-danger/20 transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <LogOut className="w-4 h-4" />
              <span>安全退出系统</span>
            </span>
          </button>
        </div>
      </BottomSheet>

      {/* Logout Confirmation Dialog */}
      <Modal
        open={showLogoutModal}
        onClose={() => {
          if (!isLoggingOut) setShowLogoutModal(false);
        }}
        disableClose={isLoggingOut}
        maxWidthClass="max-w-sm"
        title="安全退出系统"
        subtitle="学习档案云端同步与终端隔离"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-muted leading-relaxed">
            为保障考场环境与个人学习进度安全，退出时将清除本终端本地缓存。请选择退出方式：
          </p>

          <div className="space-y-2">
            <Button
              variant="primary"
              className="w-full"
              loading={isLoggingOut}
              onClick={() => handleConfirmLogout(true)}
            >
              {!isLoggingOut && <CloudUpload className="w-4 h-4" />}
              <span>同步档案至云端并退出</span>
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              disabled={isLoggingOut}
              onClick={() => handleConfirmLogout(false)}
            >
              <Trash2 className="w-3.5 h-3.5 text-fg-muted" />
              <span>仅清除本地缓存退出</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={isLoggingOut}
              onClick={() => setShowLogoutModal(false)}
            >
              取消返回
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getSafeAnnouncementHref } from "@/lib/safeUrl";
import { useMountTransition } from "@/components/motion/useMountTransition";
import type { AnnouncementType, SystemAnnouncementRow } from "@/types/user";
import {
  Info,
  AlertTriangle,
  AlertCircle,
  X,
  ExternalLink,
  ChevronRight,
} from "lucide-react";

export interface AnnouncementData {
  enabled: boolean;
  text: string;
  type: "info" | "warning" | "alert";
  linkText?: string;
  linkUrl?: string;
  updatedAt?: string;
}

const STORAGE_KEY = "enway_dismissed_announcement_ts";

function normalizeAnnouncementType(raw?: string | null): AnnouncementType {
  if (raw === "warning" || raw === "alert") return raw;
  return "info";
}

interface AnnouncementBannerProps {
  externalData?: SystemAnnouncementRow | null;
}

export default function AnnouncementBanner({ externalData }: AnnouncementBannerProps = {}) {
  const [announcement, setAnnouncement] = useState<AnnouncementData | null>(null);
  const [isDismissed, setIsDismissed] = useState(true);

  const applyAnnouncementData = (data: SystemAnnouncementRow | null) => {
    if (data && data.announcement_enabled && data.announcement_text?.trim()) {
      const item: AnnouncementData = {
        enabled: Boolean(data.announcement_enabled),
        text: data.announcement_text.trim(),
        type: normalizeAnnouncementType(data.announcement_type),
        linkText: data.announcement_link_text?.trim() || "",
        linkUrl: data.announcement_link_url?.trim() || "",
        updatedAt: data.announcement_updated_at || "",
      };

      setAnnouncement(item);

      let dismissedTs: string | null = null;
      try {
        dismissedTs = localStorage.getItem(STORAGE_KEY);
      } catch {}
      if (dismissedTs && dismissedTs === item.updatedAt) {
        setIsDismissed(true);
      } else {
        setIsDismissed(false);
      }
    } else {
      setAnnouncement(null);
      setIsDismissed(true);
    }
  };

  useEffect(() => {
    if (externalData !== undefined) {
      applyAnnouncementData(externalData);
    }
  }, [externalData]);

  useEffect(() => {
    async function loadAnnouncement() {
      if (externalData !== undefined) return;
      try {
        const { data, error } = await supabase
          .from("system_settings")
          .select(
            "announcement_enabled, announcement_text, announcement_type, announcement_link_text, announcement_link_url, announcement_updated_at"
          )
          .eq("id", 1)
          .maybeSingle();

        if (error || !data) return;
        applyAnnouncementData(data);
      } catch (err) {
        console.warn("[Announcement] Failed to fetch announcement:", err);
      }
    }

    if (externalData === undefined) {
      loadAnnouncement();
    }

    const handleReopen = () => setIsDismissed(false);
    const handleUpdated = async () => {
      if (externalData !== undefined) return;
      try {
        const { data } = await supabase
          .from("system_settings")
          .select(
            "announcement_enabled, announcement_text, announcement_type, announcement_link_text, announcement_link_url, announcement_updated_at"
          )
          .eq("id", 1)
          .maybeSingle();
        if (data) applyAnnouncementData(data);
      } catch {}
    };

    window.addEventListener("enway_reopen_announcement", handleReopen);
    if (externalData === undefined) {
      window.addEventListener("enway_announcement_updated", handleUpdated);
    }
    return () => {
      window.removeEventListener("enway_reopen_announcement", handleReopen);
      if (externalData === undefined) {
        window.removeEventListener("enway_announcement_updated", handleUpdated);
      }
    };
  }, [externalData]);

  const handleDismiss = () => {
    if (announcement?.updatedAt) {
      try {
        localStorage.setItem(STORAGE_KEY, announcement.updatedAt);
      } catch {}
    }
    setIsDismissed(true);
    window.dispatchEvent(new CustomEvent("enway_announcement_dismissed"));
  };

  const lastAnnouncementRef = useRef<AnnouncementData | null>(null);
  if (announcement) lastAnnouncementRef.current = announcement;
  const isVisible = Boolean(announcement && announcement.enabled && !isDismissed);
  const { mounted, exiting } = useMountTransition(isVisible, 190);
  const displayAnnouncement = announcement || lastAnnouncementRef.current;

  if (!mounted || !displayAnnouncement) {
    return null;
  }

  const themeStyles = {
    info: {
      wrapper: "bg-brand text-primary-fg border-b border-primary-fg/15",
      icon: <Info className="w-3.5 h-3.5 text-primary-fg shrink-0" />,
      text: "text-primary-fg",
      btn: "bg-surface text-primary-soft-fg hover:opacity-95 shadow-1",
      closeBtn: "text-primary-fg/80 hover:text-primary-fg hover:bg-surface/15",
    },
    warning: {
      wrapper: "bg-warm text-primary-fg border-b border-primary-fg/15",
      icon: <AlertTriangle className="w-3.5 h-3.5 text-primary-fg shrink-0" />,
      text: "text-primary-fg",
      btn: "bg-surface text-accent-coral-strong hover:opacity-95 shadow-1",
      closeBtn: "text-primary-fg/80 hover:text-primary-fg hover:bg-surface/15",
    },
    alert: {
      wrapper: "bg-danger text-primary-fg border-b border-primary-fg/15",
      icon: <AlertCircle className="w-3.5 h-3.5 text-primary-fg shrink-0" />,
      text: "text-primary-fg",
      btn: "bg-surface text-danger hover:opacity-95 shadow-1",
      closeBtn: "text-primary-fg/80 hover:text-primary-fg hover:bg-surface/15",
    },
  }[displayAnnouncement.type] || {
    wrapper: "bg-brand text-primary-fg border-b border-primary-fg/15",
    icon: <Info className="w-3.5 h-3.5 text-primary-fg shrink-0" />,
    text: "text-primary-fg",
    btn: "bg-surface text-primary hover:opacity-95 shadow-1",
    closeBtn: "text-primary-fg/80 hover:text-primary-fg hover:bg-surface/15",
  };

  const safeLinkHref = getSafeAnnouncementHref(displayAnnouncement.linkUrl);
  const isExternalLink = Boolean(safeLinkHref && /^https?:\/\//i.test(safeLinkHref));

  return (
    <div
      data-exiting={exiting ? "true" : undefined}
      className={`w-full text-xs relative z-nav ${themeStyles.wrapper} no-print ${
        exiting
          ? "animate-out fade-out slide-out-to-top-3 duration-180 pointer-events-none"
          : "animate-fade-down"
      }`}
      role="alert"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="flex items-center shrink-0">{themeStyles.icon}</div>

          <p className={`font-semibold text-xs leading-relaxed truncate select-text ${themeStyles.text}`}>
            {displayAnnouncement.text}
          </p>

          {displayAnnouncement.linkText && safeLinkHref && (
            <div className="shrink-0 ml-1">
              {isExternalLink ? (
                <a
                  href={safeLinkHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-opacity ${themeStyles.btn}`}
                >
                  <span>{displayAnnouncement.linkText}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <Link
                  href={safeLinkHref}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-opacity ${themeStyles.btn}`}
                >
                  <span>{displayAnnouncement.linkText}</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className={`p-1 rounded-sm transition-colors shrink-0 ${themeStyles.closeBtn}`}
          title="关闭通栏提示（可在导航栏小喇叭随时查看）"
          aria-label="关闭公告横幅"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

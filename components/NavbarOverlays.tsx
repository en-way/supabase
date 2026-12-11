"use client";

import type React from "react";
import Link from "next/link";
import type { UserProfile } from "@/types/user";
import { Modal } from "@/components/ui/Modal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { ThemeColorPicker } from "@/components/motion/ThemeColorPicker";
import {
  User,
  LogOut,
  Shield,
  CloudUpload,
  Trash2,
  ChevronRight,
  Sun,
  Moon,
  Palette,
  Settings,
} from "lucide-react";

export interface NavbarOverlaysProps {
  showMobileUserMenu: boolean;
  onCloseMobileUserMenu: () => void;
  showLogoutModal: boolean;
  onCloseLogoutModal: () => void;
  onRequestLogoutFromMobile: () => void;
  isLoggingOut: boolean;
  onConfirmLogout: (backupFirst: boolean) => void;
  displayName: string;
  profile: UserProfile | null;
  isAnyAdmin: boolean;
  isDark: boolean;
  onToggleTheme: (e?: React.MouseEvent<HTMLElement>) => void;
}

export function NavbarOverlays({
  showMobileUserMenu,
  onCloseMobileUserMenu,
  showLogoutModal,
  onCloseLogoutModal,
  onRequestLogoutFromMobile,
  isLoggingOut,
  onConfirmLogout,
  displayName,
  profile,
  isAnyAdmin,
  isDark,
  onToggleTheme,
}: NavbarOverlaysProps) {
  return (
    <>
      {/* Mobile User Menu BottomSheet */}
      <BottomSheet
        open={showMobileUserMenu}
        onClose={onCloseMobileUserMenu}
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
            onClick={onCloseMobileUserMenu}
            className="flex items-center justify-between p-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              <User className="w-4 h-4 text-primary" />
              <span>个人中心与云端归档</span>
            </span>
            <ChevronRight className="w-4 h-4 text-fg-subtle" />
          </Link>

          <Link
            href="/settings"
            onClick={onCloseMobileUserMenu}
            className="flex items-center justify-between p-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              <Settings className="w-4 h-4 text-primary" />
              <span>偏好与系统设置</span>
            </span>
            <ChevronRight className="w-4 h-4 text-fg-subtle" />
          </Link>

          {isAnyAdmin && (
            <Link
              href="/admin"
              onClick={onCloseMobileUserMenu}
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
              onToggleTheme(e);
            }}
            className="w-full flex items-center justify-between p-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              {isDark ? (
                <Sun className="w-4 h-4 text-warning" />
              ) : (
                <Moon className="w-4 h-4 text-primary" />
              )}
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

          <button
            type="button"
            onClick={onRequestLogoutFromMobile}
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
          if (!isLoggingOut) onCloseLogoutModal();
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
              onClick={() => onConfirmLogout(true)}
            >
              {!isLoggingOut && <CloudUpload className="w-4 h-4" />}
              <span>同步档案至云端并退出</span>
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              disabled={isLoggingOut}
              onClick={() => onConfirmLogout(false)}
            >
              <Trash2 className="w-3.5 h-3.5 text-fg-muted" />
              <span>仅清除本地缓存退出</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={isLoggingOut}
              onClick={onCloseLogoutModal}
            >
              取消返回
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

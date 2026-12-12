"use client";

import Link from "next/link";
import type { UserProfile } from "@/types/user";
import { Modal } from "@/components/ui/Modal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import {
  User,
  LogOut,
  Shield,
  CloudUpload,
  Trash2,
  ChevronRight,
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
            ? "管理员"
            : "学员"
        }
      >
        <div className="space-y-2">
          <Link
            href="/profile"
            onClick={onCloseMobileUserMenu}
            className="flex items-center justify-between p-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              <User className="w-4 h-4 text-primary" />
              <span>个人中心</span>
            </span>
            <ChevronRight className="w-4 h-4 text-fg-subtle" />
          </Link>

          <Link
            href="/settings"
            onClick={onCloseMobileUserMenu}
            className="flex items-center justify-between p-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold text-fg">
              <Settings className="w-4 h-4 text-primary" />
              <span>设置</span>
            </span>
            <ChevronRight className="w-4 h-4 text-fg-subtle" />
          </Link>

          {isAnyAdmin && (
            <Link
              href="/admin"
              onClick={onCloseMobileUserMenu}
              className="flex items-center justify-between p-3 rounded-lg bg-primary-soft border border-primary/20 text-primary-soft-fg transition-colors"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <Shield className="w-4 h-4" />
                <span>管理后台</span>
              </span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}

          <button
            type="button"
            onClick={onRequestLogoutFromMobile}
            className="w-full flex items-center justify-between p-3 rounded-lg bg-danger-soft text-danger border border-danger/20 transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <LogOut className="w-4 h-4" />
              <span>退出登录</span>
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
        title="退出登录"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-muted leading-relaxed">
            退出时将清除本机缓存，是否先将学习进度同步至云端？
          </p>

          <div className="space-y-2">
            <Button
              variant="primary"
              className="w-full"
              loading={isLoggingOut}
              onClick={() => onConfirmLogout(true)}
            >
              {!isLoggingOut && <CloudUpload className="w-4 h-4" />}
              <span>同步至云端并退出</span>
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              disabled={isLoggingOut}
              onClick={() => onConfirmLogout(false)}
            >
              <Trash2 className="w-3.5 h-3.5 text-fg-muted" />
              <span>直接退出并清除缓存</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={isLoggingOut}
              onClick={onCloseLogoutModal}
            >
              取消
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

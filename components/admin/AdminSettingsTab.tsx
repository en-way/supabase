import {
  Activity,
  Check,
  Loader2,
  RefreshCw,
  Save,
  Shield,
} from "lucide-react";
import type { SentinelStats } from "@/lib/quotaSentinel";
import { Switch } from "@/components/ui/Field";
import type { AdminSettingsState, SentinelStatusState } from "./types";

interface AdminSettingsTabProps {
  totalUsersCount: number;
  settings: AdminSettingsState;
  isSettingsClean: boolean;
  isSavingSettings: boolean;
  settingsLoaded?: boolean;
  settingsLoadError?: string | null;
  onRetryLoadSettings?: () => void;
  onChangeSettings: (next: AdminSettingsState) => void;
  onSaveSettings: () => void;
  sentinelStats: SentinelStats;
  sentinelStatus: SentinelStatusState;
  onResetSentinel: () => void;
}

export function AdminSettingsTab({
  totalUsersCount,
  settings,
  isSettingsClean,
  isSavingSettings,
  settingsLoaded = true,
  settingsLoadError = null,
  onRetryLoadSettings,
  onChangeSettings,
  onSaveSettings,
  sentinelStats,
  sentinelStatus,
  onResetSentinel,
}: AdminSettingsTabProps) {
  const safeLimit =
    Number.isFinite(settings.maxStudentsLimit) && settings.maxStudentsLimit > 0
      ? settings.maxStudentsLimit
      : 0;

  return (
    <div className="space-y-6">
      {/* Card 1: Exam Quota Watermark & Health Panel */}
      <div className="bg-surface rounded-2xl border border-border p-5 sm:p-7 space-y-5 shadow-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center font-bold shadow-1">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-fg">注册配额概览</h3>
              <p className="text-xs text-fg-muted mt-0.5">
                当前注册学员数量与通道状态
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center space-x-1.5 ${
                settings.registrationEnabled
                  ? "bg-success-soft text-success border-success/30"
                  : "bg-danger-soft text-danger border-danger/30"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  settings.registrationEnabled ? "bg-success animate-pulse" : "bg-danger"
                }`}
              />
              <span>{settings.registrationEnabled ? "注册通道：开放中" : "注册通道：已关闭"}</span>
            </span>

            <span
              className={`px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center space-x-1.5 ${
                sentinelStatus.state === "OPEN"
                  ? "bg-danger-soft text-danger border-danger/30"
                  : "bg-primary-soft text-primary border-primary/30"
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-primary" />
              <span>
                {sentinelStatus.state === "OPEN"
                  ? `限流冷却中 (${sentinelStatus.remainingCooldown}s)`
                  : "限流状态：正常"}
              </span>
            </span>
          </div>
        </div>

        {/* Quota Progress Bar */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-fg">学员配额占用</span>
              {safeLimit === 0 ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-success-soft text-success">
                  不限人数
                </span>
              ) : (
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    totalUsersCount / safeLimit >= 0.95
                      ? "bg-danger-soft text-danger"
                      : totalUsersCount / safeLimit >= 0.75
                        ? "bg-warning-soft text-warning"
                        : "bg-success-soft text-success"
                  }`}
                >
                  占用率 {Math.min(100, Math.round((totalUsersCount / safeLimit) * 100))}%
                </span>
              )}
            </div>

            <div className="font-mono text-xs tabular-nums">
              <span className="font-bold text-fg">{totalUsersCount}</span>
              <span className="text-fg-subtle">
                {" "}
                / {safeLimit === 0 ? "∞ 无限制" : `${safeLimit} 人`}
              </span>
            </div>
          </div>

          <div className="w-full h-3 bg-surface-2 rounded-full overflow-hidden p-0.5 border border-border">
            <div
              className={`h-full w-full rounded-full origin-left transition-transform duration-300 ease-spring ${
                safeLimit === 0
                  ? "bg-brand"
                  : totalUsersCount / safeLimit >= 0.95
                    ? "bg-danger"
                    : totalUsersCount / safeLimit >= 0.75
                      ? "bg-warning"
                      : "bg-brand"
              }`}
              style={{
                transform: `scaleX(${
                  safeLimit === 0
                    ? 1
                    : Math.min(1, Math.max(0.03, totalUsersCount / safeLimit))
                })`,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-fg-subtle pt-0.5">
            <span>0 人</span>
            <span>
              {safeLimit === 0
                ? `当前已注册 ${totalUsersCount} 人`
                : `剩余名额 ${Math.max(0, safeLimit - totalUsersCount)} 人`}
            </span>
            <span>{safeLimit === 0 ? "无限" : `${safeLimit} 人`}</span>
          </div>
        </div>
      </div>

      {/* Card 2: System Registration Quota */}
      <div className="bg-surface rounded-2xl border border-border p-5 sm:p-7 space-y-5 shadow-1">
        <div>
          <h3 className="text-base font-bold text-fg">注册设置</h3>
          <p className="text-xs text-fg-muted mt-0.5">
            配置注册人数上限与注册通道开关
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-fg mb-1">
              学员人数上限 (人)
            </label>
            <input
              type="number"
              min={0}
              value={settings.maxStudentsLimit}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  maxStudentsLimit: Math.max(0, parseInt(e.target.value, 10) || 0),
                })
              }
              className="w-full px-4 py-2.5 bg-surface-2 border border-border text-fg rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-[11px] text-fg-subtle mt-1">
              填 0 表示不设人数上限；达到上限后将暂停新用户注册。
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 p-4 bg-surface-2 rounded-xl border border-border">
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-fg">开放学员注册</h4>
              <p className="text-[11px] text-fg-muted mt-0.5">
                关闭后新用户将无法注册
              </p>
            </div>
            <Switch
              checked={settings.registrationEnabled}
              onChange={(checked) =>
                onChangeSettings({ ...settings, registrationEnabled: checked })
              }
              ariaLabel="开放学员注册"
            />
          </div>

          {settingsLoadError && (
            <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-xs text-danger flex items-center justify-between gap-2">
              <span>{settingsLoadError}</span>
              {onRetryLoadSettings && (
                <button
                  type="button"
                  onClick={onRetryLoadSettings}
                  className="px-2.5 py-1 rounded-lg bg-surface border border-danger/30 font-semibold hover:bg-surface-2 shrink-0"
                >
                  重试读取
                </button>
              )}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onSaveSettings}
              disabled={isSavingSettings || isSettingsClean || !settingsLoaded}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition-colors ${
                isSettingsClean || !settingsLoaded
                  ? "bg-surface-2 text-fg-subtle cursor-not-allowed border border-border"
                  : "bg-primary hover:opacity-95 text-primary-fg shadow-brand"
              }`}
              title={
                !settingsLoaded
                  ? "云端配额尚未读取成功，已禁止保存以防默认值覆盖线上设置"
                  : isSettingsClean
                    ? "当前人数上限与注册开关与云端完全一致，无需重复保存"
                    : "保存系统配置"
              }
            >
              {isSavingSettings ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isSettingsClean && settingsLoaded ? (
                <Check className="w-4 h-4 text-success" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {isSavingSettings
                  ? "正在保存..."
                  : !settingsLoaded
                    ? "等待云端配额加载..."
                    : isSettingsClean
                      ? "配额与云端一致 (无需保存)"
                      : "保存系统配置"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Card 3: Client Quota Sentinel & API Health */}
      <div className="bg-surface rounded-2xl border border-border p-5 sm:p-7 space-y-5 shadow-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <div className="w-8 h-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center font-bold">
                <Shield className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-fg">
                客户端请求限流监控
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  sentinelStatus.state === "OPEN"
                    ? "bg-danger-soft text-danger border border-danger/30 animate-pulse"
                    : "bg-success-soft text-success border border-success/30"
                }`}
              >
                {sentinelStatus.state === "OPEN"
                  ? `限流冷却中 (${sentinelStatus.remainingCooldown}s)`
                  : "运行正常"}
              </span>
            </div>
            <p className="text-xs text-fg-muted mt-1">
              自动对异常高频请求进行退避与冷却保护
            </p>
          </div>

          <button
            type="button"
            onClick={onResetSentinel}
            className="px-3.5 py-2 rounded-xl bg-surface-2 hover:bg-border/60 border border-border text-fg text-xs font-semibold flex items-center space-x-1.5 transition-colors self-start sm:self-center"
          >
            <RefreshCw className="w-3.5 h-3.5 text-fg-muted" />
            <span>重置状态</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="p-4 bg-surface-2 rounded-xl border border-border">
            <span className="text-[11px] font-medium text-fg-subtle block">今日请求数</span>
            <span className="text-2xl font-bold font-mono text-fg mt-1 block">
              {sentinelStats.totalRequests}
            </span>
            <span className="text-[10px] text-fg-subtle mt-0.5 block">
              当前频率 {sentinelStatus.recentRps}/s
            </span>
          </div>

          <div className="p-4 bg-surface-2 rounded-xl border border-border">
            <span className="text-[11px] font-medium text-fg-subtle block">排队退避次数</span>
            <span className="text-2xl font-bold font-mono text-warning mt-1 block">
              {sentinelStats.throttledRequests}
            </span>
            <span className="text-[10px] text-fg-subtle mt-0.5 block">
              10 秒内超过 12 次触发
            </span>
          </div>

          <div className="p-4 bg-surface-2 rounded-xl border border-border">
            <span className="text-[11px] font-medium text-fg-subtle block">熔断触发次数</span>
            <span className="text-2xl font-bold font-mono text-danger mt-1 block">
              {sentinelStats.trippedCount}
            </span>
            <span className="text-[10px] text-fg-subtle mt-0.5 block">
              10 秒内超过 25 次触发
            </span>
          </div>

          <div className="p-4 bg-surface-2 rounded-xl border border-border">
            <span className="text-[11px] font-medium text-fg-subtle block">已拦截请求</span>
            <span className="text-2xl font-bold font-mono text-primary mt-1 block">
              {sentinelStats.blockedRequests}
            </span>
            <span className="text-[10px] text-fg-subtle mt-0.5 block">
              本地直接拦截
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

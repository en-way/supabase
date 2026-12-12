"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class WidgetErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("WidgetErrorBoundary caught an error:", error, errorInfo);
  }

  private handleReset = () => {
    const msg = this.state.error?.message || "";
    if (msg.includes("Loading chunk") || msg.includes("Failed to fetch dynamically imported module")) {
      if (typeof window !== "undefined") {
        window.location.reload();
        return;
      }
    }
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 rounded-2xl bg-danger-soft border border-danger/30 text-danger flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-1 my-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-danger mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="font-bold text-fg">
                {this.props.fallbackTitle || "模块加载异常"}
              </div>
              <div className="text-[11px] text-fg-muted mt-0.5 break-all max-w-md">
                {process.env.NODE_ENV !== "production" && this.state.error?.message
                  ? this.state.error.message
                  : "请点击重试刷新该模块"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="px-3 py-1.5 rounded-lg bg-danger hover:opacity-95 text-primary-fg font-medium text-[11px] inline-flex items-center gap-1 shadow-1 transition-opacity shrink-0 self-end sm:self-center"
          >
            <RotateCcw className="w-3 h-3" />
            <span>重试</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default WidgetErrorBoundary;

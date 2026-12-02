"use client";

import { useEffect, useState } from "react";
import { Sparkles, Wind, CircleOff } from "lucide-react";
import {
  applyMotionLevel,
  getActiveMotionLevel,
  subscribeMotionLevel,
  type MotionLevel,
} from "@/lib/motionPref";

export function MotionToggle({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const [level, setLevel] = useState<MotionLevel>("full");

  useEffect(() => {
    setLevel(getActiveMotionLevel());
    return subscribeMotionLevel(setLevel);
  }, []);

  const options: Array<{ value: MotionLevel; label: string; icon: typeof Sparkles }> = [
    { value: "full", label: "完整", icon: Sparkles },
    { value: "lite", label: "精简", icon: Wind },
    { value: "off", label: "关闭", icon: CircleOff },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="界面动效强度"
      className={`inline-flex items-center rounded-md bg-surface-2 p-0.5 border border-border ${className}`}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = level === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => applyMotionLevel(opt.value, true)}
            className={`inline-flex items-center gap-1 rounded-sm font-semibold transition-[background-color,color,box-shadow] duration-200 ease-spring ${
              compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs"
            } ${
              active
                ? "bg-brand text-primary-fg shadow-1"
                : "text-fg-muted hover:text-fg hover:bg-surface/60"
            }`}
          >
            <Icon className="w-3 h-3 shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

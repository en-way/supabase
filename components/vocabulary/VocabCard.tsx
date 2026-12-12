"use client";

import { memo, useMemo, type CSSProperties } from "react";
import type { VocabItem } from "@/types/storage";
import { parseFormattedDefinition } from "@/lib/dictionary";
import { Card } from "@/components/ui/Card";
import { Volume2, Trash2 } from "lucide-react";

interface VocabCardProps {
  item: VocabItem;
  index: number;
  isExiting: boolean;
  hideTranslation: boolean;
  onPlayAudio: (word: string) => void;
  onToggleMastery: (word: string) => void;
  onDelete: (word: string) => void;
}

export const VocabCard = memo(function VocabCard({
  item,
  index,
  isExiting,
  hideTranslation,
  onPlayAudio,
  onToggleMastery,
  onDelete,
}: VocabCardProps) {
  const lines = useMemo(
    () => parseFormattedDefinition(item.translation || ""),
    [item.translation]
  );

  const formattedDate =
    item.addedAt && Number.isFinite(Date.parse(item.addedAt))
      ? new Date(item.addedAt).toLocaleDateString()
      : "--";

  return (
    <Card
      interactive
      accent={item.mastered ? "lime" : "sky"}
      style={{ "--i": Math.min(index, 12) } as CSSProperties}
      className={`p-5 flex flex-col justify-between print-card ${
        isExiting ? "row-exiting" : "stagger-item cv-auto-sm"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <h3 className="text-base font-bold text-fg capitalize font-reading break-words min-w-0">
              {item.word}
            </h3>
            <button
              type="button"
              onClick={() => onPlayAudio(item.word)}
              title="朗读单词"
              aria-label={`朗读 ${item.word}`}
              className="p-1 hover:bg-surface-2 text-fg-muted hover:text-primary rounded-lg transition-colors shrink-0 no-print"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 no-print">
            <button
              type="button"
              onClick={() => onToggleMastery(item.word)}
              title={item.mastered ? "点击标记为需复习" : "点击标记为已掌握"}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                item.mastered
                  ? "bg-success-soft text-success border-success/30"
                  : "bg-warning-soft text-warning border-warning/30"
              }`}
            >
              {item.mastered ? "已掌握" : "待复习"}
            </button>

            <button
              type="button"
              onClick={() => onDelete(item.word)}
              title="从生词本移除"
              aria-label={`移除 ${item.word}`}
              className="text-fg-subtle hover:text-danger p-1 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {item.phonetic && (
          <span className="text-xs font-mono text-primary block mt-0.5">
            /{item.phonetic.replace(/[/\[\]]/g, "")}/
          </span>
        )}

        <div className="relative mt-3 text-xs text-fg font-medium bg-surface-2/80 p-2.5 rounded-xl border border-border leading-relaxed overflow-hidden">
          <div
            className={`space-y-1 transition-opacity duration-200 ${
              hideTranslation ? "opacity-0 select-none print:opacity-100" : "opacity-100"
            }`}
          >
            {lines.length === 0 ? (
              <p>{item.translation}</p>
            ) : (
              lines.map((line, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  {line.pos && (
                    <span className="px-1 py-0.5 rounded text-[10px] font-bold font-mono bg-surface text-primary border border-border shrink-0">
                      {line.pos}
                    </span>
                  )}
                  <span className="flex-1 min-w-0">{line.meaning}</span>
                </div>
              ))
            )}
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-surface-2/95 text-[11px] font-semibold text-fg-subtle tracking-wide transition-opacity duration-200 print:hidden ${
              hideTranslation ? "opacity-100" : "opacity-0"
            }`}
          >
            释义已遮挡 · 点击上方按钮显示
          </div>
        </div>

        {item.context && (
          <div className="mt-2 text-[11px] text-fg-muted italic bg-warning-soft/50 p-2 rounded-lg border border-warning/20 font-reading">
            &ldquo;{item.context.trim()}...&rdquo;
          </div>
        )}
      </div>

      <div className="mt-4 pt-2.5 border-t border-border flex items-center justify-between text-[10px] text-fg-subtle no-print font-mono tabular-nums">
        <span>收录于：{formattedDate}</span>
        {item.reviewCount ? <span>已复习 {item.reviewCount} 次</span> : null}
      </div>
    </Card>
  );
});

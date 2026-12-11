"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ReaderLineHeight = 1.65 | 1.8 | 2.0;

export const DEFAULT_READER_FONT_SIZE = 16;
export const DEFAULT_READER_LINE_HEIGHT: ReaderLineHeight = 1.8;

const FONT_SIZE_KEY = "enway_exam_font_size";
const LINE_HEIGHT_KEY = "enway_reader_line_height";
const LEGACY_SCALE_KEY = "enway_font_scale";
const READER_PREFS_EVENT = "enway_reader_prefs_changed";

export function triggerHaptic(pattern: number | number[] = 10): void {
  if (typeof window !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
}

function readStoredReaderPrefs(): { fontSize: number; lineHeight: ReaderLineHeight } {
  let fontSize = DEFAULT_READER_FONT_SIZE;
  let lineHeight: ReaderLineHeight = DEFAULT_READER_LINE_HEIGHT;
  if (typeof window === "undefined") return { fontSize, lineHeight };

  try {
    const savedSize = localStorage.getItem(FONT_SIZE_KEY);
    if (savedSize) {
      const num = Number.parseInt(savedSize, 10);
      if (!Number.isNaN(num) && num >= 13 && num <= 22) {
        fontSize = num;
      }
    } else {
      const legacyScale = localStorage.getItem(LEGACY_SCALE_KEY);
      if (legacyScale === "medium") fontSize = 17;
      else if (legacyScale === "large") fontSize = 19;
    }

    const savedLh = localStorage.getItem(LINE_HEIGHT_KEY);
    if (savedLh === "1.65" || savedLh === "1.8" || savedLh === "2") {
      lineHeight = Number(savedLh) as ReaderLineHeight;
    }
  } catch {}

  return { fontSize, lineHeight };
}

function notifyReaderPrefsChanged() {
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new CustomEvent(READER_PREFS_EVENT));
    } catch {}
  }
}

export function useReaderPrefs() {
  const [fontSize, setFontSizeState] = useState<number>(DEFAULT_READER_FONT_SIZE);
  const [lineHeight, setLineHeightState] = useState<ReaderLineHeight>(DEFAULT_READER_LINE_HEIGHT);
  const fontSizeRef = useRef<number>(fontSize);
  fontSizeRef.current = fontSize;
  const lineHeightRef = useRef<ReaderLineHeight>(lineHeight);
  lineHeightRef.current = lineHeight;

  useEffect(() => {
    const syncFromStorage = () => {
      const next = readStoredReaderPrefs();
      fontSizeRef.current = next.fontSize;
      lineHeightRef.current = next.lineHeight;
      setFontSizeState(next.fontSize);
      setLineHeightState(next.lineHeight);
    };

    syncFromStorage();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === FONT_SIZE_KEY || e.key === LINE_HEIGHT_KEY) {
        syncFromStorage();
      }
    };

    window.addEventListener(READER_PREFS_EVENT, syncFromStorage);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(READER_PREFS_EVENT, syncFromStorage);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const updateFontSize = useCallback(
    (valOrUpdater: number | ((prev: number) => number)) => {
      const next =
        typeof valOrUpdater === "function"
          ? valOrUpdater(fontSizeRef.current)
          : valOrUpdater;
      const clamped = Math.max(13, Math.min(22, next));
      fontSizeRef.current = clamped;
      setFontSizeState(clamped);
      try {
        localStorage.setItem(FONT_SIZE_KEY, String(clamped));
      } catch {}
      notifyReaderPrefsChanged();
      triggerHaptic(8);
    },
    []
  );

  const setLineHeight = useCallback((next: ReaderLineHeight) => {
    lineHeightRef.current = next;
    setLineHeightState(next);
    try {
      localStorage.setItem(LINE_HEIGHT_KEY, String(next));
    } catch {}
    notifyReaderPrefsChanged();
    triggerHaptic(8);
  }, []);

  const cycleLineHeight = useCallback(() => {
    const prev = lineHeightRef.current;
    const next: ReaderLineHeight =
      prev === 1.65 ? 1.8 : prev === 1.8 ? 2.0 : 1.65;
    setLineHeight(next);
  }, [setLineHeight]);

  const resetReaderPrefs = useCallback(() => {
    fontSizeRef.current = DEFAULT_READER_FONT_SIZE;
    lineHeightRef.current = DEFAULT_READER_LINE_HEIGHT;
    setFontSizeState(DEFAULT_READER_FONT_SIZE);
    setLineHeightState(DEFAULT_READER_LINE_HEIGHT);
    try {
      localStorage.setItem(FONT_SIZE_KEY, String(DEFAULT_READER_FONT_SIZE));
      localStorage.setItem(LINE_HEIGHT_KEY, String(DEFAULT_READER_LINE_HEIGHT));
    } catch {}
    notifyReaderPrefsChanged();
    triggerHaptic(8);
  }, []);

  return {
    fontSize,
    lineHeight,
    updateFontSize,
    setLineHeight,
    cycleLineHeight,
    resetReaderPrefs,
  };
}

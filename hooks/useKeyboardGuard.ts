import { useEffect, useRef } from "react";

/**
 * Guards keyboard shortcuts against modifier combos, IME composition, and editable targets.
 */
export function isEditableKeyboardEvent(e: KeyboardEvent): boolean {
  const target = e.target as HTMLElement | null;
  return Boolean(
    e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.isComposing ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      target?.isContentEditable ||
      target?.closest?.(
        "input, textarea, select, [contenteditable='true'], [contenteditable=''], [contenteditable='plaintext-only'], [role='textbox']"
      )
  );
}

/**
 * Detects whether any active (non-exiting) floating dictionary popover is open in the DOM.
 */
export function hasActiveDictionaryPopover(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector('.dictionary-popover-container:not([data-exiting="true"])')
  );
}

/**
 * Detects whether any active (non-exiting) modal/popover dialog or floating dictionary popover is open in the DOM.
 */
export function hasActiveModalOrPopover(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector(
      '[role="dialog"]:not([data-exiting="true"]), .dictionary-popover-container:not([data-exiting="true"])'
    )
  );
}

export interface UseKeyboardGuardOptions {
  /** Allow handler to receive events even while a dialog/popover is mounted (handler must manage overlay state itself). */
  allowWhenModalOpen?: boolean;
}

/**
 * Attaches a global keydown listener guarded against inputs, textareas, IME composition,
 * editable elements, and (by default) active modal dialogs / dictionary popovers.
 */
export function useKeyboardGuard(
  handler: (e: KeyboardEvent) => void,
  enabled = true,
  options: UseKeyboardGuardOptions = {}
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const allowWhenModalOpen = Boolean(options.allowWhenModalOpen);

  useEffect(() => {
    if (!enabled) return;

    const listener = (e: KeyboardEvent) => {
      if (isEditableKeyboardEvent(e)) {
        return;
      }
      if (!allowWhenModalOpen && hasActiveModalOrPopover()) {
        return;
      }
      handlerRef.current(e);
    };

    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled, allowWhenModalOpen]);
}

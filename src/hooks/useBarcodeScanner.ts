import { useEffect, useRef } from "react";

// USB HID barcode scanners act as a keyboard: they "type" the whole code
// in one fast burst (well under ~30ms between characters) and finish with
// an Enter keystroke, with no real key-up/down timing a human typing the
// same digits could match (100ms+ per keystroke is normal even for a fast
// typist). This hook listens globally, buffers consecutive fast keydowns,
// and only fires onScan once a burst that looks like a real scan (fast
// enough, long enough) ends in Enter -- a screen doesn't need a focused
// "scan box" input for this to work, it just needs to be mounted.
type UseBarcodeScannerOptions = {
  onScan: (code: string) => void;
  // Keystrokes closer together than this (ms) count as scanner cadence,
  // not human typing. Widen this if a particular scanner model runs
  // slower than the ~10-20ms/char most USB HID scanners emit at.
  maxKeystrokeIntervalMs?: number;
  // Minimum characters before Enter counts as a scan -- guards against a
  // lone Enter keypress (submitting some other form on the page) being
  // misread as an empty/near-empty scan.
  minLength?: number;
  // Off switch for screens that only want scanning active in certain
  // states (e.g. a modal open, a specific tab selected).
  enabled?: boolean;
  // Skip keydowns that originate from a focused input/textarea/select/
  // contenteditable, so a page can still have normal text fields the
  // cashier/clerk types into by hand without this hook eating keystrokes
  // meant for that field or misfiring on manually-typed Enter submits.
  ignoreWhenTyping?: boolean;
};

const isTypingTarget = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

export function useBarcodeScanner({
  onScan,
  maxKeystrokeIntervalMs = 30,
  minLength = 3,
  enabled = true,
  ignoreWhenTyping = true,
}: UseBarcodeScannerOptions) {
  const bufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);
  // Ref mirror so the listener (attached once per [enabled, ...] change,
  // not per render) always calls the latest onScan/screen state without
  // needing onScan itself to be a stable useCallback everywhere it's used.
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    const reset = () => {
      bufferRef.current = "";
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (ignoreWhenTyping && isTypingTarget(e.target)) return;

      const now = performance.now();
      const gapMs = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      if (e.key === "Enter") {
        const code = bufferRef.current;
        bufferRef.current = "";
        // Enter itself must also arrive within scanner cadence of the
        // last buffered character -- otherwise this is a stray Enter long
        // after some unrelated fast burst (or none at all), not this
        // scan's terminator.
        if (code.length >= minLength && gapMs <= maxKeystrokeIntervalMs) {
          onScanRef.current(code);
        }
        return;
      }

      // Ignore modifier/navigation keys (Shift, Control, Tab, Backspace,
      // arrow keys, ...) -- only single printable characters extend the
      // buffer. e.key for a printable character is always length 1.
      if (e.key.length !== 1) return;

      // A gap this wide means a new burst (or the very first keystroke) --
      // idle human time, not scanner cadence. Start a fresh buffer instead
      // of appending, so an unrelated keypress from moments ago can never
      // glue onto today's scan.
      if (gapMs > maxKeystrokeIntervalMs && bufferRef.current.length > 0) {
        reset();
      }

      bufferRef.current += e.key;
    };

    // Tab/window switch mid-burst (alt-tab, a modal stealing focus) should
    // never let a half-scanned code survive to merge with whatever comes
    // next.
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [enabled, maxKeystrokeIntervalMs, minLength, ignoreWhenTyping]);
}

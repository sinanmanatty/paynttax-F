import type { FormEvent, MouseEvent } from "react";

// Tracks overlays whose inputs were edited, so an outside click asks before discarding.
const dirtyOverlays = new WeakSet<EventTarget>();

/**
 * Spread onto a modal/drawer overlay (the backdrop element that wraps the panel).
 * Closes when the press starts on the backdrop itself; if the user edited any
 * field inside, asks for confirmation first.
 */
export function backdropDismiss(onClose: () => void) {
  return {
    onInputCapture: (e: FormEvent<HTMLElement>) => {
      dirtyOverlays.add(e.currentTarget);
    },
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget) return;
      if (
        dirtyOverlays.has(e.currentTarget) &&
        !window.confirm("Discard unsaved changes?")
      ) {
        return;
      }
      dirtyOverlays.delete(e.currentTarget);
      onClose();
    },
  };
}

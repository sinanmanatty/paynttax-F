import { useCallback, useEffect, useRef } from "react";

// Synthesized audio (Web Audio API -- no asset files), shared by KDSPage
// (new-order chime, pre-existing) and WaiterOrderScreen (click feedback,
// 2026-09). Was local to KDSPage.tsx as `useKdsAudio`; pulled out so both
// screens share one AudioContext-unlock dance instead of duplicating it.
export function useUiClickSound() {
  const ctxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!ctxRef.current) ctxRef.current = new AC();
    if (ctxRef.current.state === "suspended") ctxRef.current.resume().catch(() => {});
    return ctxRef.current;
  }, []);

  // Browsers refuse to start/resume an AudioContext before any user
  // gesture on the page ("The AudioContext was not allowed to start").
  // Unlock explicitly on the first click/keydown instead of relying on
  // tone() happening to run after one.
  useEffect(() => {
    function unlock() {
      getCtx();
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    }
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, [getCtx]);

  const tone = useCallback(
    (freq: number, startOffset: number, duration: number, gain = 0.15) => {
      const ctx = getCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const startAt = ctx.currentTime + startOffset;
      g.gain.setValueAtTime(0, startAt);
      g.gain.linearRampToValueAtTime(gain, startAt + 0.01);
      g.gain.linearRampToValueAtTime(0, startAt + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.02);
    },
    [getCtx],
  );

  const playNewOrder = useCallback(() => {
    tone(660, 0, 0.12);
    tone(880, 0.14, 0.16);
  }, [tone]);

  // Short, quiet UI-click blip -- fired on every click across the page via
  // a single onClickCapture on the page's root element (see KDSPage.tsx /
  // WaiterOrderScreen.tsx), not wired into individual buttons, so it never
  // needs touching as buttons are added/removed.
  const playClick = useCallback(() => {
    tone(1200, 0, 0.03, 0.08);
  }, [tone]);

  return { playNewOrder, playClick };
}

// Generic POS button-tap sound -- Web Audio only, no asset files (per
// user's pick, 2026-09-03). A single short beep, generated on demand so
// there's nothing to load/fetch and no autoplay-policy issue (the
// AudioContext is created lazily, on the first real click, which is
// itself a user gesture browsers allow audio to start on).
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtor = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx) ctx = new AudioCtor();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// Short sine blip, quick attack/decay so it reads as a "tap" rather than
// a beep-with-a-click-pop. ~45ms, 880Hz -- clearly audible over a busy
// counter without being annoying on rapid taps (product grid, keypad).
export function playTapSound() {
  const audio = getCtx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  const now = audio.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.15, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.05);
}

import type { MouseEvent } from "react";

// Click-capture handler for a screen root: plays the tap sound for any
// enabled <button> click bubbling up through it. Attach as
// onClickCapture on the outermost wrapper so every button on the screen
// gets it without wiring onClick into each one individually.
export function handleButtonTapSound(e: MouseEvent) {
  const target = e.target as HTMLElement;
  const button = target.closest("button");
  if (!button || button.disabled) return;
  playTapSound();
}

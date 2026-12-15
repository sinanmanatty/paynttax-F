// How kitchen preparation is tracked for restaurant/cafe KOTs (pos_settings.kitchen_mode on the backend):
//   screen  - the kitchen display marks each line Ready; the cashier is warned before billing unfinished lines;
//   printer - the KOT is only printed (no kitchen screen); nothing to tap, billing never waits;
//   none    - counter only, no kitchen stations; billing never waits.
export type KitchenMode = "screen" | "printer" | "none";

export const KITCHEN_MODES: { value: KitchenMode; label: string }[] = [
  { value: "screen", label: "Kitchen screen (kitchen taps Ready)" },
  { value: "printer", label: "KOT printer only (no kitchen screen)" },
  { value: "none", label: "Counter only (no kitchen)" },
];

/** Stored value from GET /pos-settings; anything unknown or missing is "screen" (the safe default). */
export const toKitchenMode = (value: unknown): KitchenMode =>
  value === "printer" || value === "none" ? value : "screen";

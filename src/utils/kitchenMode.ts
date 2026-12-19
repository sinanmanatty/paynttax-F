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

/** Printer-only kitchens have no screen: the printed KOT slip is how the kitchen hears about an order, so it
 *  prints on its own when the order is sent. Screen kitchens see it on the kitchen screen; counter-only has no kitchen. */
export const shouldAutoPrintKot = (mode: KitchenMode): boolean => mode === "printer";

export const KDS_SCREEN_PERMISSION = "KDS_SCREEN";
export const WAITER_SCREEN_PERMISSION = "WAITER_SCREEN";

/** A company without the kitchen display licence (KDS_SCREEN, ticked by the super admin) cannot run "screen":
 *  it behaves as "printer", the same fallback the server applies. */
export const effectiveKitchenMode = (mode: KitchenMode, hasKdsScreen: boolean): KitchenMode =>
  mode === "screen" && !hasKdsScreen ? "printer" : mode;

/** The modes the company may choose: "screen" only with the kitchen display licence. */
export const kitchenModesFor = (hasKdsScreen: boolean) =>
  hasKdsScreen ? KITCHEN_MODES : KITCHEN_MODES.filter((m) => m.value !== "screen");

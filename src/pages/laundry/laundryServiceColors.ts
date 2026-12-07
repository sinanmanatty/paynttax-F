// New Order colours: one colour per service, so staff see which service a tap adds.
// A service holds a preset name or any "#rrggbb"; the tints and text shades are worked out from it.
// No red preset: red means error / no price.
import type { CSSProperties } from "react";

export type ServiceTone = { chip: string; chipOn: string; tile: string; icon: string; stripe: string; solid: string; style: CSSProperties };

// The server accepts these names or a hex value.
export const SERVICE_SWATCHES: Record<string, string> = {
  blue: "#2563eb", amber: "#f59e0b", violet: "#7c3aed", teal: "#0d9488", pink: "#db2777", green: "#16a34a",
  brown: "#92400e", navy: "#1e3a8a", lime: "#84cc16", plum: "#701a75", grey: "#64748b", black: "#111827",
};

const TONE_CLASSES = {
  chip: "border-[color:var(--tone-line)] bg-[var(--tone-tint)] text-[color:var(--tone-ink)]",
  chipOn: "border-[color:var(--tone-solid)] bg-[var(--tone-solid)] text-white",
  tile: "border-[color:var(--tone-line)] border-t-[color:var(--tone)] bg-[var(--tone-tint)]",
  icon: "text-[color:var(--tone-ink)]",
  stripe: "border-l-[color:var(--tone)]",
  solid: "!bg-[var(--tone-solid)] hover:brightness-110",
};

const NEUTRAL: ServiceTone = {
  chip: "border-slate-200 bg-white text-[#102c57]", chipOn: "border-[#102c57] bg-[#102c57] text-white",
  tile: "border-slate-200 border-t-slate-300 bg-white", icon: "text-slate-500", stripe: "border-l-slate-300", solid: "", style: {},
};

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (rgb: Rgb, other: number, amount: number): Rgb => rgb.map((v) => v + (other - v) * amount) as Rgb;
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// Darkens until text on `background` (or white text on it) is readable (4.5 : 1), so a pale pick still works.
const readableOn = (rgb: Rgb, background: Rgb): Rgb => {
  let shade = rgb;
  while ((luminance(background) + 0.05) / (luminance(shade) + 0.05) < 4.5) shade = mix(shade, 0, 0.08);
  return shade;
};

export const colorHex = (color: string | null | undefined): string | null => {
  if (!color) return null;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
  return SERVICE_SWATCHES[color] ?? null;
};

export function toneFor(hex: string): ServiceTone {
  const base = toRgb(hex);
  const tint = mix(base, 255, 0.9);
  return {
    ...TONE_CLASSES,
    style: {
      "--tone": hex,
      "--tone-tint": toHex(tint),
      "--tone-line": toHex(mix(base, 255, 0.65)),
      "--tone-ink": toHex(readableOn(base, tint)),
      "--tone-solid": toHex(readableOn(base, [255, 255, 255])),
    } as CSSProperties,
  };
}

// A colour chosen on the service wins. Otherwise it follows the service's place in the list (by id).
export function serviceTones(services: { id: number; color?: string | null }[]) {
  const ids = services.map((s) => s.id).sort((a, b) => a - b);
  const automatic = Object.values(SERVICE_SWATCHES);
  return (serviceId: number | null | undefined): ServiceTone => {
    const index = serviceId ? ids.indexOf(serviceId) : -1;
    if (index < 0) return NEUTRAL;
    return toneFor(colorHex(services.find((s) => s.id === serviceId)?.color) ?? automatic[index % automatic.length]);
  };
}

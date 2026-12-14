/** Line (rule) options of thermal receipts: ready presets and Thermal Studio layouts. */
export const LINE_WEIGHTS = ["default", "none", "thin", "medium", "thick"] as const;
export const LINE_STYLES = ["default", "solid", "dashed", "dotted", "double"] as const;
export type LineWeight = (typeof LINE_WEIGHTS)[number];
export type LineStyle = (typeof LINE_STYLES)[number];

const PX: Record<string, number> = { thin: 1, medium: 2, thick: 3 };

/** A double line needs three dot rows to show its gap. */
const widthOf = (weight: string, style: string) =>
  weight === "none" ? 0 : Math.max(PX[weight] ?? 2, style === "double" ? 3 : 0);

/** CSS border shorthand for one line of a designer layout. */
export function lineBorder(weight?: string, style?: string, fallbackStyle = "solid"): string {
  const picked = style && style !== "default" ? style : fallbackStyle;
  const w = weight && weight !== "default" ? weight : "medium";
  return w === "none" ? "0 none" : `${widthOf(w, picked)}px ${picked} #000`;
}

const TOP = ["border-t", "border-t-2", "border-t-4", "border-y", "border-y-2"];
const BOTTOM = ["border-b", "border-b-2", "border-y", "border-y-2"];

/** CSS that restyles a ready preset's lines inside `[data-thermal-lines]`; "" when nothing is changed.
 *  The two :not(#_) lift it above the print stylesheet, which also uses !important. */
export function presetLineCss(weight?: string, style?: string, itemLines = true): string {
  const scope = "[data-thermal-lines]:not(#_):not(#__)";
  const select = (classes: string[], inside = "") => classes.map((c) => `${scope} ${inside}[class~="${c}"]`).join(",");
  const rules: string[] = [];
  const picked = style && style !== "default" ? style : "";
  if (picked) rules.push(`${select([...TOP, ...BOTTOM])}{border-style:${picked}!important}`);
  if ((weight && weight !== "default") || picked === "double") {
    const px = widthOf(weight && weight !== "default" ? weight : "medium", picked);
    rules.push(`${select(TOP)}{border-top-width:${px}px!important}`);
    rules.push(`${select(BOTTOM)}{border-bottom-width:${px}px!important}`);
  }
  if (!itemLines) {
    rules.push(`${select([...TOP, ...BOTTOM], '[data-thermal-part="items"] ')}{border-width:0!important}`);
  }
  return rules.join("\n");
}

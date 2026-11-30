// Laundry token printer profiles (Print Settings > Thermal Print > Token Print).
// Mirrors paynttax-B services/laundry/laundryMasterService.py TOKEN_PRINTER_PROFILES /
// token_print_config(): the backend normalises the saved values the same way before printing.
//
// Each model lists only the paper widths it takes, with the printable width (mm) and the
// characters per line of the printer's standard font on that paper. XP-76C figures come
// from its Windows driver (76 mm roll, 63.5 mm page, 160x72 dpi impact head). RPT-260IV and
// the generic profiles have no confirmed datasheet, so only standard 58 / 80 mm thermal
// geometry is offered (physical verification pending).

export type TokenPrinterModel = "same" | "xp76c" | "rpt260iv" | "generic80" | "generic58";
export type TokenPaperWidth = "58mm" | "76mm" | "80mm";
export type TokenFontSize = "small" | "normal" | "large";

type PaperSpec = { printableMm: number; columns: number };

export const TOKEN_PRINTER_MODELS: { value: TokenPrinterModel; label: string }[] = [
  { value: "same", label: "Same as thermal receipt" },
  { value: "xp76c", label: "Xprinter XP-76C (76 mm impact)" },
  { value: "rpt260iv", label: "RPT-260IV (58 / 80 mm)" },
  { value: "generic80", label: "Generic 80 mm thermal" },
  { value: "generic58", label: "Generic 58 mm thermal" },
];

const THERMAL_PAPERS: Partial<Record<TokenPaperWidth, PaperSpec>> = {
  "80mm": { printableMm: 72, columns: 48 },
  "58mm": { printableMm: 48, columns: 32 },
};

export const TOKEN_PRINTER_PROFILES: Record<Exclude<TokenPrinterModel, "same">, Partial<Record<TokenPaperWidth, PaperSpec>>> = {
  xp76c: { "76mm": { printableMm: 63.5, columns: 40 } },
  rpt260iv: { "80mm": { printableMm: 72, columns: 48 }, "58mm": { printableMm: 48, columns: 32 } },
  generic80: { "80mm": { printableMm: 72, columns: 48 } },
  generic58: { "58mm": { printableMm: 48, columns: 32 } },
};

export const MIN_PRINTABLE_MM = 40;

export type TokenPrintConfig = {
  model: TokenPrinterModel;
  paper: TokenPaperWidth;
  printable_mm: number;
  columns: number;
  copies: 1 | 2;
  font_size: TokenFontSize;
  show_items: boolean;
  show_mobile: boolean;
  footer: string;
};

export const DEFAULT_TOKEN_FOOTER = "Please present this token when collecting your clothes.";

/** Papers the model accepts ("same" follows the thermal receipt width). */
export function papersFor(model: TokenPrinterModel): Partial<Record<TokenPaperWidth, PaperSpec>> {
  return model === "same" ? THERMAL_PAPERS : TOKEN_PRINTER_PROFILES[model] ?? THERMAL_PAPERS;
}

type SavedTokenSettings = {
  thermalReceiptWidth?: string;
  tokenPrinterModel?: string;
  tokenPaperWidth?: string;
  tokenPrintableWidthMm?: number | string | null;
  tokenCopies?: string | number;
  tokenFontSize?: string;
  tokenShowItems?: boolean;
  tokenShowMobile?: boolean;
  tokenFooterText?: string;
};

/** Normalised token print config: an unsupported model / paper / width falls back to the
 *  nearest supported value, so a print never uses a combination the printer cannot take. */
export function resolveTokenPrint(saved: SavedTokenSettings | null | undefined): TokenPrintConfig {
  const s = saved || {};
  const thermalWidth: TokenPaperWidth = String(s.thermalReceiptWidth || "80mm").startsWith("58") ? "58mm" : "80mm";
  const model = (TOKEN_PRINTER_MODELS.some((m) => m.value === s.tokenPrinterModel) ? s.tokenPrinterModel : "same") as TokenPrinterModel;
  const papers = papersFor(model);
  let paper = (model === "same" ? thermalWidth : s.tokenPaperWidth) as TokenPaperWidth;
  if (!papers[paper]) paper = Object.keys(papers)[0] as TokenPaperWidth;
  const spec = papers[paper]!;
  const raw = Number(s.tokenPrintableWidthMm);
  const printable = Math.round(Math.min(Math.max(Number.isFinite(raw) && raw > 0 ? raw : spec.printableMm, MIN_PRINTABLE_MM), spec.printableMm) * 10) / 10;
  return {
    model,
    paper,
    printable_mm: printable,
    columns: Math.max(24, Math.floor((spec.columns * printable) / spec.printableMm)),
    copies: String(s.tokenCopies ?? "1") === "2" ? 2 : 1,
    font_size: (["small", "normal", "large"].includes(String(s.tokenFontSize)) ? s.tokenFontSize : "normal") as TokenFontSize,
    show_items: s.tokenShowItems !== false,
    show_mobile: s.tokenShowMobile !== false,
    footer: String(s.tokenFooterText || DEFAULT_TOKEN_FOOTER).slice(0, 160),
  };
}

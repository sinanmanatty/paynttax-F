// Kitchen ticket (KOT) print settings: printer model, paper, font, copies, company name and footer.
// Same printer models and paper rules as the laundry slips (tokenPrintProfiles), saved with the other print
// settings (PrintSettingsContext, global_settings). Nothing saved means the ticket prints as it always did.
import {
  MIN_PRINTABLE_MM,
  TOKEN_PRINTER_MODELS,
  papersFor,
  type TokenFontSize,
  type TokenPaperWidth,
  type TokenPrinterModel,
} from "./tokenPrintProfiles";

export type KotPrintConfig = {
  model: TokenPrinterModel;
  paper: TokenPaperWidth;
  printable_mm: number;
  columns: number;
  copies: 1 | 2 | 3;
  font_size: TokenFontSize;
  /** Line printed at the bottom of every ticket; empty prints none. */
  footer: string;
  /** Header of the ticket; empty falls back to the app name. */
  company_name: string;
};

export type SavedKotSettings = {
  thermalReceiptWidth?: string;
  thermalHeaderText?: string;
  kotPrinterModel?: string;
  kotPaperWidth?: string;
  kotPrintableWidthMm?: number | string | null;
  kotCopies?: string | number;
  kotFontSize?: string;
  kotFooterText?: string;
};

export const DEFAULT_KOT_PRINT: KotPrintConfig = {
  model: "same",
  paper: "80mm",
  printable_mm: 72,
  columns: 48,
  copies: 1,
  font_size: "normal",
  footer: "",
  company_name: "",
};

/** Normalised KOT print config: an unsupported model / paper / width falls back to the nearest supported value. */
export function resolveKotPrint(saved: SavedKotSettings | null | undefined): KotPrintConfig {
  const s = saved || {};
  const thermalWidth: TokenPaperWidth = String(s.thermalReceiptWidth || "80mm").startsWith("58") ? "58mm" : "80mm";
  const model = (TOKEN_PRINTER_MODELS.some((m) => m.value === s.kotPrinterModel) ? s.kotPrinterModel : "same") as TokenPrinterModel;
  const papers = papersFor(model);
  let paper = (model === "same" ? thermalWidth : s.kotPaperWidth) as TokenPaperWidth;
  if (!papers[paper]) paper = Object.keys(papers)[0] as TokenPaperWidth;
  const spec = papers[paper]!;
  const raw = Number(s.kotPrintableWidthMm);
  const printable = Math.round(Math.min(Math.max(Number.isFinite(raw) && raw > 0 ? raw : spec.printableMm, MIN_PRINTABLE_MM), spec.printableMm) * 10) / 10;
  const copies = Number(s.kotCopies);
  return {
    model,
    paper,
    printable_mm: printable,
    columns: Math.max(24, Math.floor((spec.columns * printable) / spec.printableMm)),
    copies: copies === 2 || copies === 3 ? copies : 1,
    font_size: (["small", "normal", "large"].includes(String(s.kotFontSize)) ? s.kotFontSize : "normal") as TokenFontSize,
    footer: String(s.kotFooterText || "").trim().slice(0, 160),
    company_name: String(s.thermalHeaderText || "").trim(),
  };
}

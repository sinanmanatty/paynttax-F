// Kitchen ticket (KOT) print settings: printer model, paper, font, copies, company name and footer.
// Same printer models and paper rules as the laundry slips (tokenPrintProfiles), saved with the other print
// settings (PrintSettingsContext, global_settings). Nothing saved means the ticket prints as it always did.
import { resolveKotBlocks } from "./kotLayout";
import {
  MIN_PRINTABLE_MM,
  type LayoutBlock,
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
  /** Title line under the header. */
  title: string;
  show_order_type: boolean;
  show_customer: boolean;
  show_waiter: boolean;
  show_notes: boolean;
  show_printed_at: boolean;
  /** The ticket layout. Not set: the ticket prints the original fixed layout. */
  blocks?: LayoutBlock[];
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
  kotTitle?: string;
  kotShowOrderType?: boolean;
  kotShowCustomer?: boolean;
  kotShowWaiter?: boolean;
  kotShowNotes?: boolean;
  kotShowPrintedAt?: boolean;
  kotLayout?: string;
  kotTemplateId?: string | null;
  kotTemplates?: unknown;
};

export const DEFAULT_KOT_TITLE = "KITCHEN ORDER TICKET";

export const DEFAULT_KOT_PRINT: KotPrintConfig = {
  model: "same",
  paper: "80mm",
  printable_mm: 72,
  columns: 48,
  copies: 1,
  font_size: "normal",
  footer: "",
  company_name: "",
  title: DEFAULT_KOT_TITLE,
  show_order_type: true,
  show_customer: true,
  show_waiter: true,
  show_notes: true,
  show_printed_at: true,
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
    title: String(s.kotTitle || "").trim().slice(0, 40) || DEFAULT_KOT_TITLE,
    show_order_type: s.kotShowOrderType !== false,
    show_customer: s.kotShowCustomer !== false,
    show_waiter: s.kotShowWaiter !== false,
    show_notes: s.kotShowNotes !== false,
    show_printed_at: s.kotShowPrintedAt !== false,
    blocks: resolveKotBlocks(s),
  };
}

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
export type ReceiptLayout = "standard" | "compact" | "custom";
export type TokenLayout = "standard" | "mini" | "custom";
export type BlockSize = "normal" | "tall" | "double";
export type BlockAlign = "left" | "center" | "right";

/**
 * One block of a custom laundry slip layout (saved in global_settings as receiptBlocks / tokenBlocks).
 * Blocks print in list order. `fontSize`, `textAlign` and `weight` override a part's look ("" / 0 = automatic),
 * `labels` renames its headings, `hideQty` / `hideRate` drop item table columns, `lineStyle` is for line parts.
 */
export type LayoutBlock = {
  id: string;
  type: string;
  visible: boolean;
  bold?: boolean;
  align?: BlockAlign;
  size?: BlockSize;
  dividerTop?: boolean;
  dividerBottom?: boolean;
  text?: string;
  label?: string;
  fontSize?: number;
  textAlign?: BlockAlign | "";
  weight?: "" | "normal" | "bold";
  lineStyle?: "solid" | "dashed" | "double";
  hideQty?: boolean;
  hideRate?: boolean;
  labels?: Record<string, string>;
  /** Position, set by dragging on the paper: left offset (% of paper width), space above (px), share the line above. */
  x?: number;
  gap?: number;
  sameRow?: boolean;
};

export const MAX_OFFSET_PCT = 80;
export const MAX_GAP_PX = 120;
export const MAX_BLOCKS = 60;

export const MIN_FONT_PX = 8;
export const MAX_FONT_PX = 32;
/** Headings a part can rename. */
export const BLOCK_LABEL_KEYS = ["item", "qty", "rate", "amt", "total", "paid", "balance", "pieces", "due", "token"] as const;

/** `grouped` parts hold several fields: saved layouts still print them, the Studio splits them into fields. */
export type BlockKind = { type: string; label: string; styled?: boolean; repeatable?: boolean; grouped?: boolean };

export const RECEIPT_BLOCK_KINDS: BlockKind[] = [
  { type: "shop_name", label: "Shop name" },
  { type: "shop_address", label: "Shop address" },
  { type: "shop_phone", label: "Shop phone" },
  { type: "shop_gstin", label: "GSTIN / TRN" },
  { type: "title", label: "Title line", styled: true },
  { type: "token_head", label: "Token number (small)" },
  { type: "token_big", label: "Token number (big)" },
  { type: "token_date", label: "Token date" },
  { type: "order_no", label: "Order number" },
  { type: "due_line", label: "Due date" },
  { type: "order_row", label: "Order row" },
  { type: "name_row", label: "Name row" },
  { type: "mobile_row", label: "Mobile row" },
  { type: "received_row", label: "Received date row" },
  { type: "delivery_row", label: "Delivery date row" },
  { type: "customer_name", label: "Customer name" },
  { type: "customer_mobile", label: "Customer mobile" },
  { type: "tax_lines", label: "Subtotal and tax lines" },
  { type: "grand_total", label: "Grand total" },
  { type: "tax_short", label: "Tax line (short)" },
  { type: "total_short", label: "Pieces and total" },
  { type: "paid_line", label: "Paid amount" },
  { type: "balance_line", label: "Balance due" },
  { type: "pay_stamp", label: "Payment status box" },
  { type: "shop", label: "Shop name, address, phone, GSTIN" },
  { type: "shop_short", label: "Shop name and phone (short)" },
  { type: "title", label: "Title line", styled: true },
  { type: "token", label: "Token number (big) and date" },
  { type: "token_line", label: "Token, order no. and due date (compact)" },
  { type: "details", label: "Order, name, mobile, received, delivery" },
  { type: "customer_line", label: "Customer name and mobile (one line)" },
  { type: "items", label: "Item table (ITEM | QTY | RATE | AMT)" },
  { type: "pieces", label: "Total pieces" },
  { type: "totals", label: "Totals with GST split" },
  { type: "totals_short", label: "Totals, short (one tax line)" },
  { type: "payment", label: "Paid, balance due, payment status" },
  { type: "barcode", label: "Barcode (scan at pickup)" },
  { type: "terms", label: "Terms and conditions" },
  { type: "text", label: "Your own text", styled: true, repeatable: true },
  { type: "logo", label: "Logo" },
  { type: "qr", label: "QR code", repeatable: true },
  { type: "line", label: "Line", repeatable: true },
];

export const BAG_BLOCK_KINDS: BlockKind[] = [
  { type: "shop_name", label: "Shop name" },
  { type: "shop_address", label: "Shop address" },
  { type: "shop_phone", label: "Shop phone" },
  { type: "shop_gstin", label: "GSTIN / TRN" },
  { type: "title", label: "Title line", styled: true },
  { type: "token_head", label: "Token number (small)" },
  { type: "token_big", label: "Token number (big)" },
  { type: "token_date", label: "Token date" },
  { type: "order_no", label: "Order number" },
  { type: "due_line", label: "Due date" },
  { type: "order_row", label: "Order row" },
  { type: "name_row", label: "Name row" },
  { type: "mobile_row", label: "Mobile row" },
  { type: "received_row", label: "Received date row" },
  { type: "delivery_row", label: "Delivery date row" },
  { type: "customer_name", label: "Customer name" },
  { type: "customer_mobile", label: "Customer mobile" },
  { type: "shop_short", label: "Shop name and phone" },
  { type: "title", label: "Title line", styled: true },
  { type: "token", label: "Token number (big) and date" },
  { type: "due", label: "Due date (big)" },
  { type: "details", label: "Order, name, mobile, received, delivery" },
  { type: "customer_line", label: "Customer name and mobile (one line)" },
  { type: "items", label: "Clothes list (no prices)" },
  { type: "pieces", label: "Total pieces" },
  { type: "text", label: "Your own text", styled: true, repeatable: true },
  { type: "logo", label: "Logo" },
  { type: "qr", label: "QR code", repeatable: true },
  { type: "line", label: "Line", repeatable: true },
];

const block = (type: string, extra: Partial<LayoutBlock> = {}): LayoutBlock => ({ id: type, type, visible: true, ...extra });
const title = (text: string) => block("title", { text, bold: true, align: "center" });
const thanks = () => block("text", { id: "text-thanks", text: "Thank you, visit again", bold: true, align: "center" });

/** Block lists that print the same as the built-in presets: the starting point of a custom layout. */
export const RECEIPT_PRESET_BLOCKS: Record<"standard" | "compact", LayoutBlock[]> = {
  standard: [
    block("shop"), title("ORDER RECEIPT"), block("token", { dividerTop: true }), block("details", { dividerTop: true }),
    block("items"), block("pieces", { dividerTop: true }), block("totals"), block("payment"), block("barcode"),
    block("terms", { dividerTop: true }), thanks(),
  ],
  compact: [
    block("shop_short"), block("token_line", { dividerTop: true }), block("customer_line"), block("items"),
    block("totals_short", { dividerTop: true }), block("payment"), block("barcode"), thanks(),
  ],
};

export const BAG_PRESET_BLOCKS: Record<"standard" | "mini", LayoutBlock[]> = {
  standard: [
    block("shop_short"), title("** STORE / BAG COPY **"), block("token", { dividerTop: true }), block("details", { dividerTop: true }),
    block("items"), block("pieces", { dividerTop: true }),
  ],
  mini: [
    title("** STORE / BAG COPY **"), block("token"), block("due"), block("customer_line"), block("items"),
    block("pieces", { dividerTop: true }),
  ],
};

/** A shop's own named layout, made in the Laundry Print Studio (saved in global_settings.laundryTemplates). */
export type LaundryTemplate = { id: string; name: string; slip: "receipt" | "bag"; blocks: LayoutBlock[] };

export const MAX_LAUNDRY_TEMPLATES = 20;

/** Saved templates, cleaned the same way as the backend (laundryMasterService._clean_templates). */
export function cleanTemplates(value: unknown): LaundryTemplate[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_LAUNDRY_TEMPLATES).flatMap((raw): LaundryTemplate[] => {
    const t = (raw || {}) as Record<string, unknown>;
    if (!t.id || (t.slip !== "receipt" && t.slip !== "bag")) return [];
    const blocks = cleanBlocks(t.blocks);
    if (!blocks.length) return [];
    return [{ id: String(t.id).slice(0, 40), name: String(t.name || "Custom layout").slice(0, 60), slip: t.slip, blocks }];
  });
}

/** Parts that hold several fields; offered only so older saved layouts keep working. */
export const GROUPED_TYPES = new Set(["shop", "shop_short", "token", "token_line", "details", "customer_line", "totals", "totals_short", "payment"]);
for (const kind of [...RECEIPT_BLOCK_KINDS, ...BAG_BLOCK_KINDS]) kind.grouped = GROUPED_TYPES.has(kind.type);

const clampNumber = (value: unknown, max: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(Math.min(n, max) * 10) / 10 : 0;
};

const BLOCK_TYPES = new Set([...RECEIPT_BLOCK_KINDS, ...BAG_BLOCK_KINDS].map((k) => k.type));

const cleanFontSize = (value: unknown) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(n, MIN_FONT_PX), MAX_FONT_PX) : 0;
};

const cleanLabels = (value: unknown): Record<string, string> => {
  const source = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return Object.fromEntries(BLOCK_LABEL_KEYS.flatMap((key) => {
    const text = String(source[key] ?? "").slice(0, 24);
    return text ? [[key, text]] : [];
  }));
};

/** Saved blocks, cleaned the same way as the backend (laundryMasterService._clean_blocks). */
export function cleanBlocks(value: unknown, allowed: ReadonlySet<string> = BLOCK_TYPES): LayoutBlock[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_BLOCKS).flatMap((raw): LayoutBlock[] => {
    const b = (raw || {}) as Record<string, unknown>;
    if (typeof b.type !== "string" || !allowed.has(b.type)) return [];
    return [{
      id: String(b.id || b.type).slice(0, 40),
      type: b.type,
      visible: b.visible !== false,
      bold: !!b.bold,
      align: (["left", "center", "right"].includes(String(b.align)) ? b.align : "left") as BlockAlign,
      size: (["normal", "tall", "double"].includes(String(b.size)) ? b.size : "normal") as BlockSize,
      dividerTop: !!b.dividerTop,
      dividerBottom: !!b.dividerBottom,
      text: String(b.text ?? "").slice(0, 120),
      label: String(b.label ?? "").slice(0, 40),
      fontSize: cleanFontSize(b.fontSize),
      textAlign: (["left", "center", "right"].includes(String(b.textAlign)) ? b.textAlign : "") as BlockAlign | "",
      weight: (b.weight === "normal" || b.weight === "bold" ? b.weight : "") as "" | "normal" | "bold",
      lineStyle: (b.lineStyle === "dashed" || b.lineStyle === "double" ? b.lineStyle : "solid") as "solid" | "dashed" | "double",
      hideQty: !!b.hideQty,
      hideRate: !!b.hideRate,
      labels: cleanLabels(b.labels),
      x: clampNumber(b.x, MAX_OFFSET_PCT),
      gap: clampNumber(b.gap, MAX_GAP_PX),
      sameRow: !!b.sameRow,
    }];
  });
}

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
  /** Customer order receipt: full bill ("standard") or the paper-saving "compact" one. */
  receipt_layout: ReceiptLayout;
  /** Store / bag copy: "standard" or "mini" (token, due date, clothes; a tag for the bag). */
  token_layout: TokenLayout;
  show_barcode: boolean;
  show_terms: boolean;
  /** Blocks of the custom template in use (when the layout is "custom"), and its name. */
  receipt_blocks: LayoutBlock[];
  token_blocks: LayoutBlock[];
  receipt_template_name: string;
  token_template_name: string;
  /** Times as 13:24 instead of 1:24 PM. */
  time_24h: boolean;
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
  receiptLayout?: string;
  tokenLayout?: string;
  receiptShowBarcode?: boolean;
  receiptShowTerms?: boolean;
  laundryTemplates?: unknown;
  receiptTemplateId?: string | null;
  tokenTemplateId?: string | null;
  timeFormat?: string;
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
  const templates = cleanTemplates(s.laundryTemplates);
  const receiptTemplate = templates.find((t) => t.slip === "receipt" && t.id === s.receiptTemplateId);
  const tokenTemplate = templates.find((t) => t.slip === "bag" && t.id === s.tokenTemplateId);
  const receiptBlocks = receiptTemplate?.blocks ?? [];
  const tokenBlocks = tokenTemplate?.blocks ?? [];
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
    receipt_layout: s.receiptLayout === "compact" || (s.receiptLayout === "custom" && receiptBlocks.length) ? s.receiptLayout as ReceiptLayout : "standard",
    token_layout: s.tokenLayout === "mini" || (s.tokenLayout === "custom" && tokenBlocks.length) ? s.tokenLayout as TokenLayout : "standard",
    show_barcode: s.receiptShowBarcode !== false,
    show_terms: s.receiptShowTerms !== false,
    receipt_blocks: receiptBlocks,
    token_blocks: tokenBlocks,
    receipt_template_name: receiptTemplate?.name ?? "",
    token_template_name: tokenTemplate?.name ?? "",
    time_24h: s.timeFormat === "24h",
  };
}

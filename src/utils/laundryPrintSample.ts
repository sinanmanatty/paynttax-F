// Sample laundry order used by the print previews (Print Settings, Laundry templates, Laundry Print Studio).
// GST, an advance and terms are filled in so every part of a layout has something to show.
import type { LaundryTemplate, TokenPrintConfig } from "./tokenPrintProfiles";
import { BAG_PRESET_BLOCKS, RECEIPT_PRESET_BLOCKS, type BlockKind, type LayoutBlock } from "./tokenPrintProfiles";

export const SAMPLE_RECEIPT = {
  token: "007",
  token_date: "2026-11-30",
  tokens: [],
  order_no: "LO-0042",
  invoice_no: "INV-0042",
  customer_name: "Sample Customer",
  customer_mobile: "+91 98XXXXX210",
  received_at: "2026-11-30T10:15",
  promised_at: "2026-12-02T18:00",
  pieces_total: 5,
  sub_total: 450,
  discount_amount: 0,
  tax_amount: 22.5,
  tax_mode: "exclusive",
  grand_total: 472.5,
  paid: 100,
  balance: 372.5,
  paid_method: "CASH",
  terms:
    "1. Please check the items and piece count before you leave.\n2. Not responsible for colour bleed or shrinkage.\n3. Please collect within 30 days.",
  lines: [
    { description: "Shirt - Wash & Iron", pricing_basis: "per_unit", qty: 3, piece_count: 3, rate: 50, amount: 150 },
    { description: "Saree - Dry Clean", pricing_basis: "per_unit", qty: 1, piece_count: 1, rate: 200, amount: 200 },
    { description: "Blanket - Wash", pricing_basis: "per_unit", qty: 1, piece_count: 1, rate: 100, amount: 100 },
  ],
};

export const SAMPLE_PAYMENT = {
  kind: "receipt",
  receipt_no: "RCP-0101",
  ref_id: 101,
  method: "CASH",
  amount: 200,
  at_local: "2026-11-30T10:16",
  previously_paid: 100,
  balance_after: 172.5,
  cancelled: false,
};

/** Print payload for a preview: the sample order, the shop name, and the token config with any override. */
export function samplePayload(cfg: TokenPrintConfig, companyName: string, override: Partial<TokenPrintConfig> = {}) {
  return {
    receipt: SAMPLE_RECEIPT,
    print: {
      token: { ...cfg, ...override },
      company: { name: companyName || "Your Laundry", phone: "0484 2345678", address: "MG Road, Kochi", tax_number: "32ABCDE1234F1Z5", country: "India" },
    },
  };
}

export type SlipKind = "receipt" | "bag";

export const PRESETS: Record<SlipKind, { value: string; label: string; hint: string }[]> = {
  receipt: [
    { value: "standard", label: "Standard", hint: "Full bill, GST split, terms" },
    { value: "compact", label: "Compact", hint: "Same essentials, less paper" },
  ],
  bag: [
    { value: "standard", label: "Standard", hint: "Token, customer, dates, clothes" },
    { value: "mini", label: "Mini tag", hint: "Token, due date, clothes" },
  ],
};

/** Blocks of a built-in preset, copied so an edit never changes the preset itself. */
export function presetBlocks(slip: SlipKind, preset: string): LayoutBlock[] {
  const source = slip === "receipt"
    ? RECEIPT_PRESET_BLOCKS[preset as "standard" | "compact"] ?? RECEIPT_PRESET_BLOCKS.standard
    : BAG_PRESET_BLOCKS[preset as "standard" | "mini"] ?? BAG_PRESET_BLOCKS.standard;
  return source.map((b) => ({ ...b }));
}

/** Token config override that previews a template (or a preset) in place of the layout in use. */
export function previewOverride(slip: SlipKind, preset: string, template?: LaundryTemplate): Partial<TokenPrintConfig> {
  if (slip === "receipt") {
    return template ? { receipt_layout: "custom", receipt_blocks: template.blocks } : { receipt_layout: preset as TokenPrintConfig["receipt_layout"] };
  }
  return template ? { token_layout: "custom", token_blocks: template.blocks } : { token_layout: preset as TokenPrintConfig["token_layout"] };
}

/** Block id for a new repeatable block (own text). */
export const newBlockId = (type: string) => `${type}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Label of a block type, from its kind list. */
export const kindLabel = (kinds: BlockKind[], type: string) => kinds.find((k) => k.type === type)?.label || type;

/** Preview width at true paper scale (96 CSS px per inch). */
export const previewWidthPx = (cfg: TokenPrintConfig) => Math.round((cfg.printable_mm / 25.4) * 96);

export const newTemplateId = () => `lt-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Guardrails: what the customer or the staff would miss with this layout. */
export function layoutWarnings(slip: SlipKind, blocks: LayoutBlock[]): string[] {
  const shown = (...types: string[]) => blocks.some((b) => b.visible && types.includes(b.type));
  if (slip === "bag") return shown("token") ? [] : ["The token number is hidden: staff cannot match the bag to the order."];
  return [
    shown("totals", "totals_short") ? "" : "The total is hidden: the customer will not see the bill amount or the GST.",
    shown("payment") ? "" : "Payment is hidden: the customer will not see the advance or the balance due.",
    shown("items") ? "" : "The item table is hidden: there is no price breakdown.",
    shown("token", "token_line") ? "" : "The token number is hidden: the customer has nothing to collect with.",
  ].filter(Boolean);
}

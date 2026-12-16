// Sample laundry order used by the print previews (Print Settings, Laundry templates, Laundry Print Studio).
// GST, an advance and terms are filled in so every part of a layout has something to show.
import type { LaundryTemplate, TokenPrintConfig } from "./tokenPrintProfiles";
import { BAG_PRESET_BLOCKS, GROUPED_TYPES, RECEIPT_PRESET_BLOCKS, type BlockKind, type LayoutBlock } from "./tokenPrintProfiles";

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

type Field = [type: string, extra?: Partial<LayoutBlock>];
const FIELD_PARTS: Record<string, Field[]> = {
  shop: [["shop_name"], ["shop_address"], ["shop_phone"], ["shop_gstin"]],
  shop_short: [["shop_name"], ["shop_phone", { textAlign: "center" }], ["shop_gstin", { sameRow: true, textAlign: "center" }]],
  token: [["token_big"], ["token_date"]],
  token_line: [["token_head"], ["order_no"], ["due_line", { sameRow: true, textAlign: "right" }]],
  details: [["order_row"], ["name_row"], ["mobile_row"], ["received_row"], ["delivery_row"]],
  customer_line: [["customer_name"], ["customer_mobile", { sameRow: true }]],
  totals: [["tax_lines"], ["line"], ["grand_total"], ["line"]],
  totals_short: [["tax_short"], ["total_short"]],
  payment: [["paid_line"], ["balance_line"], ["pay_stamp"]],
};

/** Grouped parts become one block per field, so each can be moved on its own. Looks the same when printed. */
export function splitFields(slip: SlipKind, blocks: LayoutBlock[]): LayoutBlock[] {
  const used = new Set(blocks.filter((b) => !GROUPED_TYPES.has(b.type)).map((b) => b.id));
  const freshId = (type: string) => {
    let id = type;
    for (let n = 2; used.has(id); n += 1) id = `${type}-${n}`;
    used.add(id);
    return id;
  };
  return blocks.flatMap((block) => {
    const fields = FIELD_PARTS[block.type];
    if (!fields) return [block];
    const { id: _id, type, dividerTop, dividerBottom, gap, sameRow, ...shared } = block;
    const parts = fields
      .filter(([field]) => !(slip === "bag" && type === "shop_short" && field === "shop_gstin"))
      .map(([field, extra], i): LayoutBlock => ({ ...shared, id: freshId(field), type: field, ...extra, ...(i === 0 ? { gap, sameRow } : {}) }));
    const line = (): LayoutBlock => ({ id: freshId("line"), type: "line", visible: block.visible });
    return [...(dividerTop ? [line()] : []), ...parts, ...(dividerBottom ? [line()] : [])];
  });
}

/** Label of a block type, from its kind list. */
export const kindLabel = (kinds: BlockKind[], type: string) => kinds.find((k) => k.type === type)?.label || type;

/** Preview width at true paper scale (96 CSS px per inch). */
export const previewWidthPx = (cfg: Pick<TokenPrintConfig, "printable_mm">) => Math.round((cfg.printable_mm / 25.4) * 96);

export const newTemplateId = () => `lt-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Guardrails: what the customer or the staff would miss with this layout. */
export function layoutWarnings(slip: SlipKind, blocks: LayoutBlock[]): string[] {
  const shown = (...types: string[]) => blocks.some((b) => b.visible && types.includes(b.type));
  if (slip === "bag") return shown("token", "token_big", "token_head", "token_line") ? [] : ["The token number is hidden: staff cannot match the bag to the order."];
  return [
    shown("totals", "totals_short", "grand_total", "total_short") ? "" : "The total is hidden: the customer will not see the bill amount or the GST.",
    shown("payment", "paid_line", "balance_line") ? "" : "Payment is hidden: the customer will not see the advance or the balance due.",
    shown("items") ? "" : "The item table is hidden: there is no price breakdown.",
    shown("token", "token_line", "token_big", "token_head") ? "" : "The token number is hidden: the customer has nothing to collect with.",
  ].filter(Boolean);
}

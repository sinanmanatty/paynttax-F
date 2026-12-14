// Laundry customer token slip and payment receipt (Token Print settings).
import { describe, expect, it, vi } from "vitest";
import {
  blockPreviewHtml, buildOrderReceiptHtml, buildPaymentReceiptHtml, buildTokenSlipHtml, isPrintablePayment, printOrderReceipt, printPaymentReceipt, slipCss,
} from "./laundryPrint";
import { BAG_PRESET_BLOCKS, RECEIPT_PRESET_BLOCKS, resolveTokenPrint } from "./tokenPrintProfiles";
import { printHtmlDocument } from "./printHtml";
import { applyDrag, type DragInfo } from "./laundryDrag";
import { presetBlocks, splitFields } from "./laundryPrintSample";
import { GROUPED_TYPES, type LayoutBlock } from "./tokenPrintProfiles";
import { blockLayoutHtml, layoutRows } from "./laundryPrint";

vi.mock("./printHtml", () => ({ printHtmlDocument: vi.fn(async () => true) }));

const LONG_ITEM = "Silk Saree with heavy zari border - Dry Clean - Starch - Steam Press - Express";

const payload = (token: Record<string, unknown> = {}, receipt: Record<string, unknown> = {}) => ({
  receipt: {
    token: "007", tokens: [], order_no: "LO-00042", invoice_no: "SRV-0042", customer_name: "Sajjad",
    customer_mobile: "+91 98xxxxx210", received_at: "2026-11-30T10:15", promised_at: "2026-12-02T18:00",
    pieces_total: 5, grand_total: 998,
    lines: [
      { description: "Shirt - Wash & Iron", pricing_basis: "per_unit", qty: 3, piece_count: 3 },
      { description: "Wash & Fold", pricing_basis: "per_kg", qty: 3.5, piece_count: 2 },
    ],
    ...receipt,
  },
  print: { company: { name: "UPClean Laundry", currency: "Rs." }, thermal: {}, token: resolveTokenPrint(token) },
});

const payment = { kind: "receipt", receipt_no: "RCP-0101", ref_id: 101, method: "UPI", amount: 200,
  at_local: "2026-12-01T09:05", previously_paid: 300, balance_after: 498, cancelled: false };

// Visible text of a slip, one line per block element, cells separated by a space.
const textOf = (html: string) =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/\n\s*/g, "")
    .replace(/<\/(div|tr)>|<hr[^>]*>|<br\s*\/?>/g, "\n")
    .replace(/<\/(td|th|span)>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&");


describe("token print settings", () => {
  it("offers only the papers a model takes and clamps the printable width", () => {
    expect(resolveTokenPrint({ tokenPrinterModel: "xp76c", tokenPaperWidth: "80mm" })).toMatchObject({ paper: "76mm", printable_mm: 63.5, columns: 40 });
    expect(resolveTokenPrint({ tokenPrinterModel: "generic58", tokenPrintableWidthMm: 70 }).printable_mm).toBe(48);
    expect(resolveTokenPrint({ tokenPrinterModel: "generic80", tokenPrintableWidthMm: 60 }).columns).toBe(40);
    expect(resolveTokenPrint({ thermalReceiptWidth: "58mm" })).toMatchObject({ model: "same", paper: "58mm", columns: 32 });
  });
});

describe("store / bag copy", () => {
  it("is short: bag-copy title, token big, order, customer, 12-hour dates, pieces, items; no money, no barcode", () => {
    const html = buildTokenSlipHtml(payload());
    expect(html).toContain('class="tok">007<');
    for (const text of ["LO-00042", "Sajjad", "30-11-2026 10:15 AM", "02-12-2026 6:00 PM", "Shirt - Wash &amp; Iron", "3.5kg", "STORE / BAG COPY"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("present this token");
    expect(html).not.toMatch(/998|Balance|Paid|Tax|Total|Rs\.|<svg|PAY LATER/);
  });

  it("shows the token's own business date directly under the number (also on a reprint)", () => {
    const html = buildTokenSlipHtml(payload({}, { token_date: "2026-11-29", received_at: "2026-11-29T23:50" }), { reprint: true });
    expect(html).toMatch(/class="tok">007<\/div>\s*<div class="tdate" data-slip-part="token-date">29 Nov 2026<\/div>/);
    expect(html).not.toContain("Ph ");
  });

  it("prints the shop phone when known and keeps the token number moderate", () => {
    const p = payload();
    (p.print.company as Record<string, unknown>).phone = "0484 2345678";
    const html = buildTokenSlipHtml(p);
    expect(html).toContain("Ph 0484 2345678");
    const css = /\.slip \.tok \{[^}]*font-size: ([\d.]+)em/.exec(slipCss(resolveTokenPrint({})))!;
    expect(Number(css[1])).toBeLessThanOrEqual(2.2);
  });

  it("no-token order prints an order slip, category order shows its token range", () => {
    const none = buildTokenSlipHtml(payload({}, { token: null }));
    expect(none).toContain("ORDER SLIP"); expect(none).not.toContain("TOKEN");
    const cat = buildTokenSlipHtml(payload({}, { token: "001-003", tokens: [
      { token: "001", label: "Shirt", pieces: 3 }, { token: "002", label: "Saree", pieces: 1 }, { token: "003", label: "Shoes", pieces: 2 }] }));
    expect(cat).toContain("TOKENS"); expect(cat).toContain(">001-003<");
  });

  it("two copies, reprint mark, hidden optional fields", () => {
    const html = buildTokenSlipHtml(payload({ tokenCopies: "2", tokenShowMobile: false, tokenShowItems: false }), { reprint: true });
    expect(html.match(/data-laundry-print="token-slip"/g)).toHaveLength(2);
    expect(html).not.toContain("CUSTOMER COPY"); expect(html).toContain("REPRINT");
    expect(html).not.toContain("98xxxxx210"); expect(html).not.toContain("Wash &amp; Iron");
    const missing = buildTokenSlipHtml(payload({}, { customer_mobile: null, promised_at: null, lines: [] }));
    expect(missing).not.toContain("Mobile"); expect(missing).not.toContain("Delivery");
  });

  it("long item lists are cut off with a count", () => {
    const p = payload({}, { lines: Array.from({ length: 15 }, () => ({ description: LONG_ITEM, qty: 1, piece_count: 1 })) });
    expect(buildTokenSlipHtml(p)).toContain("+ 3 more");
  });
});

describe("payment receipt", () => {
  it("shows receipt no, token, order, amount, method, totals, balance and status", () => {
    const html = buildPaymentReceiptHtml(payload(), payment);
    for (const text of ["PAYMENT RECEIPT", "RCP-0101", "007", "LO-00042", "Rs. 200.00", "UPI", "998.00", "300.00", "498.00", "PARTIALLY PAID"]) {
      expect(html).toContain(text);
    }
    expect(buildPaymentReceiptHtml(payload(), { ...payment, balance_after: 0 })).toContain("PAID IN FULL");
    const bill = buildPaymentReceiptHtml(payload({}, { terms: "No claim after 30 days.", discount_amount: 20, tax_amount: 18, tax_mode: "inclusive",
      lines: [{ description: "Shirt - Wash & Iron", qty: 3, rate: 50, amount: 150, pricing_basis: "per_unit" }] }), payment);
    for (const text of ["Shirt - Wash &amp; Iron", "<table", ">50.00<", ">150.00<", "Discount", "Taxable value", "CGST", "SGST", "No claim after 30 days.", "<svg", "Delivery"]) expect(bill).toContain(text);
    expect(buildPaymentReceiptHtml(payload(), { ...payment, kind: "advance", receipt_no: null })).toContain("SRV-0042 (at order)");
  });

  it("never prints a zero or cancelled payment", async () => {
    expect(isPrintablePayment({ ...payment, amount: 0 })).toBe(false);
    expect(isPrintablePayment({ ...payment, cancelled: true })).toBe(false);
    expect(await printPaymentReceipt(payload(), { ...payment, amount: 0 })).toBe(false);
    expect(printHtmlDocument).not.toHaveBeenCalled();
    expect(await printPaymentReceipt(payload(), payment)).toBe(true);
    expect(printHtmlDocument).toHaveBeenCalledTimes(1);
  });
});

const GST_BILL = {
  sub_total: 150, discount_amount: 0, tax_amount: 7.5, tax_mode: "exclusive", grand_total: 157.5, paid: 20, balance: 137.5,
  terms: "No claim after 30 days.",
  lines: [{ description: "Shirt - Wash & Iron", qty: 3, rate: 50, amount: 150, pricing_basis: "per_unit", piece_count: 3 }],
};

describe("customer order receipt (drop-off)", () => {
  it("token, table, GST split, advance, balance, status, barcode, terms", () => {
    const html = buildOrderReceiptHtml(payload({}, GST_BILL));
    const text = textOf(html);
    for (const s of ["ORDER RECEIPT", "TOKEN", "007", "LO-00042", "ITEM", "QTY", "RATE", "AMT", "Subtotal", "Taxable value", "CGST 2.5%", "SGST 2.5%", "TOTAL", "Advance paid", "BALANCE DUE", "PARTIALLY PAID", "No claim after 30 days.", "Thank you"]) {
      expect(text).toContain(s);
    }
    expect(text).toMatch(/Shirt - Wash & Iron\s+3\s+50\.00\s+150\.00/);
    expect(text).toMatch(/CGST 2\.5%\s+3\.75/);
    expect(text).toMatch(/SGST 2\.5%\s+3\.75/);
    expect(text).toMatch(/BALANCE DUE\s+137\.50/);
    expect(html).toContain("<table");
    expect(html).toContain("<svg");
  });

  it("prints through the browser", async () => {
    vi.mocked(printHtmlDocument).mockClear();
    expect(await printOrderReceipt(payload({}, GST_BILL))).toBe(true);
    expect(printHtmlDocument).toHaveBeenCalledTimes(1);
  });

  it("Pay Later still gets a full bill: advance 0, balance = total, UNPAID", () => {
    const text = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, paid: 0, balance: 157.5 })));
    expect(text).toContain("UNPAID");
    expect(text).toMatch(/Advance paid\s+0\.00/);
    expect(text).toMatch(/BALANCE DUE\s+157\.50/);
  });

  it("paid in full says Paid, non-GST order has no tax rows, odd tax still adds up", () => {
    const full = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, tax_amount: 0, grand_total: 150, paid: 150, balance: 0 })));
    expect(full).toContain("PAID IN FULL");
    expect(full).toMatch(/Paid\s+150\.00/);
    expect(full).not.toMatch(/CGST|SGST|Taxable/);
    const odd = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, tax_amount: 7.01, grand_total: 157.01 })));
    expect(odd).toMatch(/CGST[^\n]*3\.51/);
    expect(odd).toMatch(/SGST[^\n]*3\.50/);
  });

});

describe("print fixes and layout presets", () => {
  const TERMS = "1. Please check the items, piece count and notes on this receipt before you leave.\n2. We are not responsible for colour bleeding or shrinkage of delicate fabrics.\n3. Please collect within 30 days, after that a storage charge applies.";
  const shop = (p: ReturnType<typeof payload>, company: Record<string, unknown>) => { Object.assign(p.print.company, company); return p; };

  it("terms print in full, one point per line, nothing cut mid-word", () => {
    const text = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, terms: TERMS })));
    expect(text).toContain("storage charge applies.");
    expect(text).toMatch(/\n2\. We are not/);
    expect(text).toMatch(/\n3\. Please collect/);
  });

  it("an indented terms line continues the point above it", () => {
    const terms = "1. Check items.\n2. Stains noted above were present\n   when received.\n3. Collect on time.";
    const text = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, terms })));
    expect(text).toContain("2. Stains noted above were present when received.");
    expect(text).toMatch(/\n3\. Collect on time\./);
  });

  it("tax number carries its label: GSTIN in India, TRN elsewhere, kept as typed when already labelled", () => {
    expect(textOf(buildOrderReceiptHtml(shop(payload({}, GST_BILL), { tax_number: "123", country: "India" })))).toContain("GSTIN: 123");
    expect(buildOrderReceiptHtml(shop(payload({}, GST_BILL), { tax_number: "100200300", country: "United Arab Emirates", currency: "AED" }))).toContain("TRN: 100200300");
    expect(buildOrderReceiptHtml(shop(payload({}, GST_BILL), { tax_number: "GSTIN 32ABC", country: "India" }))).toContain(">GSTIN 32ABC<");
  });

  it("outside India the tax is one line, no CGST / SGST split", () => {
    const text = textOf(buildOrderReceiptHtml(shop(payload({}, GST_BILL), { country: "United Arab Emirates", currency: "AED" })));
    expect(text).not.toMatch(/CGST|SGST/);
    expect(text).toMatch(/Tax 5%\s+7\.50/);
  });

  it("advance shows how it was paid; delivery time is 12-hour", () => {
    const text = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, paid_method: "CASH", promised_at: "2026-12-03T13:24" })));
    expect(text).toMatch(/Advance paid \(Cash\)\s+20\.00/);
    expect(text).toContain("03-12-2026 1:24 PM");
    expect(textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, paid_method: "upi" })))).toContain("Advance paid (UPI)");
  });

  it("compact receipt: short header, token + due, table, one tax line, total, paid / due, much shorter", () => {
    const cfg = { receiptLayout: "compact" };
    const html = buildOrderReceiptHtml(shop(payload(cfg, { ...GST_BILL, paid_method: "CASH", terms: TERMS }), { tax_number: "123", country: "India", phone: "1234567890" }));
    const text = textOf(html);
    for (const s of ["Ph 1234567890 | GSTIN: 123", "TOKEN 007", "Due: 02 Dec 6:00 PM", "ITEM", "GST 5%", "TOTAL", "157.50", "Advance paid (Cash)", "BALANCE DUE", "PARTIALLY PAID", "Thank you"]) {
      expect(text).toContain(s);
    }
    expect(text).not.toMatch(/CGST|Taxable|storage charge|ORDER RECEIPT/);
    const standard = textOf(buildOrderReceiptHtml(payload({}, { ...GST_BILL, terms: TERMS })));
    expect(text.split("\n").length).toBeLessThan(standard.split("\n").length - 8);
    expect(html).toContain('data-layout="compact"');
  });

  it("barcode and terms can be switched off", () => {
    const html = buildOrderReceiptHtml(payload({ receiptShowBarcode: false, receiptShowTerms: false }, { ...GST_BILL, terms: TERMS }));
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("storage charge");
  });

  it("mini bag tag: token, due date, clothes, pieces; no shop header, no money", () => {
    const p = shop(payload({ tokenLayout: "mini" }), { phone: "1234567890" });
    const text = textOf(buildTokenSlipHtml(p));
    for (const s of ["STORE / BAG COPY", "007", "Due: 02 Dec 6:00 PM", "Sajjad", "LO-00042", "Shirt - Wash & Iron", "Pcs"]) expect(text).toContain(s);
    expect(text).not.toMatch(/UPClean|Ph 1234567890|998|Received/);
    expect(buildTokenSlipHtml(p)).toContain('data-layout="mini"');
  });

});

describe("custom layouts (block editor)", () => {
  const tpl = (id: string, slip: string, blocks: unknown) => ({ id, name: `My ${slip}`, slip, blocks });
  const custom = (blocks: unknown, extra: Record<string, unknown> = {}) =>
    payload({ receiptLayout: "custom", receiptTemplateId: "r1", laundryTemplates: [tpl("r1", "receipt", blocks)], ...extra }, { ...GST_BILL, paid_method: "CASH" });

  it("custom from the standard preset prints the same essentials", () => {
    const text = textOf(buildOrderReceiptHtml(custom(RECEIPT_PRESET_BLOCKS.standard)));
    for (const s of ["ORDER RECEIPT", "007", "ITEM", "CGST 2.5%", "TOTAL", "Advance paid (Cash)", "BALANCE DUE", "No claim after 30 days.", "Thank you, visit again"]) {
      expect(text).toContain(s);
    }
  });

  it("blocks print in the shop's order; hidden blocks are skipped; own text lines print styled", () => {
    const blocks = [
      { id: "t1", type: "text", visible: true, text: "WhatsApp 98470 12345", align: "center", bold: true },
      { id: "token", type: "token", visible: true },
      { id: "items", type: "items", visible: true },
      { id: "totals", type: "totals", visible: false },
      { id: "payment", type: "payment", visible: true, dividerTop: true },
      { id: "t2", type: "text", visible: true, text: "Sunday closed", size: "double" },
    ];
    const html = buildOrderReceiptHtml(custom(blocks));
    const text = textOf(html);
    expect(text.indexOf("WhatsApp 98470 12345")).toBeLessThan(text.indexOf("007"));
    expect(text.indexOf("ITEM")).toBeLessThan(text.indexOf("BALANCE DUE"));
    expect(text).not.toContain("CGST");
    expect(text).toContain("Sunday closed");
  });

  it("an unknown block or an empty custom list falls back safely", () => {
    expect(textOf(buildOrderReceiptHtml(custom([{ type: "evil", visible: true }])))).toContain("ORDER RECEIPT");
    expect(resolveTokenPrint({ receiptLayout: "custom", receiptTemplateId: "gone", laundryTemplates: [] }).receipt_layout).toBe("standard");
    const both = resolveTokenPrint({ receiptLayout: "custom", receiptTemplateId: "b1", laundryTemplates: [tpl("b1", "bag", BAG_PRESET_BLOCKS.mini)] });
    expect(both.receipt_layout).toBe("standard");
  });

  it("custom bag copy shows no money", () => {
    const bag = payload({ tokenLayout: "custom", tokenTemplateId: "b1", laundryTemplates: [tpl("b1", "bag", BAG_PRESET_BLOCKS.mini)] });
    expect(resolveTokenPrint({ tokenLayout: "custom", tokenTemplateId: "b1", laundryTemplates: [tpl("b1", "bag", BAG_PRESET_BLOCKS.mini)] }).token_template_name).toBe("My bag");
    const text = textOf(buildTokenSlipHtml(bag));
    expect(text).toContain("STORE / BAG COPY");
    expect(text).toContain("Due: 02 Dec 6:00 PM");
    expect(text).not.toMatch(/998|Rs\./);
  });

  it("browser print of a custom layout uses the preset style, not printer monospace", () => {
    const html = buildOrderReceiptHtml(custom(RECEIPT_PRESET_BLOCKS.standard));
    expect(html).toContain('data-layout="custom"');
    expect(html).toContain("<svg");
    expect(html).toContain("BALANCE DUE");
    expect(html).toContain('<table class="bill">');
    expect(html).not.toMatch(/Courier|scale\(/);
  });

  it("studio canvas: one block previews alone, with its line above", () => {
    const html = blockPreviewHtml(custom(RECEIPT_PRESET_BLOCKS.standard), { id: "t", type: "text", visible: true, text: "WhatsApp 98470", bold: true, dividerTop: true }, "receipt");
    expect(html).toContain("WhatsApp 98470");
    expect(html).toMatch(/^<hr\/>/);
    expect(html).not.toContain("ORDER RECEIPT");
  });

  it("24-hour times when chosen", () => {
    const text = textOf(buildOrderReceiptHtml(payload({ timeFormat: "24h" }, { ...GST_BILL, promised_at: "2026-12-03T13:24" })));
    expect(text).toContain("03-12-2026 13:24");
    expect(text).not.toContain("PM");
  });
});

describe("part options (designer)", () => {
  const one = (b: Record<string, unknown>) => blockPreviewHtml(payload({}, GST_BILL), { id: "x", visible: true, type: "text", ...b }, "receipt");

  it("font size, alignment and weight wrap the part; automatic adds nothing", () => {
    expect(one({ type: "pieces" })).not.toContain('class="part');
    const html = one({ type: "shop_short", fontSize: 18, textAlign: "left", weight: "bold" });
    expect(html).toContain('class="part al-left w-bold" style="font-size:18px"');
  });

  it("item table drops columns and renames headings", () => {
    const html = one({ type: "items", hideQty: true, hideRate: true, labels: { item: "SERVICE", amt: "<b>" } });
    expect(html).toContain("<th>SERVICE</th><th>&lt;b&gt;</th>");
    expect(html).not.toMatch(/QTY|RATE|>50\.00</);
  });

  it("renamed total and balance headings", () => {
    expect(one({ type: "totals", labels: { total: "NET PAYABLE" } })).toContain("NET PAYABLE");
    expect(one({ type: "payment", labels: { balance: "TO PAY" } })).toContain("TO PAY");
  });

  it("line, QR and logo parts", () => {
    expect(one({ type: "line", lineStyle: "dashed" })).toBe('<hr class="dashed"/>');
    expect(one({ type: "qr" })).toContain("<svg");
    expect(one({ type: "logo" })).toBe("");
    const p = payload({}, GST_BILL);
    Object.assign(p.print.thermal, { thermalLogo: "data:image/png;base64,iVBORw0KGgo=" });
    expect(blockPreviewHtml(p, { id: "l", type: "logo", visible: true }, "receipt")).toContain("<img");
    Object.assign(p.print.thermal, { thermalLogo: 'https://x.test/a.png" onerror="1' });
    expect(blockPreviewHtml(p, { id: "l", type: "logo", visible: true }, "receipt")).toBe("");
  });

  it("saved parts keep their options and clamp the size", () => {
    const cfg = resolveTokenPrint({ receiptLayout: "custom", receiptTemplateId: "r1", laundryTemplates: [{ id: "r1", name: "a", slip: "receipt",
      blocks: [{ type: "items", fontSize: 99, hideRate: true, textAlign: "up", labels: { item: "X", bad: "y" } }, { type: "qr" }] }] });
    expect(cfg.receipt_blocks[0]).toMatchObject({ fontSize: 32, hideRate: true, textAlign: "", labels: { item: "X" } });
    expect(cfg.receipt_blocks[1].type).toBe("qr");
  });
});

describe("dragging fields", () => {
  const b = (type: string, extra: Partial<LayoutBlock> = {}): LayoutBlock => ({ id: type, type, visible: true, ...extra });
  const body = (blocks: LayoutBlock[]) => blockLayoutHtml(payload({}, GST_BILL), blocks);

  it("a split preset shows the same text as the grouped one", () => {
    const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/[()|]/g, " ").replace(/\s+/g, " ").trim();
    for (const [slip, preset] of [["receipt", "standard"], ["receipt", "compact"], ["bag", "standard"], ["bag", "mini"]] as const) {
      const grouped = presetBlocks(slip, preset);
      const split = splitFields(slip, grouped);
      expect(split.some((part) => GROUPED_TYPES.has(part.type))).toBe(false);
      expect(new Set(split.map((part) => part.id)).size).toBe(split.length);
      if (slip === "receipt") expect(text(body(split))).toBe(text(body(grouped)));
    }
  });

  it("offsets and shared lines never use absolute positions", () => {
    const html = body([b("customer_name"), b("customer_mobile", { sameRow: true }), b("text", { text: "Hi", x: 20, gap: 8 })]);
    expect(html).toContain('<div class="row">');
    expect(html).toContain("margin-top:8px;margin-left:20%;width:max-content;max-width:80%");
    expect(html).not.toContain("position");
  });

  it("a follower of an empty part starts its own line", () => {
    const rows = layoutRows([b("shop_name"), b("order_no"), b("due_line", { sameRow: true })], (p) => (p.type === "order_no" ? "" : "x"));
    expect(rows.map((row) => row.map((c) => c.block.type))).toEqual([["shop_name"], ["due_line"]]);
  });

  const rows = [
    { indexes: [0], top: 0, bottom: 20, left: 100, right: 170 },
    { indexes: [1], top: 20, bottom: 40, left: 100, right: 170 },
    { indexes: [2], top: 40, bottom: 60, left: 0, right: 270 },
  ];
  const drag = (over: Partial<DragInfo>): DragInfo => ({ index: 0, dx: 0, dy: 0, pointerX: 135, pointerY: 10, paperLeft: 0, paperWidth: 270,
    left: 100, right: 170, margin: 0, stretch: false, rows, ...over });
  const three = [b("shop_name"), b("shop_phone"), b("items")];

  it("down a little adds space, past the next part swaps the order", () => {
    expect(applyDrag(three, drag({ dy: 12, pointerY: 22 })).blocks[0].gap).toBe(12);
    expect(applyDrag(three, drag({ dy: 25, pointerY: 35 })).blocks.map((p) => p.type)).toEqual(["shop_phone", "shop_name", "items"]);
  });

  it("dropping beside a part shares its line", () => {
    const next = applyDrag(three, drag({ pointerX: 230, pointerY: 30, dx: 95, dy: 20 })).blocks;
    expect(next.map((p) => [p.type, !!p.sameRow, p.textAlign || ""])).toEqual([["shop_phone", false, ""], ["shop_name", true, "right"], ["items", false, ""]]);
  });

  it("left and right snaps to the edges, else keeps the offset", () => {
    expect(applyDrag(three, drag({ dx: -98 })).blocks[0]).toMatchObject({ x: 0, textAlign: "left" });
    expect(applyDrag(three, drag({ dx: 98 })).blocks[0]).toMatchObject({ x: 0, textAlign: "right" });
    expect(applyDrag(three, drag({ dx: -46 })).blocks[0].x).toBe(20);
  });

  it("moving the first part of a shared line leaves the other one in place", () => {
    const shared = [b("customer_name", { gap: 6 }), b("customer_mobile", { sameRow: true }), b("items")];
    const two = [{ indexes: [0, 1], top: 0, bottom: 20, left: 0, right: 200 }, { indexes: [2], top: 20, bottom: 40, left: 0, right: 270 }];
    const next = applyDrag(shared, drag({ rows: two, dy: 45, pointerY: 55 })).blocks;
    expect(next.map((p) => [p.type, !!p.sameRow, p.gap || 0])).toEqual([["customer_mobile", false, 6], ["items", false, 0], ["customer_name", false, 0]]);
  });
});

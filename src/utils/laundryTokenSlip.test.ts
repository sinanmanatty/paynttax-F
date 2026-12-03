/* eslint-disable no-control-regex -- ESC/POS commands are control bytes */
// Laundry customer token slip and payment receipt (Token Print settings).
import { describe, expect, it, vi } from "vitest";
import {
  blockPreviewHtml, buildOrderReceiptEscPos, buildOrderReceiptHtml, buildPaymentReceiptEscPos, buildPaymentReceiptHtml, buildTokenSlipEscPos,
  buildTokenSlipHtml, isPrintablePayment, printOrderReceipt, printPaymentReceipt, slipCss,
} from "./laundryPrint";
import { BAG_PRESET_BLOCKS, RECEIPT_PRESET_BLOCKS, resolveTokenPrint } from "./tokenPrintProfiles";
import { printRawEscPos } from "./PrintService";

vi.mock("./PrintService", () => ({ printRawEscPos: vi.fn(async () => true) }));

const LONG_NAME = "Mohammed Abdul Rahman Kunjimuhammed Puthenpurayil Veettil";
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

const escLines = (raw: string) =>
  raw.replace(/\x1Dk\x49.\{B|\x1D[hwH].|\x1B[@Eadti].?|\x1D[!].|\x1Bi/g, "").split("\n");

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
    const esc = buildTokenSlipEscPos(payload({}, { token_date: "2026-11-29" }));
    expect(escLines(esc).join("\n")).toMatch(/007\n29 Nov 2026/);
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

  it("ESC/POS lines never exceed the configured columns (long names and items, every paper)", () => {
    for (const cfg of [{ tokenPrinterModel: "generic58" }, { tokenPrinterModel: "xp76c" }, { tokenPrinterModel: "generic80" },
      { tokenPrinterModel: "generic80", tokenPrintableWidthMm: 50 }]) {
      const p = payload(cfg, { customer_name: LONG_NAME, lines: Array.from({ length: 15 }, () => ({ description: LONG_ITEM, qty: 1, piece_count: 1 })) });
      const cols = p.print.token.columns;
      const lines = escLines(buildTokenSlipEscPos(p));
      expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(cols);
      expect(lines.join("\n")).toContain("+ 3 more");
    }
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

  it("ESC/POS fits the paper", () => {
    const p = payload({ tokenPrinterModel: "generic58" }, { customer_name: LONG_NAME });
    const lines = escLines(buildPaymentReceiptEscPos(p, payment));
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(32);
  });

  it("never prints a zero or cancelled payment", async () => {
    expect(isPrintablePayment({ ...payment, amount: 0 })).toBe(false);
    expect(isPrintablePayment({ ...payment, cancelled: true })).toBe(false);
    expect(await printPaymentReceipt(payload(), { ...payment, amount: 0 }, "qz")).toBe(false);
    expect(printRawEscPos).not.toHaveBeenCalled();
    expect(await printPaymentReceipt(payload(), payment, "qz")).toBe(true);
    expect(printRawEscPos).toHaveBeenCalledTimes(1);
  });
});

const GST_BILL = {
  sub_total: 150, discount_amount: 0, tax_amount: 7.5, tax_mode: "exclusive", grand_total: 157.5, paid: 20, balance: 137.5,
  terms: "No claim after 30 days.",
  lines: [{ description: "Shirt - Wash & Iron", qty: 3, rate: 50, amount: 150, pricing_basis: "per_unit", piece_count: 3 }],
};

describe("customer order receipt (drop-off)", () => {
  it("80 mm: token, table, GST split, advance, balance, status, barcode, terms", () => {
    const raw = buildOrderReceiptEscPos(payload({}, GST_BILL));
    const lines = escLines(raw);
    const text = lines.join("\n");
    for (const s of ["ORDER RECEIPT", "TOKEN", "007", "LO-00042", "ITEM", "QTY", "RATE", "AMT", "Subtotal", "Taxable value", "CGST 2.5%", "SGST 2.5%", "TOTAL", "Advance paid", "BALANCE DUE", "[ PARTIALLY PAID ]", "No claim after 30 days.", "Thank you"]) {
      expect(text).toContain(s);
    }
    const row = lines.find((l) => l.startsWith("Shirt"))!;
    expect(row).toMatch(/Shirt - Wash & Iron\s+3\s+50\.00\s+150\.00$/);
    expect(lines.find((l) => l.startsWith("CGST"))).toMatch(/3\.75$/);
    expect(lines.find((l) => l.startsWith("SGST"))).toMatch(/3\.75$/);
    expect(lines.find((l) => l.startsWith("BALANCE DUE"))).toMatch(/137\.50$/);
    expect(raw).toContain("\x1Dk\x49");
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(48);
  });

  it("Pay Later still gets a full bill: advance 0, balance = total, UNPAID", () => {
    const text = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, paid: 0, balance: 157.5 }))).join("\n");
    expect(text).toContain("[ UNPAID ]");
    expect(text).toMatch(/Advance paid\s+0\.00/);
    expect(text).toMatch(/BALANCE DUE\s+157\.50/);
    expect(buildOrderReceiptHtml(payload({}, { ...GST_BILL, paid: 0, balance: 157.5 }))).toContain("UNPAID");
  });

  it("paid in full says Paid, non-GST order has no tax rows, odd tax still adds up", () => {
    const full = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, tax_amount: 0, grand_total: 150, paid: 150, balance: 0 }))).join("\n");
    expect(full).toContain("[ PAID IN FULL ]");
    expect(full).toMatch(/Paid\s+150\.00/);
    expect(full).not.toMatch(/CGST|SGST|Taxable/);
    const odd = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, tax_amount: 7.01, grand_total: 157.01 }))).join("\n");
    expect(odd).toMatch(/CGST[^\n]*3\.51/);
    expect(odd).toMatch(/SGST[^\n]*3\.50/);
  });

  it("58 mm stays within 32 columns; html has a table and the barcode", () => {
    const lines = escLines(buildOrderReceiptEscPos(payload({ tokenPrinterModel: "generic58" }, { ...GST_BILL, customer_name: LONG_NAME })));
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(32);
    const html = buildOrderReceiptHtml(payload({}, GST_BILL));
    for (const s of ["<table", "CGST", "BALANCE DUE", "<svg"]) expect(html).toContain(s);
  });

  it("prints through QZ", async () => {
    expect(await printOrderReceipt(payload({}, GST_BILL), "qz")).toBe(true);
    expect(printRawEscPos).toHaveBeenCalled();
  });
});

describe("print fixes and layout presets", () => {
  const TERMS = "1. Please check the items, piece count and notes on this receipt before you leave.\n2. We are not responsible for colour bleeding or shrinkage of delicate fabrics.\n3. Please collect within 30 days, after that a storage charge applies.";
  const shop = (p: ReturnType<typeof payload>, company: Record<string, unknown>) => { Object.assign(p.print.company, company); return p; };

  it("terms print in full, one point per line, nothing cut mid-word", () => {
    const text = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, terms: TERMS }))).join("\n");
    expect(text).toContain("storage charge applies.");
    expect(text).toMatch(/\n2\. We are not/);
    expect(text).toMatch(/\n3\. Please collect/);
    expect(buildOrderReceiptHtml(payload({}, { ...GST_BILL, terms: TERMS }))).toContain("storage charge applies.");
  });

  it("an indented terms line continues the point above it", () => {
    const terms = "1. Check items.\n2. Stains noted above were present\n   when received.\n3. Collect on time.";
    const text = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, terms }))).join("\n");
    expect(text).toContain("2. Stains noted above were present when\n  received.");
    expect(text).toMatch(/\n3\. Collect on time\./);
  });

  it("tax number carries its label: GSTIN in India, TRN elsewhere, kept as typed when already labelled", () => {
    expect(escLines(buildOrderReceiptEscPos(shop(payload({}, GST_BILL), { tax_number: "123", country: "India" }))).join("\n")).toContain("GSTIN: 123");
    expect(buildOrderReceiptHtml(shop(payload({}, GST_BILL), { tax_number: "100200300", country: "United Arab Emirates", currency: "AED" }))).toContain("TRN: 100200300");
    expect(buildOrderReceiptHtml(shop(payload({}, GST_BILL), { tax_number: "GSTIN 32ABC", country: "India" }))).toContain(">GSTIN 32ABC<");
  });

  it("outside India the tax is one line, no CGST / SGST split", () => {
    const text = escLines(buildOrderReceiptEscPos(shop(payload({}, GST_BILL), { country: "United Arab Emirates", currency: "AED" }))).join("\n");
    expect(text).not.toMatch(/CGST|SGST/);
    expect(text).toMatch(/Tax 5%\s+7\.50/);
  });

  it("advance shows how it was paid; delivery time is 12-hour", () => {
    const text = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, paid_method: "CASH", promised_at: "2026-12-03T13:24" }))).join("\n");
    expect(text).toMatch(/Advance paid \(Cash\)\s+20\.00/);
    expect(text).toContain("03-12-2026 1:24 PM");
    expect(escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, paid_method: "upi" }))).join("\n")).toContain("Advance paid (UPI)");
  });

  it("long item names wrap under ITEM; QTY / RATE / AMT stay in their columns; GST + discount share one right margin", () => {
    const bill = { ...GST_BILL, sub_total: 400, discount_amount: 20, tax_amount: 19, grand_total: 399,
      lines: [{ description: "Heavy Bridal Saree with zari border - Dry Clean", qty: 1, rate: 250, amount: 250, pricing_basis: "per_unit" },
        { description: "Shirt - Wash & Iron", qty: 3, rate: 50, amount: 150, pricing_basis: "per_unit" }] };
    const lines = escLines(buildOrderReceiptEscPos(payload({}, bill)));
    const head = lines.find((l) => l.startsWith("ITEM"))!;
    const saree = lines.find((l) => l.startsWith("Heavy Bridal"))!;
    expect(saree.length).toBe(48);
    expect(saree.indexOf("1")).toBe(head.indexOf("QTY") + 1);
    expect(saree.endsWith("250.00")).toBe(true);
    expect(lines[lines.indexOf(saree) + 1]).toMatch(/^ {2}\S/);
    for (const label of ["Subtotal", "Discount", "Taxable value", "CGST", "SGST", "TOTAL"]) {
      const row = lines.find((l) => l.startsWith(label))!;
      expect(row.length).toBe(48);
    }
  });

  it("compact receipt: short header, token + due, table, one tax line, total, paid / due, much shorter", () => {
    const cfg = { receiptLayout: "compact" };
    const raw = buildOrderReceiptEscPos(shop(payload(cfg, { ...GST_BILL, paid_method: "CASH", terms: TERMS }), { tax_number: "123", country: "India", phone: "1234567890" }));
    const lines = escLines(raw);
    const text = lines.join("\n");
    for (const s of ["Ph 1234567890 | GSTIN: 123", "TOKEN 007", "Due: 02 Dec 6:00 PM", "ITEM", "GST 5%", "TOTAL 157.50", "Advance paid (Cash)", "BALANCE DUE", "[ PARTIALLY PAID ]", "Thank you"]) {
      expect(text).toContain(s);
    }
    expect(text).not.toMatch(/CGST|Taxable|storage charge|ORDER RECEIPT/);
    const standard = escLines(buildOrderReceiptEscPos(payload({}, { ...GST_BILL, terms: TERMS })));
    expect(lines.length).toBeLessThan(standard.length - 10);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(48);
    expect(buildOrderReceiptHtml(payload(cfg, GST_BILL))).toContain('data-layout="compact"');
  });

  it("barcode and terms can be switched off", () => {
    const raw = buildOrderReceiptEscPos(payload({ receiptShowBarcode: false, receiptShowTerms: false }, { ...GST_BILL, terms: TERMS }));
    expect(raw).not.toContain("\x1Dk\x49");
    expect(raw).not.toContain("storage charge");
    expect(buildOrderReceiptHtml(payload({ receiptShowBarcode: false }, GST_BILL))).not.toContain("<svg");
  });

  it("mini bag tag: token, due date, clothes, pieces; no shop header, no money", () => {
    const p = shop(payload({ tokenLayout: "mini" }), { phone: "1234567890" });
    const text = escLines(buildTokenSlipEscPos(p)).join("\n");
    for (const s of ["STORE / BAG COPY", "007", "Due: 02 Dec 6:00 PM", "Sajjad", "LO-00042", "Shirt - Wash & Iron", "Pcs"]) expect(text).toContain(s);
    expect(text).not.toMatch(/UPClean|Ph 1234567890|998|Received/);
    const lines = escLines(buildTokenSlipEscPos(payload({ tokenLayout: "mini", tokenPrinterModel: "generic58" }, { customer_name: LONG_NAME })));
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(32);
    expect(buildTokenSlipHtml(p)).toContain('data-layout="mini"');
  });

  it("every layout fits 58 mm too", () => {
    for (const cfg of [{ receiptLayout: "compact" }, { receiptLayout: "standard" }]) {
      const lines = escLines(buildOrderReceiptEscPos(payload({ ...cfg, tokenPrinterModel: "generic58" }, { ...GST_BILL, terms: TERMS, customer_name: LONG_NAME })));
      expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(32);
    }
  });
});

describe("custom layouts (block editor)", () => {
  const tpl = (id: string, slip: string, blocks: unknown) => ({ id, name: `My ${slip}`, slip, blocks });
  const custom = (blocks: unknown, extra: Record<string, unknown> = {}) =>
    payload({ receiptLayout: "custom", receiptTemplateId: "r1", laundryTemplates: [tpl("r1", "receipt", blocks)], ...extra }, { ...GST_BILL, paid_method: "CASH" });

  it("custom from the standard preset prints the same essentials", () => {
    const text = escLines(buildOrderReceiptEscPos(custom(RECEIPT_PRESET_BLOCKS.standard))).join("\n");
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
    const raw = buildOrderReceiptEscPos(custom(blocks));
    const text = escLines(raw).join("\n");
    expect(text.indexOf("WhatsApp 98470 12345")).toBeLessThan(text.indexOf("007"));
    expect(text.indexOf("ITEM")).toBeLessThan(text.indexOf("BALANCE DUE"));
    expect(text).not.toContain("CGST");
    expect(text).toContain("Sunday closed");
    expect(raw).toContain("\x1D!\x11Sunday closed");
    expect(Math.max(...escLines(raw).map((l) => l.length))).toBeLessThanOrEqual(48);
  });

  it("an unknown block or an empty custom list falls back safely", () => {
    expect(escLines(buildOrderReceiptEscPos(custom([{ type: "evil", visible: true }]))).join("\n")).toContain("ORDER RECEIPT");
    expect(resolveTokenPrint({ receiptLayout: "custom", receiptTemplateId: "gone", laundryTemplates: [] }).receipt_layout).toBe("standard");
    const both = resolveTokenPrint({ receiptLayout: "custom", receiptTemplateId: "b1", laundryTemplates: [tpl("b1", "bag", BAG_PRESET_BLOCKS.mini)] });
    expect(both.receipt_layout).toBe("standard");
  });

  it("custom bag copy, every preset block list fits 58 mm", () => {
    const bag = payload({ tokenLayout: "custom", tokenTemplateId: "b1", laundryTemplates: [tpl("b1", "bag", BAG_PRESET_BLOCKS.mini)] });
    expect(resolveTokenPrint({ tokenLayout: "custom", tokenTemplateId: "b1", laundryTemplates: [tpl("b1", "bag", BAG_PRESET_BLOCKS.mini)] }).token_template_name).toBe("My bag");
    const text = escLines(buildTokenSlipEscPos(bag)).join("\n");
    expect(text).toContain("STORE / BAG COPY");
    expect(text).toContain("Due: 02 Dec 6:00 PM");
    expect(text).not.toMatch(/998|Rs\./);
    for (const blocks of [...Object.values(RECEIPT_PRESET_BLOCKS), ...Object.values(BAG_PRESET_BLOCKS)]) {
      const p = payload({ tokenPrinterModel: "generic58", receiptLayout: "custom", receiptTemplateId: "r1", tokenLayout: "custom", tokenTemplateId: "b1",
        laundryTemplates: [tpl("r1", "receipt", blocks), tpl("b1", "bag", blocks)] },
        { ...GST_BILL, customer_name: LONG_NAME });
      for (const raw of [buildOrderReceiptEscPos(p), buildTokenSlipEscPos(p)]) {
        expect(Math.max(...escLines(raw).map((l) => l.length))).toBeLessThanOrEqual(32);
      }
    }
  });

  it("preview is drawn from the printer bytes: same lines, barcode, styles", () => {
    const html = buildOrderReceiptHtml(custom(RECEIPT_PRESET_BLOCKS.standard));
    expect(html).toContain('data-layout="custom"');
    expect(html).toContain("<svg");
    expect(html).toContain("BALANCE DUE");
    expect(html).toContain("font-weight:800");
    expect(html).toContain("scale(2,2)");
  });

  it("studio canvas: one block previews alone, with its line above", () => {
    const html = blockPreviewHtml(custom(RECEIPT_PRESET_BLOCKS.standard), { id: "t", type: "text", visible: true, text: "WhatsApp 98470", bold: true, dividerTop: true }, "receipt");
    expect(html).toContain("WhatsApp 98470");
    expect(html).toContain("-".repeat(48));
    expect(html).not.toContain("ORDER RECEIPT");
  });

  it("24-hour times when chosen", () => {
    const text = escLines(buildOrderReceiptEscPos(payload({ timeFormat: "24h" }, { ...GST_BILL, promised_at: "2026-12-03T13:24" }))).join("\n");
    expect(text).toContain("03-12-2026 13:24");
    expect(text).not.toContain("PM");
  });
});

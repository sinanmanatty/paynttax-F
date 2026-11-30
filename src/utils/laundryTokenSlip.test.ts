/* eslint-disable no-control-regex -- ESC/POS commands are control bytes */
// Laundry customer token slip and payment receipt (Token Print settings).
import { describe, expect, it, vi } from "vitest";
import {
  buildPaymentReceiptEscPos, buildPaymentReceiptHtml, buildTokenSlipEscPos, buildTokenSlipHtml, isPrintablePayment,
  printPaymentReceipt, slipCss,
} from "./laundryPrint";
import { resolveTokenPrint } from "./tokenPrintProfiles";
import { printRawEscPos } from "./PrintService";

vi.mock("./PrintService", () => ({ printRawEscPos: vi.fn(async () => true) }));

const LONG_NAME = "Mohammed Abdul Rahman Kunjimuhammed Puthenpurayil Veettil";
const LONG_ITEM = "Silk Saree with heavy zari border - Dry Clean - Starch - Steam Press - Express";

const payload = (token: Record<string, unknown> = {}, receipt: Record<string, unknown> = {}) => ({
  receipt: {
    token: "007", tokens: [], order_no: "LO-00042", invoice_no: "SRV-0042", customer_name: "Sajjad",
    customer_mobile: "+91 98xxxxx210", received_at: "2026-11-30T10:15", promised_at: "2026-12-02T18:00",
    pieces_total: 5, is_express: false, grand_total: 998,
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

const escLines = (raw: string) => raw.replace(/\x1B[@Eadti].?|\x1D[!].|\x1Bi/g, "").split("\n");

describe("token print settings", () => {
  it("offers only the papers a model takes and clamps the printable width", () => {
    expect(resolveTokenPrint({ tokenPrinterModel: "xp76c", tokenPaperWidth: "80mm" })).toMatchObject({ paper: "76mm", printable_mm: 63.5, columns: 40 });
    expect(resolveTokenPrint({ tokenPrinterModel: "generic58", tokenPrintableWidthMm: 70 }).printable_mm).toBe(48);
    expect(resolveTokenPrint({ tokenPrinterModel: "generic80", tokenPrintableWidthMm: 60 }).columns).toBe(40);
    expect(resolveTokenPrint({ thermalReceiptWidth: "58mm" })).toMatchObject({ model: "same", paper: "58mm", columns: 32 });
  });
});

describe("customer token slip", () => {
  it("is short: token big, order, customer, dates, pieces, items, collect note; no money", () => {
    const html = buildTokenSlipHtml(payload());
    expect(html).toContain('class="tok">007<');
    for (const text of ["LO-00042", "Sajjad", "30-11-2026 10:15", "02-12-2026 18:00", "Shirt - Wash &amp; Iron", "3.5kg", "present this token"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toMatch(/998|Balance|Paid|Tax|Total|Rs\.|\d+\.\d{2}/);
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
    expect(html).toContain("CUSTOMER COPY"); expect(html).toContain("SHOP COPY"); expect(html).toContain("REPRINT");
    expect(html).not.toContain("98xxxxx210"); expect(html).not.toContain("Wash &amp; Iron");
    const missing = buildTokenSlipHtml(payload({}, { customer_mobile: null, promised_at: null, lines: [] }));
    expect(missing).not.toContain("Mobile"); expect(missing).not.toContain("Delivery");
  });

  it("ESC/POS lines never exceed the configured columns (long names and items, every paper)", () => {
    for (const cfg of [{ tokenPrinterModel: "generic58" }, { tokenPrinterModel: "xp76c" }, { tokenPrinterModel: "generic80" },
      { tokenPrinterModel: "generic80", tokenPrintableWidthMm: 50 }]) {
      const p = payload(cfg, { customer_name: LONG_NAME, lines: Array.from({ length: 9 }, () => ({ description: LONG_ITEM, qty: 1, piece_count: 1 })) });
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

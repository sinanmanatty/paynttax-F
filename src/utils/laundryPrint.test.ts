/* eslint-disable no-control-regex -- ESC/POS commands are control bytes */
// Laundry print builders (spec v5 section 11): T-PRN-01/02/04/06/11/12/13/15.
import { describe, expect, it } from "vitest";
import { buildReceiptEscPos, buildReceiptHtml, buildTagsEscPos, buildTagsHtml, columnsFor } from "./laundryPrint";

const payload = (thermal: Record<string, unknown> = {}, settings: Record<string, unknown> = {}) => ({
  receipt: {
    token: "042", order_no: "LO-00123", invoice_no: "SRV-0457", received_at: "2026-11-27T11:02", promised_at: "2026-11-30T18:00",
    customer_name: "Sajjad", customer_mobile: "+91 98xxxxx210", is_express: false,
    lines: [
      { description: "Shirt · Wash & Iron", qty: 5, rate: 40, amount: 200 },
      { description: "A very long garment description · Dry Clean · EXPRESS", qty: 2, rate: 299, amount: 598 },
    ],
    addons: [], pieces_total: 7, sub_total: 798, discount_amount: 0, tax_amount: 121.73, grand_total: 798, paid: 500, balance: 298,
    tax_mode: "inclusive", conditions: [{ piece_seq: 3, garment_label: "Shirt", conditions: [{ type: "stain", location: "collar" }] }],
    terms: "1. Please check the items, piece count and notes on this receipt before you leave. Price ₹ shown.", qr: "LQ:5123:9f2c1a7b",
  },
  tags: [1, 2, 3].map((n) => ({
    garment_id: n, tag_code: `LO00123-0${n}`, piece_seq: n, pieces_total: 3, garment_label: "Shirt", service: "Shirt · Wash & Iron",
    token: "042", order_no: "LO-00123", due: "2026-11-30T18:00", branch_name: "MG Road", is_express: n === 2, conditions: [],
    customer_mobile: null,
  })),
  settings: { tag_print_mode: "receipt_printer", tag_barcode: true, ...settings },
  print: { thermal: { thermalReceiptWidth: "80mm", thermalShowQrCode: false, ...thermal }, company: { name: "MG Road Laundry" }, barcode: {} },
});

const printable = (raw: string) =>
  raw
    .replace(/\x1D\(k[\s\S]*?\x31\x51\x30/g, "")
    .replace(/\x1Dk\x49[\s\S]/g, "")
    .replace(/\x1D[!hwH][\s\S]/g, "")
    .replace(/\x1B[@aEtd][\s\S]?/g, "")
    .replace(/\x1Bi/g, "");

describe("laundry receipt (ESC/POS)", () => {
  it("80 mm lines fit 48 columns, 58 mm lines fit 32 columns", () => {
    for (const [width, cols] of [["80mm", 48], ["58mm", 32]] as const) {
      expect(columnsFor(width)).toBe(cols);
      const lines = printable(buildReceiptEscPos(payload({ thermalReceiptWidth: width }))).split("\n");
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(cols);
    }
  });

  it("prints the token big, cuts, replaces the rupee sign and never sends non-ASCII", () => {
    const raw = buildReceiptEscPos(payload());
    expect(raw).toContain("\x1D!\x33042");
    expect(raw.endsWith("\x1Bi")).toBe(true);
    expect(raw).toContain("Rs.");
    expect(/[^\x00-\x7F]/.test(raw)).toBe(false);
  });

  it("sends the native QR command only when the existing thermalShowQrCode setting is on", () => {
    expect(buildReceiptEscPos(payload({ thermalShowQrCode: false }))).not.toContain("\x1D(k");
    expect(buildReceiptEscPos(payload({ thermalShowQrCode: true }))).toContain("LQ:5123:9f2c1a7b");
  });

  it("browser receipt has no QR element or placeholder box", () => {
    const html = buildReceiptHtml(payload({ thermalShowQrCode: true }));
    expect(html).not.toMatch(/qr/i);
    expect(html).toContain("LO-00123");
  });
});

describe("laundry tags", () => {
  it("one Code128 tag per piece with piece numbers and a cut between tags", () => {
    const raw = buildTagsEscPos(payload());
    expect(raw.match(/\x1Dk\x49/g)).toHaveLength(3);
    expect(raw.match(/\x1Bi/g)).toHaveLength(3);
    for (const n of [1, 2, 3]) expect(raw).toContain(`{BLO00123-0${n}`);
    expect(raw).toContain("02/3");
  });

  it("tag_barcode off: no barcode command, tag code in large text", () => {
    const raw = buildTagsEscPos(payload({}, { tag_barcode: false }));
    expect(raw).not.toContain("\x1Dk");
    expect(raw).toContain("\x1D!\x11LO00123-01");
  });

  it("single-tag reprint carries the R marker; no phone on tags", () => {
    expect(buildTagsEscPos(payload(), true)).toContain("01/3 R");
    expect(buildTagsHtml(payload())).not.toContain("+91");
  });
});

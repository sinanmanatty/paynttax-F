/* eslint-disable no-control-regex -- ESC/POS commands are control bytes */
// Laundry print builders (spec v5 section 11): T-PRN-01/02/04/06/11/12/13/15.
import { describe, expect, it, vi } from "vitest";
import {
  buildReceiptEscPos, buildReceiptHtml, buildTagsEscPos, buildTagsHtml, buildTokensEscPos, buildTokensHtml, columnsFor,
  printLaundryTags,
} from "./laundryPrint";
import { printRawEscPos } from "./PrintService";

vi.mock("./PrintService", () => ({ printRawEscPos: vi.fn(async () => true) }));

const payload = (thermal: Record<string, unknown> = {}, settings: Record<string, unknown> = {}) => ({
  receipt: {
    token: "042", order_no: "LO-00123", invoice_no: "SRV-0457", received_at: "2026-11-27T11:02", promised_at: "2026-11-30T18:00",
    customer_name: "Sajjad", customer_mobile: "+91 98xxxxx210",
    lines: [
      { description: "Shirt · Wash & Iron", qty: 5, rate: 40, amount: 200 },
      { description: "A very long garment description · Dry Clean · Starch", qty: 2, rate: 299, amount: 598 },
    ],
    addons: [], pieces_total: 7, sub_total: 798, discount_amount: 0, tax_amount: 121.73, grand_total: 798, paid: 500, balance: 298,
    tax_mode: "inclusive", conditions: [{ piece_seq: 3, garment_label: "Shirt", conditions: [{ type: "stain", location: "collar" }] }],
    terms: "1. Please check the items, piece count and notes on this receipt before you leave. Price ₹ shown.", qr: "LQ:5123:9f2c1a7b",
  },
  tags: [1, 2, 3].map((n) => ({
    garment_id: n, tag_code: `LO00123-0${n}`, piece_seq: n, pieces_total: 3, garment_label: "Shirt", service: "Shirt · Wash & Iron",
    token: "042", order_no: "LO-00123", due: "2026-11-30T18:00", branch_name: "MG Road", conditions: [],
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

const tokenSlip = (n: number, count: number, label: string) => ({
  token: String(41 + n).padStart(3, "0"), label, pieces: 2, seq: n, count, order_no: "LO-00123",
  items: [{ label: `${label} · Wash & Iron`, qty: 2, pieces: 2 }], due: "2026-11-30T18:00", branch_name: "MG Road",
  customer_mobile: null,
});

describe("laundry token modes", () => {
  it("single token: one slip with the order's items; receipt shows TOKEN", () => {
    const p = { ...payload(), tags: [], tokens: [{ ...tokenSlip(1, 1, "All items"), token: "042" }] };
    const raw = printable(buildTokensEscPos(p));
    expect(raw.match(/TOKEN/g)).toHaveLength(1);
    expect(raw).toContain("042");
    expect(raw).toContain("ALL ITEMS - 2 pcs");
    expect(buildTokensEscPos(p).split("\x1Bi")).toHaveLength(2);
    expect(buildTokensHtml(p).match(/data-laundry-print="token"/g)).toHaveLength(1);
    expect(printable(buildReceiptEscPos(p))).toContain("TOKEN\n042");
  });

  it("category tokens: one slip per category, numbered n/count; receipt lists every token", () => {
    const slips = [tokenSlip(1, 3, "Shirt"), tokenSlip(2, 3, "Pants"), tokenSlip(3, 3, "Shoes")];
    const base = payload();
    const p = { ...base, tags: [], tokens: slips,
      receipt: { ...base.receipt, token: "042-044", tokens: slips.map((s) => ({ token: s.token, label: s.label, pieces: 2 })) } };
    const raw = printable(buildTokensEscPos(p, true));
    for (const text of ["TOKEN 1/3 R", "TOKEN 3/3 R", "SHIRT - 2 pcs", "PANTS - 2 pcs", "SHOES - 2 pcs"]) expect(raw).toContain(text);
    expect(buildTokensHtml(p).match(/data-laundry-print="token"/g)).toHaveLength(3);
    const receipt = printable(buildReceiptEscPos(p));
    expect(receipt).toContain("TOKENS");
    for (const t of ["042 Shirt x2", "043 Pants x2", "044 Shoes x2"]) expect(receipt).toContain(t);
    expect(buildReceiptHtml(p)).toContain("TOKENS");
  });

  it("no token: receipt shows the order number instead, and token printing does nothing", async () => {
    const base = payload();
    const p = { ...base, tags: [], tokens: [], receipt: { ...base.receipt, token: null, tokens: [] } };
    const receipt = printable(buildReceiptEscPos(p));
    expect(receipt).not.toContain("TOKEN");
    expect(receipt).toContain("ORDER\nLO-00123");
    expect(receipt).toContain("Show this receipt to collect.");
    expect(buildReceiptHtml(p)).not.toContain("TOKEN");
    vi.mocked(printRawEscPos).mockClear();
    expect(await printLaundryTags(p, "qz")).toBe(true);
    expect(printRawEscPos).not.toHaveBeenCalled();
  });

  it("QZ Tray prints token slips when the order has tokens, else the old per-garment tags", async () => {
    vi.mocked(printRawEscPos).mockClear();
    await printLaundryTags({ ...payload(), tags: [], tokens: [tokenSlip(1, 1, "All items")] }, "qz");
    expect(vi.mocked(printRawEscPos).mock.calls[0][0]).toContain("ALL ITEMS");
    await printLaundryTags(payload(), "qz");
    expect(vi.mocked(printRawEscPos).mock.calls[1][0]).toContain("LO00123-01");
  });
});

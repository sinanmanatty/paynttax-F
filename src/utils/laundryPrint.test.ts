// Laundry print builders (spec v5 section 11): T-PRN-01/02/04/06/11/12/13/15.
import { describe, expect, it, vi } from "vitest";
import { buildReceiptHtml, buildTagsHtml, buildTokensHtml, printLaundryTags } from "./laundryPrint";
import { printHtmlDocument } from "./printHtml";

vi.mock("./printHtml", () => ({ printHtmlDocument: vi.fn(async () => true) }));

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

describe("laundry receipt", () => {
  it("has the order, the token, and no QR element or placeholder box", () => {
    const html = buildReceiptHtml(payload({ thermalShowQrCode: true }));
    expect(html).not.toMatch(/qr/i);
    expect(html).toContain("LO-00123");
    expect(html).toContain("042");
  });
});

describe("laundry tags", () => {
  it("one tag per piece with barcode and piece numbers; no phone on tags", () => {
    const html = buildTagsHtml(payload());
    expect(html.match(/data-laundry-print="tag"/g)).toHaveLength(3);
    expect(html.match(/<svg/g)).toHaveLength(3);
    for (const n of [1, 2, 3]) expect(html).toContain(`LO00123-0${n}`);
    expect(html).not.toContain("+91");
  });

  it("tag_barcode off: no barcode, tag code as text", () => {
    const html = buildTagsHtml(payload({}, { tag_barcode: false }));
    expect(html).not.toContain("<svg");
    expect(html).toContain("LO00123-01");
  });
});

const tokenSlip = (n: number, count: number, label: string) => ({
  token: String(41 + n).padStart(3, "0"), label, pieces: 2, seq: n, count, order_no: "LO-00123",
  items: [{ label: `${label} · Wash & Iron`, qty: 2, pieces: 2 }], due: "2026-11-30T18:00", branch_name: "MG Road",
  customer_mobile: null,
});

describe("laundry token modes", () => {
  it("single token: one slip", () => {
    const p = { ...payload(), tags: [], tokens: [{ ...tokenSlip(1, 1, "All items"), token: "042" }] };
    const html = buildTokensHtml(p);
    expect(html.match(/data-laundry-print="token"/g)).toHaveLength(1);
    expect(html).toContain("042");
  });

  it("category tokens: one slip per category; receipt lists every token", () => {
    const slips = [tokenSlip(1, 3, "Shirt"), tokenSlip(2, 3, "Pants"), tokenSlip(3, 3, "Shoes")];
    const base = payload();
    const p = { ...base, tags: [], tokens: slips,
      receipt: { ...base.receipt, token: "042-044", tokens: slips.map((s) => ({ token: s.token, label: s.label, pieces: 2 })) } };
    expect(buildTokensHtml(p).match(/data-laundry-print="token"/g)).toHaveLength(3);
    expect(buildReceiptHtml(p)).toContain("TOKENS");
  });

  it("no token: receipt has no TOKEN, and token printing does nothing", async () => {
    const base = payload();
    const p = { ...base, tags: [], tokens: [], receipt: { ...base.receipt, token: null, tokens: [] } };
    expect(buildReceiptHtml(p)).not.toContain("TOKEN");
    expect(buildReceiptHtml(p)).toContain("LO-00123");
    vi.mocked(printHtmlDocument).mockClear();
    expect(await printLaundryTags(p)).toBe(true);
    expect(printHtmlDocument).not.toHaveBeenCalled();
  });

  it("prints token slips when the order has tokens, else the old per-garment tags", async () => {
    vi.mocked(printHtmlDocument).mockClear();
    await printLaundryTags({ ...payload(), tags: [], tokens: [tokenSlip(1, 1, "All items")] });
    expect(vi.mocked(printHtmlDocument).mock.calls[0][0]).toContain('data-laundry-print="token"');
    await printLaundryTags(payload());
    expect(vi.mocked(printHtmlDocument).mock.calls[1][0]).toContain("LO00123-01");
  });
});

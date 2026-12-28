import { describe, expect, it } from "vitest";
import { buildRestaurantBillHtml, restaurantPresetBlocks } from "./restaurantBillSlip";
import { gccTaxInvoice, taxDocumentOf, zatcaTlv } from "./gccTaxInvoice";

const doc = (country: string, over = {}) => ({ country, issuedAt: "2022-04-25T15:30:00.123Z", status: "posted", ...over });
const ksa = {
  companyName: "Bobs Records", trn: "310122393500003", country: "generic", currencySymbol: "SAR",
  taxDocument: doc("KSA"), items: [{ name: "Chicken <Mandi>", nameLocal: "مندي دجاج", description: "", qty: 1, price: 1000, tax: 15, total: 1150 }],
  subtotal: 1000, taxAmount: 150, discount: 0, total: 1150, orderTypeLabel: "Dine In",
};

/** Reads the code back the way a scanner app does. */
function read(b64: string): string[] {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const out: string[] = [];
  for (let i = 0; i < bytes.length;) {
    expect(bytes[i]).toBe(out.length + 1);
    out.push(new TextDecoder().decode(bytes.slice(i + 2, i + 2 + bytes[i + 1])));
    i += 2 + bytes[i + 1];
  }
  return out;
}

describe("ZATCA phase 1 code", () => {
  it("matches the published sample", () => {
    expect(zatcaTlv({ seller: "Bobs Records", vatNumber: "310122393500003", timestamp: "2022-04-25T15:30:00Z", total: "1000.00", vat: "150.00" }))
      .toBe("AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA==");
  });
  it("counts bytes, not letters, in an Arabic name", () => {
    expect(read(gccTaxInvoice({ ...ksa, companyName: "مطعم البيك" })!.qr))
      .toEqual(["مطعم البيك", "310122393500003", "2022-04-25T15:30:00Z", "1150.00", "150.00"]);
  });
  it("refuses a missing or oversized value instead of a wrong code", () => {
    expect(gccTaxInvoice({ ...ksa, taxDocument: doc("Saudi Arabia", { issuedAt: null }) })!.qr).toBe("");
    expect(gccTaxInvoice({ ...ksa, companyName: "م".repeat(128) })!.qr).toBe("");
  });
  it("reads a server time without a zone as UTC", () => {
    const d = taxDocumentOf({ posted_at: "2026-12-28T10:00:00", status: "paid" }, "Saudi Arabia");
    expect(read(gccTaxInvoice({ ...ksa, taxDocument: d })!.qr)[2]).toBe("2026-12-28T10:00:00Z");
  });
});

describe("Gulf VAT invoice", () => {
  it("is simplified without a buyer tax number and full with one", () => {
    expect(gccTaxInvoice(ksa)!.title).toBe("Simplified Tax Invoice / فاتورة ضريبية مبسطة");
    expect(gccTaxInvoice({ ...ksa, customerTaxId: "311111111111113" })!.title).toBe("Tax Invoice / فاتورة ضريبية");
  });
  it.each([
    ["draft", { taxDocument: doc("KSA", { status: "draft" }) }],
    ["cancelled", { taxDocument: doc("KSA", { status: "cancelled" }) }],
    ["no document", { taxDocument: undefined }],
    ["seller without a valid VAT number", { trn: "123" }],
    ["no VAT number", { trn: "" }],
    ["Kuwait has no VAT", { taxDocument: doc("Kuwait") }],
    ["India", { taxDocument: doc("India"), trn: "27AAACR5055K1Z7" }],
  ])("is not one: %s", (_n, over) => expect(gccTaxInvoice({ ...ksa, ...over })).toBeNull());
  it("UAE and Oman get the title and number, no ZATCA code", () => {
    const uae = gccTaxInvoice({ ...ksa, trn: "100123456700003", taxDocument: doc("UAE") })!;
    expect(uae.idLabel).toContain("TRN");
    expect(uae.qr).toBe("");
    expect(gccTaxInvoice({ ...ksa, trn: "OM1100000000", taxDocument: doc("Oman") })!.idLabel).toContain("VATIN");
  });
});

describe("restaurant bill", () => {
  it.each(["dine_in", "counter", "delivery", "compact"])("%s layout carries everything the law asks for", (preset) => {
    const html = buildRestaurantBillHtml(ksa, restaurantPresetBlocks(preset));
    for (const text of ["فاتورة ضريبية مبسطة", "Bobs Records", "310122393500003", "ضريبة القيمة المضافة", "150.00", "1,150.00", "مندي دجاج", "zatca-qr", "<svg"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain("Chicken &lt;Mandi&gt;");
    expect(html).not.toContain(">BILL<");
    expect(html.match(/310122393500003/g)).toHaveLength(1);
  });
  it("another country's bill is unchanged", () => {
    const html = buildRestaurantBillHtml({ ...ksa, taxDocument: doc("India"), trn: "27AAACR5055K1Z7" }, restaurantPresetBlocks("dine_in"));
    expect(html).toContain(">BILL<");
    expect(html).not.toMatch(/ضريبية|zatca-qr/);
  });
  it("Bahrain, Kuwait and Oman figures keep three decimals in the item table", () => {
    for (const currencySymbol of ["BHD", "KWD", "OMR"]) {
      const html = buildRestaurantBillHtml({
        ...ksa, currencySymbol, taxDocument: undefined, subtotal: 1.125, taxAmount: 0.113, total: 1.238,
        items: [{ name: "Tea", description: "", qty: 1, price: 1.125, tax: 10, total: 1.238 }],
      }, restaurantPresetBlocks("dine_in"));
      expect(html).toContain('<td class="n">1.125</td>');
      expect(html).toContain("1.238");
      expect(html).not.toMatch(/>1\.1[23]</);
    }
  });
});

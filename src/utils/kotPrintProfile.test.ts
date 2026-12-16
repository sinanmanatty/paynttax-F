import { describe, expect, it } from "vitest";
import { DEFAULT_KOT_PRINT, resolveKotPrint } from "./kotPrintProfile";

describe("resolveKotPrint", () => {
  it("with nothing saved prints exactly as the kitchen ticket always did: 72 mm, normal font, one copy", () => {
    expect({ ...resolveKotPrint(undefined), blocks: undefined }).toEqual(DEFAULT_KOT_PRINT);
    expect(resolveKotPrint(undefined).blocks?.some((b) => b.type === "items")).toBe(true);
    expect(DEFAULT_KOT_PRINT).toMatchObject({ printable_mm: 72, font_size: "normal", copies: 1, company_name: "" });
  });

  it("follows the thermal receipt width when the printer model is 'same'", () => {
    expect(resolveKotPrint({ thermalReceiptWidth: "58mm" }).printable_mm).toBe(48);
    expect(resolveKotPrint({ thermalReceiptWidth: "80mm" }).printable_mm).toBe(72);
  });

  it("uses the model's own paper and ignores a paper it cannot take", () => {
    const xp = resolveKotPrint({ kotPrinterModel: "xp76c", kotPaperWidth: "58mm" });
    expect(xp).toMatchObject({ model: "xp76c", paper: "76mm", printable_mm: 63.5 });
    expect(resolveKotPrint({ kotPrinterModel: "generic58", kotPaperWidth: "80mm" }).paper).toBe("58mm");
  });

  it("narrows the printable width but never beyond the paper or below the minimum", () => {
    expect(resolveKotPrint({ kotPrinterModel: "generic80", kotPrintableWidthMm: 60 }).printable_mm).toBe(60);
    expect(resolveKotPrint({ kotPrinterModel: "generic80", kotPrintableWidthMm: 200 }).printable_mm).toBe(72);
    expect(resolveKotPrint({ kotPrinterModel: "generic80", kotPrintableWidthMm: 10 }).printable_mm).toBe(40);
  });

  it("keeps copies between 1 and 3 and font to the three known sizes", () => {
    expect(resolveKotPrint({ kotCopies: "2" }).copies).toBe(2);
    expect(resolveKotPrint({ kotCopies: 3 }).copies).toBe(3);
    for (const v of ["0", "9", "x", undefined]) expect(resolveKotPrint({ kotCopies: v }).copies).toBe(1);
    expect(resolveKotPrint({ kotFontSize: "large" }).font_size).toBe("large");
    expect(resolveKotPrint({ kotFontSize: "huge" }).font_size).toBe("normal");
  });

  it("takes the company name and footer from the settings, trimmed", () => {
    const r = resolveKotPrint({ thermalHeaderText: "  Spice Hub  ", kotFooterText: "x".repeat(200) });
    expect(r.company_name).toBe("Spice Hub");
    expect(r.footer).toHaveLength(160);
  });

  it("shows every content line and the standard title unless the shop turns them off", () => {
    expect(resolveKotPrint({})).toMatchObject({
      title: "KITCHEN ORDER TICKET", show_order_type: true, show_customer: true, show_waiter: true, show_notes: true, show_printed_at: true,
    });
    const off = resolveKotPrint({ kotShowOrderType: false, kotShowCustomer: false, kotShowWaiter: false, kotShowNotes: false, kotShowPrintedAt: false });
    expect(off).toMatchObject({ show_order_type: false, show_customer: false, show_waiter: false, show_notes: false, show_printed_at: false });
  });

  it("takes a custom title, trimmed and capped, and falls back to the standard one when blank", () => {
    expect(resolveKotPrint({ kotTitle: "  KOT  " }).title).toBe("KOT");
    expect(resolveKotPrint({ kotTitle: "x".repeat(80) }).title).toHaveLength(40);
    expect(resolveKotPrint({ kotTitle: "   " }).title).toBe("KITCHEN ORDER TICKET");
  });
});

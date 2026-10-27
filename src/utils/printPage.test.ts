import { describe, expect, it } from "vitest";
import {
  REGULAR_DOCUMENT_ISOLATION_CSS,
  isRegularDocumentPrint,
  regularPageSize,
  resolveRegularOrientation,
  resolveRegularPaper,
} from "./printPage";

describe("regular paper size", () => {
  it("maps A4, A5 and Letter to CSS size keywords (portrait default)", () => {
    expect(regularPageSize("purchase", "A4")).toBe("A4 portrait");
    expect(regularPageSize("purchase", "A5")).toBe("A5 portrait");
    expect(regularPageSize("purchase", "Letter")).toBe("letter portrait");
  });

  it("falls back to A4 for missing or invalid values", () => {
    for (const v of [undefined, null, "", "80mm", "58mm", "legal", 42, "a4"]) {
      expect(resolveRegularPaper(v)).toBe("A4");
      expect(regularPageSize("invoice", v)).toBe("A4 portrait");
    }
  });
});

describe("regular orientation", () => {
  it("is portrait for built-in templates", () => {
    expect(resolveRegularOrientation("purchase")).toBe("portrait");
    expect(resolveRegularOrientation("invoice", "standard")).toBe("portrait");
  });

  it("keeps landscape for custom designer layouts of legacy-landscape types", () => {
    expect(resolveRegularOrientation("invoice", "designer")).toBe("landscape");
    expect(regularPageSize("quotation", "Letter", "designer")).toBe("letter landscape");
    expect(regularPageSize("delivery_note", "A5", "designer")).toBe("A5 landscape");
    expect(regularPageSize("purchase", "A4", "designer")).toBe("A4 landscape");
  });

  it("keeps portrait for designer layouts of types that were never landscape", () => {
    expect(resolveRegularOrientation("voucher", "designer")).toBe("portrait");
    expect(resolveRegularOrientation("service_invoice", "designer")).toBe("portrait");
    expect(resolveRegularOrientation(null, "designer")).toBe("portrait");
  });
});

describe("regular document detection", () => {
  it("covers invoice-style documents in regular mode only", () => {
    expect(isRegularDocumentPrint("purchase", "regular")).toBe(true);
    expect(isRegularDocumentPrint("invoice", "regular")).toBe(true);
    expect(isRegularDocumentPrint("voucher", "regular")).toBe(true);
  });

  it("excludes thermal, dot-matrix, reports, barcode and unknown", () => {
    expect(isRegularDocumentPrint("purchase", "thermal")).toBe(false);
    expect(isRegularDocumentPrint("invoice", "dot_matrix")).toBe(false);
    expect(isRegularDocumentPrint("barcode", "regular")).toBe(false);
    expect(isRegularDocumentPrint("sales_report", "regular")).toBe(false);
    expect(isRegularDocumentPrint(null, "regular")).toBe(false);
    expect(isRegularDocumentPrint("purchase", undefined)).toBe(false);
  });
});

describe("print isolation css", () => {
  it("removes only app-shell siblings of #print-area from layout", () => {
    expect(REGULAR_DOCUMENT_ISOLATION_CSS).toContain("#root > *:not(#print-area)");
    expect(REGULAR_DOCUMENT_ISOLATION_CSS).toContain("display: none");
    expect(REGULAR_DOCUMENT_ISOLATION_CSS).not.toMatch(/#print-area\s*[,{]/);
  });
});

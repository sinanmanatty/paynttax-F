import { describe, expect, it } from "vitest";
import {
  REGULAR_DOCUMENT_ISOLATION_CSS,
  THERMAL_PAGE_CSS,
  THERMAL_PAGE_SIZE,
  THERMAL_PRINT_FONT_PX,
  THERMAL_RECEIPT_PRINT_CSS,
  isRegularDocumentPrint,
  isThermalDocumentPrint,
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

describe("thermal document detection", () => {
  it("covers invoice-style documents in thermal mode only", () => {
    expect(isThermalDocumentPrint("invoice", "thermal")).toBe(true);
    expect(isThermalDocumentPrint("sales_return", "thermal")).toBe(true);
    expect(isThermalDocumentPrint("service_invoice", "thermal")).toBe(true);
  });

  it("excludes other modes, reports, barcode and unknown", () => {
    expect(isThermalDocumentPrint("invoice", "regular")).toBe(false);
    expect(isThermalDocumentPrint("invoice", "dot_matrix")).toBe(false);
    expect(isThermalDocumentPrint("sales_report", "thermal")).toBe(false);
    expect(isThermalDocumentPrint("barcode", "thermal")).toBe(false);
    expect(isThermalDocumentPrint(null, "thermal")).toBe(false);
    expect(isThermalDocumentPrint("invoice", undefined)).toBe(false);
  });
});

describe("thermal page and receipt css", () => {
  it("page size is the valid keyword auto (the printer's roll decides)", () => {
    expect(THERMAL_PAGE_SIZE).toBe("auto");
  });

  it("receipt fits the paper width and drops the preview-only frame", () => {
    expect(THERMAL_RECEIPT_PRINT_CSS).toContain('#print-area [data-thermal-receipt="root"]');
    expect(THERMAL_RECEIPT_PRINT_CSS).toContain('#print-area [data-thermal-receipt="sheet"]');
    expect(THERMAL_RECEIPT_PRINT_CSS).toMatch(/max-width:\s*100%\s*!important/);
    expect(THERMAL_RECEIPT_PRINT_CSS).toMatch(/min-height:\s*0\s*!important/);
    expect(THERMAL_RECEIPT_PRINT_CSS).toMatch(/padding:\s*0\s*!important/);
  });
});

// Body of the first `<selector> {` rule in the thermal receipt print CSS.
const SHEET = '#print-area [data-thermal-receipt="sheet"]';
const PART = (name: string) => `${SHEET} [data-thermal-part="${name}"]`;
function ruleBody(selector: string): string {
  const css = THERMAL_RECEIPT_PRINT_CSS;
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  return css.slice(open + 1, css.indexOf("}", open));
}

describe("thermal page width (Chrome shrink-to-fit)", () => {
  // index.css: html/body min-width 320px. On a 63.5 mm (240 px) receipt page
  // Chrome lays the print out at 320 px and scales it to 75 %.
  it("lifts the html/body minimum width for thermal prints", () => {
    expect(THERMAL_PAGE_CSS).toMatch(/html,\s*body\s*\{\s*min-width:\s*0\s*!important;?\s*\}/);
  });

  it("hides body-level overlays (portals) that could widen the document", () => {
    expect(ruleBody("body > *:not(#root)")).toMatch(/display:\s*none\s*!important/);
  });
});

describe("thermal receipt print geometry", () => {
  it("fills the page width the driver gives, with 1.5 mm side margins", () => {
    const sheet = ruleBody(SHEET);
    expect(sheet).toMatch(/(^|[^-])width:\s*100%\s*!important/);
    expect(sheet).toMatch(/max-width:\s*100%\s*!important/);
    expect(sheet).toMatch(/margin:\s*0\s*!important/);
    expect(sheet).toMatch(/padding:\s*0 1\.5mm 4mm\s*!important/);
    expect(sheet).toMatch(/min-height:\s*0\s*!important/);
  });

  it("drops the LOGO placeholder box on paper", () => {
    expect(ruleBody(PART("placeholder"))).toMatch(/display:\s*none\s*!important/);
  });
});

describe("thermal receipt print typography", () => {
  it("prints at 11 / 12 / 13 px for small / normal / large", () => {
    expect(THERMAL_PRINT_FONT_PX).toEqual({ small: 11, normal: 12, large: 13 });
    expect(ruleBody(SHEET)).toMatch(/font-size:\s*12px\s*!important/);
    expect(ruleBody(`${SHEET}[data-thermal-font-size="small"]`)).toMatch(/font-size:\s*11px\s*!important/);
    expect(ruleBody(`${SHEET}[data-thermal-font-size="large"]`)).toMatch(/font-size:\s*13px\s*!important/);
  });

  it("replaces the 6-12 px screen sizes with the print size", () => {
    expect(ruleBody(`${SHEET} [class*="text-["]`)).toMatch(/font-size:\s*1em\s*!important/);
  });

  it("makes the store name, document title and grand total larger than body text", () => {
    expect(ruleBody(PART("store"))).toMatch(/font-size:\s*1\.5em\s*!important/);
    expect(ruleBody(PART("title"))).toMatch(/font-size:\s*1\.2em\s*!important/);
    expect(ruleBody(PART("grand-total"))).toMatch(/font-size:\s*1\.3em\s*!important/);
  });

  it("prints only solid black, bold text and black rules", () => {
    expect(ruleBody(SHEET)).toMatch(/(^|[^-])color:\s*#000\s*!important/);
    const all = ruleBody(`${SHEET} *`);
    expect(all).toMatch(/(^|[^-])color:\s*#000\s*!important/);
    expect(all).toMatch(/border-color:\s*#000\s*!important/);
    expect(all).toMatch(/font-weight:\s*700\s*!important/);
    expect(all).toMatch(/font-variant-numeric:\s*tabular-nums/);
    const colors = [...THERMAL_RECEIPT_PRINT_CSS.matchAll(/(?:^|[\s;{])(?:border-)?color:\s*([^;!]+)/g)].map((m) => m[1].trim());
    expect(colors.length).toBeGreaterThan(0);
    expect(new Set(colors)).toEqual(new Set(["#000"]));
  });

  it("keeps rules at least 2 px (one full dot row at 72 dpi)", () => {
    expect(ruleBody(`${SHEET} [class~="border-t"]`)).toMatch(/border-top-width:\s*2px\s*!important/);
    expect(ruleBody(`${SHEET} [class~="border-b"]`)).toMatch(/border-bottom-width:\s*2px\s*!important/);
  });
});

describe("print isolation css", () => {
  it("removes only app-shell siblings of #print-area from layout", () => {
    expect(REGULAR_DOCUMENT_ISOLATION_CSS).toContain("#root > *:not(#print-area)");
    expect(REGULAR_DOCUMENT_ISOLATION_CSS).toContain("display: none");
    expect(REGULAR_DOCUMENT_ISOLATION_CSS).not.toMatch(/#print-area\s*[,{]/);
  });
});

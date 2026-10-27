// Page geometry and print isolation for the REGULAR (A4/A5/Letter) document
// print flow -- the invoice-template pipeline in PrintRenderer. Thermal,
// dot-matrix, barcode, master-list and report prints do not use any of this
// and keep their own page rules in PrintPopupForm.
export type RegularPaper = "A4" | "A5" | "Letter";
export type PageOrientation = "portrait" | "landscape";
/** "designer" = a custom Template Designer layout is the active template. */
export type RegularLayoutKind = "standard" | "designer";

// CSS `size` keywords for each stored paperSize.
const PAPER_CSS_KEYWORD: Record<RegularPaper, string> = {
  A4: "A4",
  A5: "A5",
  Letter: "letter",
};

/** Stored `paperSize` -> a paper the regular flow supports. Anything else
 *  (missing, thermal widths such as "80mm", garbage) falls back to A4, which
 *  is what the app always printed before. */
export function resolveRegularPaper(value: unknown): RegularPaper {
  return value === "A5" || value === "Letter" ? value : "A4";
}

// Everything PrintRenderer sends through the invoice template pipeline.
const REGULAR_DOCUMENT_PRINT_TYPES = new Set([
  "invoice",
  "purchase",
  "sales_return",
  "purchase_return",
  "quotation",
  "sales_order",
  "purchase_order",
  "delivery_note",
  "proforma_invoice",
  "service_invoice",
  "voucher",
]);

// Types that were printed A4 LANDSCAPE before. A custom designer layout for
// one of these keeps landscape (existing layouts may depend on it); the
// built-in Classic/Compact/Modern templates are narrow enough for portrait.
const LEGACY_LANDSCAPE_PRINT_TYPES = new Set([
  "invoice",
  "purchase",
  "sales_return",
  "purchase_return",
  "quotation",
  "sales_order",
  "purchase_order",
  "delivery_note",
  "proforma_invoice",
]);

export function isRegularDocumentPrint(
  printType: string | null | undefined,
  printMode: string | null | undefined,
): boolean {
  return (
    printMode === "regular" &&
    !!printType &&
    REGULAR_DOCUMENT_PRINT_TYPES.has(printType)
  );
}

/** Dot-matrix print of an invoice-pipeline document (PrintRenderer sends the
 *  same document types to DotMatrixPrintPreview when the mode is dot_matrix). */
export function isDotMatrixDocumentPrint(
  printType: string | null | undefined,
  printMode: string | null | undefined,
): boolean {
  return (
    printMode === "dot_matrix" &&
    !!printType &&
    REGULAR_DOCUMENT_PRINT_TYPES.has(printType)
  );
}

export function resolveRegularOrientation(
  printType: string | null | undefined,
  layout: RegularLayoutKind = "standard",
): PageOrientation {
  return layout === "designer" &&
    !!printType &&
    LEGACY_LANDSCAPE_PRINT_TYPES.has(printType)
    ? "landscape"
    : "portrait";
}

/** Value for the `size` descriptor of `@page`. */
export function regularPageSize(
  printType: string | null | undefined,
  paperSize: unknown,
  layout: RegularLayoutKind = "standard",
): string {
  return `${PAPER_CSS_KEYWORD[resolveRegularPaper(paperSize)]} ${resolveRegularOrientation(printType, layout)}`;
}

// Print isolation (shared by the regular A4 and dot-matrix document flows;
// thermal, barcode, reports and master lists do not use it). `visibility: hidden` (used by the shared print CSS) hides
// the app but keeps its layout box, so a tall page behind the print (e.g. the
// Purchase form) still adds blank sheets. The app shell is every direct child
// of #root except the print area, so it is removed from layout for this flow
// only; the print area itself is untouched.
export const REGULAR_DOCUMENT_ISOLATION_CSS =
  "#root > *:not(#print-area) { display: none !important; }";

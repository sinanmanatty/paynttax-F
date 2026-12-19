// Page geometry and print isolation for the REGULAR (A4/A5/Letter) document
// print flow -- the invoice-template pipeline in PrintRenderer -- plus the
// thermal receipt page rules. Dot-matrix, barcode, master-list and report
// prints keep their own page rules in PrintPopupForm.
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

/** Thermal print of an invoice-pipeline document (PrintRenderer sends the
 *  same document types to ThermalReceiptPreview when the mode is thermal). */
export function isThermalDocumentPrint(
  printType: string | null | undefined,
  printMode: string | null | undefined,
): boolean {
  return (
    printMode === "thermal" &&
    !!printType &&
    REGULAR_DOCUMENT_PRINT_TYPES.has(printType)
  );
}

/** `@page size` for thermal printing.
 *
 *  The selected receipt printer's own paper decides the page. Receipt drivers
 *  describe the roll themselves (e.g. Xprinter XP-76C: 63.5 x 3276 mm,
 *  printable width 63.5 mm; 80 mm printers: 72-80 mm wide), and the browser
 *  cannot know that width in advance, so no fixed width is forced here.
 *
 *  The previous value, `${thermalReceiptWidth} auto` (e.g. "80mm auto"), is
 *  not valid CSS: `size` takes `auto` alone or one/two lengths, never a
 *  length plus `auto`. Browsers dropped the whole declaration and silently
 *  fell back to the dialog's default paper (Letter / A4 for PDF). `auto` is
 *  the valid spelling of that same behaviour. */
export const THERMAL_PAGE_SIZE = "auto";

/** Page-width fix for every thermal print.
 *
 *  index.css gives html and body `min-width: 320px` (a phone floor). A receipt
 *  page is narrower than that (XP-76C: 63.5 mm = 240 CSS px), and Chrome
 *  prints a document wider than the page by laying it out at the document
 *  width and scaling everything down to fit: 240 / 320 = 75 %. Measured on
 *  the XP-76C paper before this rule, the receipt came out 55.6 mm wide with
 *  4.5-9 px text and 4 mm of blank paper on each side. */
export const THERMAL_PAGE_CSS = `
          html,
          body {
            min-width: 0 !important;
          }`;

/** Base print text size for the thermal receipt, per the thermalFontSize
 *  setting. The screen sizes (8 / 9 / 10 px) are too small on paper: 12 px is
 *  about 3.2 mm per line, close to a receipt printer's own font. */
export const THERMAL_PRINT_FONT_PX = { small: 11, normal: 12, large: 13 } as const;

const SHEET = '#print-area [data-thermal-receipt="sheet"]';
const PART = (name: string) => `${SHEET} [data-thermal-part="${name}"]`;

/** Print-only geometry and typography for the built-in thermal receipt.
 *  ThermalReceiptPreview marks its wrapper and sheet with
 *  `data-thermal-receipt` and its parts with `data-thermal-part`; the
 *  on-screen preview keeps its design. On paper the receipt
 *  - fills the page the printer driver gives (its printable width, e.g.
 *    XP-76C 63.5 mm) with 1.5 mm side margins, and no body-level overlay
 *    (portal) can make the document wider than the page,
 *  - prints all text at the print size (THERMAL_PRINT_FONT_PX) instead of the
 *    6-9 px screen sizes, with the store name, document title and grand total
 *    larger,
 *  - prints solid black, bold text and black rules at least 2 px (0.53 mm,
 *    one full dot row at 72 dpi): grey text and light 1 px dotted lines are
 *    dithered away or faint on a monochrome 160 x 72 dpi head,
 *  - uses Arial, whose digits are equal width, so quantities and amounts line
 *    up,
 *  - drops the preview's large vertical gaps, its 760 px (about 201 mm)
 *    minimum height and the LOGO placeholder box, so a short sale does not
 *    feed blank paper. */
export const THERMAL_RECEIPT_PRINT_CSS = `
          body > *:not(#root) {
            display: none !important;
          }

          #print-area [data-thermal-receipt="root"] {
            display: block !important;
            padding: 0 !important;
            background: none !important;
          }

          #print-area [data-thermal-custom="sheet"] {
            width: 100% !important;
            margin: 0 !important;
            padding-left: 0 !important;
            padding-right: 0 !important;
            box-shadow: none !important;
            background: #fff !important;
          }

          #print-area [data-thermal-custom="sheet"] * {
            color: #000 !important;
            border-color: #000 !important;
            font-variant-numeric: tabular-nums;
          }

          #print-area [data-thermal-custom="sheet"] [class~="border-t"] {
            border-top-width: 2px !important;
          }

          #print-area [data-thermal-custom="sheet"] [class~="border-b"] {
            border-bottom-width: 2px !important;
          }

          ${SHEET} {
            width: 100% !important;
            max-width: 100% !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 1.5mm 4mm !important;
            box-shadow: none !important;
            background: #fff !important;
            color: #000 !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: ${THERMAL_PRINT_FONT_PX.normal}px !important;
            font-weight: 700 !important;
            line-height: 1.3 !important;
          }

          ${SHEET}[data-thermal-font-size="small"] {
            font-size: ${THERMAL_PRINT_FONT_PX.small}px !important;
          }

          ${SHEET}[data-thermal-font-size="large"] {
            font-size: ${THERMAL_PRINT_FONT_PX.large}px !important;
          }

          ${SHEET} * {
            color: #000 !important;
            border-color: #000 !important;
            background: transparent !important;
            font-weight: 700 !important;
            font-variant-numeric: tabular-nums;
          }

          ${SHEET} [class*="text-["] {
            font-size: 1em !important;
          }

          ${SHEET} [class*="space-y-"] > * {
            margin-block: 0 !important;
          }

          ${SHEET} [class*="space-y-"] > * + * {
            margin-top: 0.5mm !important;
          }

          ${SHEET} [class~="border-t"] {
            border-top-width: 2px !important;
          }

          ${SHEET} [class~="border-b"] {
            border-bottom-width: 2px !important;
          }

          ${PART("placeholder")} {
            display: none !important;
          }

          ${PART("store")} {
            font-size: 1.5em !important;
            line-height: 1.15 !important;
          }

          ${PART("subtitle")} {
            font-size: 1.1em !important;
            margin-top: 0.5mm !important;
          }

          ${PART("company")} {
            margin-top: 0.5mm !important;
          }

          ${PART("rule")} {
            margin: 1.5mm 0 !important;
          }

          ${PART("title")} {
            font-size: 1.2em !important;
            text-transform: uppercase;
            letter-spacing: 0.05em;
          }

          ${PART("meta")} {
            margin-top: 1mm !important;
          }

          ${PART("items-caption")} {
            font-size: 0.9em !important;
            margin-bottom: 0.5mm !important;
          }

          ${PART("items")} th,
          ${PART("items")} td {
            padding: 0.4mm 0.5mm !important;
          }

          ${PART("items")} th:first-child,
          ${PART("items")} td:first-child {
            padding-left: 0 !important;
          }

          ${PART("items")} th:last-child,
          ${PART("items")} td:last-child {
            padding-right: 0 !important;
          }

          ${PART("items")} tbody tr {
            border-bottom-width: 0 !important;
          }

          ${PART("totals")} {
            padding-top: 1mm !important;
          }

          ${PART("grand-total")} {
            font-size: 1.3em !important;
            margin-top: 0.8mm !important;
            padding-top: 0.8mm !important;
          }

          ${PART("footer")} {
            margin-top: 3mm !important;
          }`;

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

// Print isolation (shared by the regular A4, dot-matrix and thermal document
// flows; barcode, reports and master lists do not use it). `visibility: hidden` (used by the shared print CSS) hides
// the app but keeps its layout box, so a tall page behind the print (e.g. the
// Purchase form) still adds blank sheets. The app shell is every direct child
// of #root except the print area, so it is removed from layout for this flow
// only; the print area itself is untouched.
export const REGULAR_DOCUMENT_ISOLATION_CSS =
  "#root > *:not(#print-area) { display: none !important; }";

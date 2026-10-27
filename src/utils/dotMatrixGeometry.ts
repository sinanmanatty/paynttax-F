// Dot-matrix coordinate system, shared by the Designer and the print output.
//
// Saved template layout (never migrated):
//   - field x / y        : PERCENT of the paper width / height
//   - field width        : px, measured on the Designer canvas
//   - pageSettings.offsetX / offsetY : px on the Designer canvas
//   - pageSettings.paperWidth / paperHeight : cm
//
// The Designer canvas draws the paper at DOT_MATRIX_DESIGNER_PX_PER_CM px per
// cm (100% zoom), so a Designer px is 1/36 cm of paper. Printing used to size
// the page box with the same 36 px/cm while the @page sheet is real cm
// (96 / 2.54 = 37.8 px/cm): the percent positions were resolved against a box
// ~4.7% smaller than the sheet and the px widths were ~4.7% narrower than
// designed. Print now sizes the box in cm and converts the saved px values
// with the Designer's own scale, so what the Designer shows is what prints.
export const DOT_MATRIX_DESIGNER_PX_PER_CM = 36;

export const DEFAULT_DOT_MATRIX_PAPER_CM = { width: 24.2, height: 28 } as const;

// A dot-matrix form outside this range is a typo / corrupt value, not paper.
const MIN_PAPER_CM = 5;
const MAX_PAPER_CM = 100;

function validCm(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(n) && n >= MIN_PAPER_CM && n <= MAX_PAPER_CM ? n : null;
}

/** Paper size in cm from a saved template's pageSettings. Each dimension
 *  falls back to the long-standing 24.2 x 28 cm default when missing or
 *  invalid, independently. */
export function resolveDotMatrixPaper(
  pageSettings?: { paperWidth?: unknown; paperHeight?: unknown } | null,
): { width: number; height: number } {
  return {
    width: validCm(pageSettings?.paperWidth) ?? DEFAULT_DOT_MATRIX_PAPER_CM.width,
    height: validCm(pageSettings?.paperHeight) ?? DEFAULT_DOT_MATRIX_PAPER_CM.height,
  };
}

const cm = (value: number) => `${Number(value.toFixed(3))}cm`;

/** CSS length in cm for a dimension of the paper. */
export const paperCm = cm;

/** Value for `@page { size }`. Default paper yields "24.2cm 28cm". */
export function dotMatrixPageSize(
  pageSettings?: { paperWidth?: unknown; paperHeight?: unknown } | null,
): string {
  const paper = resolveDotMatrixPaper(pageSettings);
  return `${cm(paper.width)} ${cm(paper.height)}`;
}

/** A saved Designer px value (field width, print offset) as a physical CSS
 *  length. Undefined for a non-finite value so the caller can omit the style. */
export function designerPxToCss(px: unknown): string | undefined {
  const n = typeof px === "number" ? px : Number(px);
  return Number.isFinite(n) ? cm(n / DOT_MATRIX_DESIGNER_PX_PER_CM) : undefined;
}

// ---- Designer view scale -------------------------------------------------
// The Designer canvas is drawn at `zoom` percent. Every stored measurement
// (percent x / y, px widths, px print offset) is independent of zoom: zoom only
// scales how it is DRAWN. Percent positions scale with the canvas on their own;
// px measurements are scaled here so both stay consistent at any zoom.
// At 100% zoom these return the stored value unchanged.

/** Stored Designer px -> px drawn at the given zoom percent. */
export function designerPxAtZoom(px: unknown, zoom: number): number {
  const n = typeof px === "number" ? px : Number(px);
  return Number.isFinite(n) ? n * (zoom / 100) : 0;
}

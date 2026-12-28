import { resolveDotMatrixPaper } from "./dotMatrixGeometry";

/**
 * Multipage planning for dot-matrix item rows (E3).
 *
 * Saved layouts stay as they are: every field keeps its stored x / y percent
 * of the paper. Item columns flow downward from their own y; the first
 * non-item field BELOW the item area (totals, amount in words, signatures...)
 * is the floor the rows must not reach. When the rows do not fit above it the
 * item rows are split over several identical sheets: header fields repeat on
 * every sheet, everything at or below the item area prints on the last sheet
 * only. Nothing is resized or rewritten.
 */
export const DOT_MATRIX_ITEM_FIELD_IDS = ["sl", "description", "qty", "rate", "amount"];

const CSS_PX_PER_CM = 96 / 2.54;
/** Matches the preview's `min-h-[18px]` item row. */
const MIN_ROW_PX = 18;
/** Tailwind preflight's line-height, inherited by the rows. */
const LINE_HEIGHT = 1.5;

export type PlanField = { id: string; y: number };

export type DotMatrixPagePlan =
  | { status: "single"; pageCount: 1; capacity: number | null }
  | {
      status: "paged";
      pageCount: number;
      /** Item rows per sheet (all sheets but the last are full). */
      capacity: number;
      /** Ids printed on the last sheet only. */
      footerFieldIds: Set<string>;
    }
  | { status: "incompatible"; pageCount: 1; reason: string };

export const isDotMatrixItemField = (id: string) => DOT_MATRIX_ITEM_FIELD_IDS.includes(id);

/** Rendered height of one item row, in CSS px. */
export function dotMatrixRowHeightPx(fontPx: number): number {
  const font = Number.isFinite(fontPx) && fontPx > 0 ? fontPx : 11;
  return Math.max(MIN_ROW_PX, font * LINE_HEIGHT);
}

export function planDotMatrixPages(input: {
  fields: PlanField[];
  itemCount: number;
  paperHeightCm?: unknown;
  fontPx?: number;
  /** Vouchers / notes: ledger lines, not products. Never paginated here. */
  ledgerDocument?: boolean;
  /** Printed rows the tallest item takes (IMEI / serial / warranty lines under its name). */
  rowsPerItem?: number;
}): DotMatrixPagePlan {
  const { fields, itemCount } = input;
  const itemCols = fields.filter((f) => isDotMatrixItemField(f.id));
  if (input.ledgerDocument || itemCols.length === 0 || itemCount <= 0) {
    return { status: "single", pageCount: 1, capacity: null };
  }

  const pageHeightPx =
    resolveDotMatrixPaper({ paperHeight: input.paperHeightCm }).height * CSS_PX_PER_CM;
  const rowPx = dotMatrixRowHeightPx(input.fontPx ?? 11) * Math.max(1, input.rowsPerItem ?? 1);
  const toPx = (y: number) => (y / 100) * pageHeightPx;

  const itemTopPct = Math.min(...itemCols.map((f) => f.y));
  // Non-item fields strictly below the item area start are the floor and are
  // "footer" fields; anything at or above it is a header and repeats.
  const footer = fields.filter((f) => !isDotMatrixItemField(f.id) && f.y > itemTopPct);
  const floorPx = footer.length ? Math.min(...footer.map((f) => toPx(f.y))) : pageHeightPx;

  // Every column starts at its own y, so the lowest start decides.
  const lowestColPx = Math.max(...itemCols.map((f) => toPx(f.y)));
  const capacity = Math.floor((floorPx - lowestColPx) / rowPx);

  if (itemCount <= capacity) return { status: "single", pageCount: 1, capacity };
  if (capacity < 1) {
    return {
      status: "incompatible",
      pageCount: 1,
      reason: "No room for even one item row above the fields below the item area.",
    };
  }
  return {
    status: "paged",
    pageCount: Math.ceil(itemCount / capacity),
    capacity,
    footerFieldIds: new Set(footer.map((f) => f.id)),
  };
}

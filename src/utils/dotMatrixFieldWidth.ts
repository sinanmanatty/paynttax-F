import { DOT_MATRIX_DESIGNER_PX_PER_CM } from "./dotMatrixGeometry";

/**
 * Advisory only: estimates whether a field's saved width can show a
 * realistically formatted value at the template font size. It never changes
 * a width, never blocks Save, and is an estimate, not a guarantee.
 */
type Kind = "date" | "money" | "number" | "taxId";

const FIELD_KIND: Record<string, Kind> = {
  date: "date",
  "due-date": "date",
  rate: "money",
  amount: "money",
  "sub-total": "money",
  discount: "money",
  "grand-total": "money",
  "tax-amount": "money",
  adjustment: "money",
  invoice: "number",
  "customer-tax-id": "taxId",
  "company-trn": "taxId",
};

/** Example the estimate is based on, and the character count it implies. */
const KIND_SAMPLE: Record<Kind, string> = {
  date: "2026-09-30",
  money: "INR 999,999.99",
  number: "INV-2026-00123",
  taxId: "GSTIN: 29ABCDE1234F1Z5",
};

/** Glyph advance of the monospace print font, as a fraction of its size. */
const MONO_ADVANCE = 0.6;
/** Horizontal padding of a printed field (px-1 on each side). */
const FIELD_PADDING_PX = 8;
/** One Designer px prints as this many CSS px (36 designer px = 1 cm). */
const CSS_PX_PER_DESIGNER_PX = 96 / 2.54 / DOT_MATRIX_DESIGNER_PX_PER_CM;

export type WidthAdvisory = {
  message: string;
  /** Suggested minimum width in Designer px (rounded up to 5). */
  suggestedWidth: number;
};

export function fieldWidthAdvisory(
  fieldId: string,
  widthPx: number,
  fontPx: number,
): WidthAdvisory | null {
  const kind = FIELD_KIND[fieldId];
  if (!kind || !Number.isFinite(widthPx) || !Number.isFinite(fontPx) || fontPx <= 0) {
    return null;
  }
  const sample = KIND_SAMPLE[kind];
  const neededCss = sample.length * MONO_ADVANCE * fontPx + FIELD_PADDING_PX;
  const availableCss = widthPx * CSS_PX_PER_DESIGNER_PX;
  if (availableCss >= neededCss) return null;

  const suggestedWidth = Math.ceil(neededCss / CSS_PX_PER_DESIGNER_PX / 5) * 5;
  return {
    suggestedWidth,
    message: `Field may clip. A value like "${sample}" needs about ${suggestedWidth} px at ${fontPx}px font. Consider increasing width (estimate only).`,
  };
}

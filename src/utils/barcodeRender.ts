import JsBarcode from "jsbarcode";

// Phase 3 (2026-09-07): replaces utils/barcode.ts's own Code39/Code128/EAN13
// encoders + code39ToSvgPath for RENDERING -- jsbarcode is a battle-tested,
// widely-scanned-in-production library, safer for cheap thermal/handheld
// hardware than a from-scratch encoder. utils/barcode.ts's
// getEan13DisplayValue/isValidEAN13 (check-digit math, not rendering) are
// untouched and still in use -- this file only replaces the "draw the
// bars" half.
export type BarcodeRenderOptions = {
  /** Maps to jsbarcode's `width` (px per narrow module). */
  moduleWidth?: number;
  /** Maps to jsbarcode's `height` (bar height in px). */
  barHeight?: number;
};

const FORMAT_BY_TYPE: Record<string, string> = {
  code128: "CODE128",
  ean13: "EAN13",
};

/** Same barcode_type -> symbology dispatch utils/barcode.ts's encodeBarcode
 * used, defaulting to Code 39 for unknown/missing types so existing
 * products without an explicit type keep rendering the same symbology as
 * before this swap. */
export function resolveJsBarcodeFormat(barcodeType?: string | null): string {
  const type = (barcodeType || "").toLowerCase();
  return FORMAT_BY_TYPE[type] ?? "CODE39";
}

// 203 DPI thermal heads (the standard resolution for cheap label printers)
// print at ~8 dots/mm -- margin:0 and flat:true keep jsbarcode from adding
// its own rounded-corner joins/default quiet-zone padding around the bars,
// leaving quiet-zone control entirely to the label layout (labelWidth/
// moduleWidth in barcodeDesignerTypes.ts) instead of double-padding.
// displayValue is always false: every call site here renders its own
// human-readable text node underneath (using getEan13DisplayValue for
// EAN13, the raw value otherwise), so jsbarcode must not draw its own.
const JSBARCODE_BASE_OPTIONS = {
  displayValue: false,
  margin: 0,
  flat: true,
} as const;

/**
 * Renders `value` into an already-mounted (or detached, for offscreen use)
 * <svg> element via jsbarcode, then normalizes the result into a
 * responsive viewBox (0 0 width height) so callers can style the svg
 * width:100%/height:auto exactly like the old fixed d/totalWidth path did.
 * Returns the rendered pixel {width, height}, or null when nothing could
 * be rendered (empty value, or a value invalid for the resolved format --
 * e.g. non-digit/too-short input for EAN13) -- same "no barcode" signal
 * encodeBarcode()===null used to give callers.
 */
export function renderBarcodeIntoSvg(
  svgEl: SVGSVGElement,
  value: string,
  barcodeType: string | null | undefined,
  { moduleWidth = 2, barHeight = 48 }: BarcodeRenderOptions = {},
): { width: number; height: number } | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    svgEl.innerHTML = "";
    return null;
  }

  try {
    JsBarcode(svgEl, trimmed, {
      ...JSBARCODE_BASE_OPTIONS,
      format: resolveJsBarcodeFormat(barcodeType),
      width: moduleWidth,
      height: barHeight,
    });
  } catch {
    // Invalid value for the chosen format (e.g. EAN13 needs 12-13 digits) --
    // jsbarcode throws rather than returning null, so this codebase's own
    // "no barcode" fallback branch is preserved here.
    svgEl.innerHTML = "";
    return null;
  }

  // jsbarcode sets these attributes to a unit-suffixed string in some
  // versions/configs (e.g. "152px", not "152") -- Number("152px") is NaN,
  // which silently fell through to the `|| 0` fallback below and made
  // every rendered barcode's viewBox 3rd value 0 (viewBox="0 0 0 40"),
  // squashing the whole horizontal coordinate space to nothing. Bars were
  // geometrically correct (real <rect> children, correct x/width) but
  // rendered at zero scale -- invisible, no thrown error, nothing in the
  // console. parseFloat reads the leading numeric portion regardless of a
  // trailing unit, so "152px" and "152" both parse to 152.
  const width = parseFloat(svgEl.getAttribute("width") || "") || 0;
  const height = parseFloat(svgEl.getAttribute("height") || "") || barHeight;
  svgEl.setAttribute("viewBox", `0 0 ${width} ${height}`);
  return { width, height };
}

/**
 * Same rendering, but into a detached (never-mounted) <svg> and serialized
 * back out as markup -- for a caller building a full SVG document as a
 * string (e.g. zipBarcodeLabels.ts's bulk PNG export), which has no live
 * DOM node of its own to hand jsbarcode.
 */
export function renderBarcodeToMarkup(
  value: string,
  barcodeType: string | null | undefined,
  options: BarcodeRenderOptions = {},
): { markup: string; width: number; height: number } | null {
  if (typeof document === "undefined") return null;
  const svgEl = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg",
  ) as unknown as SVGSVGElement;
  const dims = renderBarcodeIntoSvg(svgEl, value, barcodeType, options);
  if (!dims) return null;
  return { markup: svgEl.innerHTML, width: dims.width, height: dims.height };
}

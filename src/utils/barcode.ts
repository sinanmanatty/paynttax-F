// DEPRECATED (Phase 3, 2026-09-07): the rendering half of this file --
// BarcodeElement, encodeCode39, encodeCode128, encodeEAN13, encodeBarcode,
// code39ToSvgPath/elementsToSvgPath -- has no remaining call sites.
// Rendering now goes through jsbarcode via utils/barcodeRender.ts
// (renderBarcodeIntoSvg for a live/detached <svg>, renderBarcodeToMarkup
// for serialized markup) -- see BarcodePrintForm.tsx, BarcodeDesignLabel.tsx,
// zipBarcodeLabels.ts. Left in place rather than deleted only as a
// reference/rollback point; do not add new call sites against the
// functions below.
//
// getEan13DisplayValue() and isValidEAN13() below are NOT deprecated --
// they are check-digit math (what a corrected EAN-13 value or a
// well-formed EAN-13 looks like), independent of which library draws the
// bars, and getEan13DisplayValue is still actively used by all three
// render call sites above for the human-readable text under the bars.

// Self-contained Code 39 (Code 3 of 9) encoder — no external dependency.
// Code 39: each character is 9 elements (5 bars, 4 spaces), 3 of them wide.
// The pattern table below is the canonical run-length encoding: each element is
// "0" (narrow) or "1" (wide), written as 1 char (narrow) or 2 identical chars
// (wide), alternating bar/space and starting with a bar.
const CODE39_PATTERNS: Record<string, string> = {
  "0": "101001101101",
  "1": "110100101011",
  "2": "101100101011",
  "3": "110110010101",
  "4": "101001101011",
  "5": "110100110101",
  "6": "101100110101",
  "7": "101001011011",
  "8": "110100101101",
  "9": "101100101101",
  A: "110101001011",
  B: "101101001011",
  C: "110110100101",
  D: "101011001011",
  E: "110101100101",
  F: "101101100101",
  G: "101010011011",
  H: "110101001101",
  I: "101101001101",
  J: "101011001101",
  K: "110101010011",
  L: "101101010011",
  M: "110110101001",
  N: "101011010011",
  O: "110101101001",
  P: "101101101001",
  Q: "101010110011",
  R: "110101011001",
  S: "101101011001",
  T: "101011011001",
  U: "110010101011",
  V: "100110101011",
  W: "110011010101",
  X: "100101101011",
  Y: "110010110101",
  Z: "100110110101",
  "-": "100101011011",
  ".": "110010101101",
  " ": "100110101101",
  "*": "100101101101",
  $: "100100100101",
  "/": "100100101001",
  "+": "100101001001",
  "%": "101001001001",
};

const NARROW = 1;
const WIDE = 2;

export type BarcodeElement = {
  /** true = bar, false = space */
  bar: boolean;
  /** element width in modules (1 = narrow, 2 = wide) */
  width: number;
};

// Decode a run-length encoded pattern into alternating bar/space elements.
function patternToElements(pattern: string): BarcodeElement[] {
  const elements: BarcodeElement[] = [];
  let index = 0;
  let bar = true;
  while (index < pattern.length) {
    const current = pattern[index];
    let width = NARROW;
    if (pattern[index + 1] === current) {
      width = WIDE;
      index += 2;
    } else {
      index += 1;
    }
    elements.push({ bar, width });
    bar = !bar;
  }
  return elements;
}

/**
 * Encode text as Code 39 bar/space elements (including start/stop "*").
 * Unsupported characters are dropped; text is uppercased first.
 * Returns null when nothing encodable remains.
 */
export function encodeCode39(input: string): BarcodeElement[] | null {
  const sanitized = String(input ?? "")
    .toUpperCase()
    .split("")
    .filter((char) => CODE39_PATTERNS[char])
    .join("");

  if (!sanitized) return null;

  const symbols = `*${sanitized}*`;
  const elements: BarcodeElement[] = [];

  symbols.split("").forEach((char, charIndex) => {
    const charElements = patternToElements(CODE39_PATTERNS[char]);
    if (charIndex > 0) {
      // Inter-character gap (a narrow space) separates each symbol.
      elements.push({ bar: false, width: NARROW });
    }
    elements.push(...charElements);
  });

  return elements;
}

/**
 * Serialize the encoded elements to an SVG path "d" string ready to render in a
 * <path> with fill="currentColor" (draws only the bars). Module width controls
 * scale; height is the bar height in px.
 */
export function code39ToSvgPath(
  elements: BarcodeElement[],
  moduleWidth = 2,
  barHeight = 48,
): { d: string; totalWidth: number } {
  let x = 0;
  let d = "";
  for (const element of elements) {
    if (element.bar) {
      const w = element.width * moduleWidth;
      d += `M${x} 0 h${w} v${barHeight} h-${w} Z `;
    }
    x += element.width * moduleWidth;
  }
  return { d, totalWidth: x };
}

// Generic alias — this function doesn't actually care which symbology
// produced the elements (Code39, Code128, EAN13 all use it). Kept
// `code39ToSvgPath` too since existing call sites already import that name.
export const elementsToSvgPath = code39ToSvgPath;

// ─── Code 128 (Subset B) ────────────────────────────────────────────────────
// Subset B covers ASCII 32 ('space') through 126 ('~') — plain letters,
// digits, and punctuation, which covers normal product barcode values.
// Subsets A (control chars) and C (digit-pair compaction) and the
// FNC1-4/SHIFT function codes are intentionally not implemented — not
// needed for typical ERP product barcodes, and adding them means in-band
// code-set-switching logic that isn't worth the complexity here.
//
// The pattern table below (values 0-102, each 6 run-length widths summing
// to 11 modules) plus the START-B ([2,1,1,2,1,4]) and STOP
// ([2,3,3,1,1,1,2], 13 modules) patterns were extracted from a reference
// Code128 encoder's own SVG output (not hand-transcribed from a spec) and
// round-trip verified: every pattern below was re-encoded, rasterized, and
// decoded back to the exact original input with an independent decoder
// before being committed here.
const CODE128_START_B: number[] = [2, 1, 1, 2, 1, 4];
const CODE128_STOP: number[] = [2, 3, 3, 1, 1, 1, 2];
const CODE128_PATTERNS: number[][] = [
  [2, 1, 2, 2, 2, 2], [2, 2, 2, 1, 2, 2], [2, 2, 2, 2, 2, 1], [1, 2, 1, 2, 2, 3],
  [1, 2, 1, 3, 2, 2], [1, 3, 1, 2, 2, 2], [1, 2, 2, 2, 1, 3], [1, 2, 2, 3, 1, 2],
  [1, 3, 2, 2, 1, 2], [2, 2, 1, 2, 1, 3], [2, 2, 1, 3, 1, 2], [2, 3, 1, 2, 1, 2],
  [1, 1, 2, 2, 3, 2], [1, 2, 2, 1, 3, 2], [1, 2, 2, 2, 3, 1], [1, 1, 3, 2, 2, 2],
  [1, 2, 3, 1, 2, 2], [1, 2, 3, 2, 2, 1], [2, 2, 3, 2, 1, 1], [2, 2, 1, 1, 3, 2],
  [2, 2, 1, 2, 3, 1], [2, 1, 3, 2, 1, 2], [2, 2, 3, 1, 1, 2], [3, 1, 2, 1, 3, 1],
  [3, 1, 1, 2, 2, 2], [3, 2, 1, 1, 2, 2], [3, 2, 1, 2, 2, 1], [3, 1, 2, 2, 1, 2],
  [3, 2, 2, 1, 1, 2], [3, 2, 2, 2, 1, 1], [2, 1, 2, 1, 2, 3], [2, 1, 2, 3, 2, 1],
  [2, 3, 2, 1, 2, 1], [1, 1, 1, 3, 2, 3], [1, 3, 1, 1, 2, 3], [1, 3, 1, 3, 2, 1],
  [1, 1, 2, 3, 1, 3], [1, 3, 2, 1, 1, 3], [1, 3, 2, 3, 1, 1], [2, 1, 1, 3, 1, 3],
  [2, 3, 1, 1, 1, 3], [2, 3, 1, 3, 1, 1], [1, 1, 2, 1, 3, 3], [1, 1, 2, 3, 3, 1],
  [1, 3, 2, 1, 3, 1], [1, 1, 3, 1, 2, 3], [1, 1, 3, 3, 2, 1], [1, 3, 3, 1, 2, 1],
  [3, 1, 3, 1, 2, 1], [2, 1, 1, 3, 3, 1], [2, 3, 1, 1, 3, 1], [2, 1, 3, 1, 1, 3],
  [2, 1, 3, 3, 1, 1], [2, 1, 3, 1, 3, 1], [3, 1, 1, 1, 2, 3], [3, 1, 1, 3, 2, 1],
  [3, 3, 1, 1, 2, 1], [3, 1, 2, 1, 1, 3], [3, 1, 2, 3, 1, 1], [3, 3, 2, 1, 1, 1],
  [3, 1, 4, 1, 1, 1], [2, 2, 1, 4, 1, 1], [4, 3, 1, 1, 1, 1], [1, 1, 1, 2, 2, 4],
  [1, 1, 1, 4, 2, 2], [1, 2, 1, 1, 2, 4], [1, 2, 1, 4, 2, 1], [1, 4, 1, 1, 2, 2],
  [1, 4, 1, 2, 2, 1], [1, 1, 2, 2, 1, 4], [1, 1, 2, 4, 1, 2], [1, 2, 2, 1, 1, 4],
  [1, 2, 2, 4, 1, 1], [1, 4, 2, 1, 1, 2], [1, 4, 2, 2, 1, 1], [2, 4, 1, 2, 1, 1],
  [2, 2, 1, 1, 1, 4], [4, 1, 3, 1, 1, 1], [2, 4, 1, 1, 1, 2], [1, 3, 4, 1, 1, 1],
  [1, 1, 1, 2, 4, 2], [1, 2, 1, 1, 4, 2], [1, 2, 1, 2, 4, 1], [1, 1, 4, 2, 1, 2],
  [1, 2, 4, 1, 1, 2], [1, 2, 4, 2, 1, 1], [4, 1, 1, 2, 1, 2], [4, 2, 1, 1, 1, 2],
  [4, 2, 1, 2, 1, 1], [2, 1, 2, 1, 4, 1], [2, 1, 4, 1, 2, 1], [4, 1, 2, 1, 2, 1],
  [1, 1, 1, 1, 4, 3], [1, 1, 1, 3, 4, 1], [1, 3, 1, 1, 4, 1], [1, 1, 4, 1, 1, 3],
  [1, 1, 4, 3, 1, 1], [4, 1, 1, 1, 1, 3], [4, 1, 1, 3, 1, 1], [1, 1, 3, 1, 4, 1],
  [1, 1, 4, 1, 3, 1], [3, 1, 1, 1, 4, 1], [4, 1, 1, 1, 3, 1],
];

/**
 * Encode text as Code 128 Subset B bar/space elements (including
 * START B/checksum/STOP). Characters outside ASCII 32-126 are dropped
 * (same "sanitize, don't hard-fail" convention as encodeCode39 above, and
 * documented as such in the barcode_type selector). Returns null when
 * nothing encodable remains.
 */
export function encodeCode128(input: string): BarcodeElement[] | null {
  const sanitized = String(input ?? "")
    .split("")
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 32 && code <= 126;
    });

  if (sanitized.length === 0) return null;

  const values = sanitized.map((char) => char.charCodeAt(0) - 32);

  let checksum = 104; // START B value
  values.forEach((value, index) => {
    checksum += value * (index + 1);
  });
  checksum %= 103;

  const symbolPatterns: number[][] = [
    CODE128_START_B,
    ...values.map((value) => CODE128_PATTERNS[value]),
    CODE128_PATTERNS[checksum],
    CODE128_STOP,
  ];

  const elements: BarcodeElement[] = [];
  let isBar = true;
  for (const pattern of symbolPatterns) {
    for (const width of pattern) {
      elements.push({ bar: isBar, width });
      isBar = !isBar;
    }
  }
  return elements;
}

// ─── EAN-13 ─────────────────────────────────────────────────────────────────
// Standard tables: L (odd parity, left-hand digits 2-7), G (even parity,
// left-hand digits 2-7), R (right-hand digits 8-13), and the parity pattern
// selecting L/G per left-hand digit based on the implicit first digit.
// Round-trip verified the same way as the Code 128 table above.
const EAN13_L: Record<string, string> = {
  "0": "0001101", "1": "0011001", "2": "0010011", "3": "0111101", "4": "0100011",
  "5": "0110001", "6": "0101111", "7": "0111011", "8": "0110111", "9": "0001011",
};
const EAN13_G: Record<string, string> = {
  "0": "0100111", "1": "0110011", "2": "0011011", "3": "0100001", "4": "0011101",
  "5": "0111001", "6": "0000101", "7": "0010001", "8": "0001001", "9": "0010111",
};
const EAN13_R: Record<string, string> = {
  "0": "1110010", "1": "1100110", "2": "1101100", "3": "1000010", "4": "1011100",
  "5": "1001110", "6": "1010000", "7": "1000100", "8": "1001000", "9": "1110100",
};
const EAN13_PARITY: Record<string, string> = {
  "0": "LLLLLL", "1": "LLGLGG", "2": "LLGGLG", "3": "LLGGGL", "4": "LGLLGG",
  "5": "LGGLLG", "6": "LGGGLL", "7": "LGLGLG", "8": "LGLGGL", "9": "LGGLGL",
};

function ean13CheckDigit(twelveDigits: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(twelveDigits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return String((10 - (sum % 10)) % 10);
}

/**
 * Checks whether `value` is a mathematically well-formed EAN-13: exactly 13
 * digits, and the 13th digit matches the check digit computed from the
 * first 12. This is a MATH check only — it does NOT verify the value is an
 * officially GS1-assigned GTIN (real assignment requires a registered GS1
 * prefix/company code, which this codebase has no way to verify). Use this
 * to flag "this isn't a validly-formed EAN-13" (e.g. wrong length, typo'd
 * check digit) — never present a pass here as proof of legitimate GS1
 * registration.
 */
export function isValidEAN13(value: string): boolean {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length !== 13) return false;
  return ean13CheckDigit(digits.slice(0, 12)) === digits[12];
}

/**
 * Encode a barcode value as EAN-13 bar/space elements. Non-digit characters
 * are stripped first. Needs at least 12 digits; the 13th (check) digit is
 * always computed here rather than trusted from input — so a stored value
 * with an already-wrong check digit still renders as a *scannable* EAN-13
 * (using the first 12 digits), instead of silently producing a barcode that
 * looks right but fails at the register. Returns null under 12 digits.
 */
/**
 * D3 fix: the corrected 13-digit string (12 input digits + freshly computed
 * check digit) that encodeEAN13 actually encodes into bars. Previously this
 * value was computed inside encodeEAN13 and discarded — render paths
 * (BarcodeDesignLabel.tsx, zipBarcodeLabels.ts) printed the raw, unmodified
 * stored value as the human-readable text underneath the bars. If a
 * product's stored barcode had a stale/wrong 13th digit, the printed
 * digits would not match what a scanner reads from the bars. Callers that
 * render human-readable EAN-13 text should use this instead of the raw
 * value. Returns null under the same condition as encodeEAN13 (fewer than
 * 12 digits).
 */
export function getEan13DisplayValue(input: string): string | null {
  const digits = String(input ?? "").replace(/\D/g, "");
  if (digits.length < 12) return null;
  const twelve = digits.slice(0, 12);
  return twelve + ean13CheckDigit(twelve);
}

export function encodeEAN13(input: string): BarcodeElement[] | null {
  const digits = String(input ?? "").replace(/\D/g, "");
  if (digits.length < 12) return null;

  const twelve = digits.slice(0, 12);
  const full = twelve + ean13CheckDigit(twelve);

  const parity = EAN13_PARITY[full[0]];
  const left = full.slice(1, 7);
  const right = full.slice(7, 13);

  let bits = "101"; // start guard
  for (let i = 0; i < 6; i++) {
    const table = parity[i] === "L" ? EAN13_L : EAN13_G;
    bits += table[left[i]];
  }
  bits += "01010"; // middle guard
  for (let i = 0; i < 6; i++) {
    bits += EAN13_R[right[i]];
  }
  bits += "101"; // end guard

  const elements: BarcodeElement[] = [];
  for (const bit of bits) {
    elements.push({ bar: bit === "1", width: 1 });
  }
  return elements;
}

/**
 * Single entry point every renderer should call instead of encodeCode39
 * directly — dispatches on the product's barcode_type. Unknown/missing
 * type falls back to Code 39 (this codebase's original default), so
 * existing products without an explicit type keep rendering exactly as
 * before.
 */
export function encodeBarcode(
  value: string,
  barcodeType?: string | null,
): BarcodeElement[] | null {
  const type = (barcodeType || "").toLowerCase();
  if (type === "code128") return encodeCode128(value);
  if (type === "ean13") return encodeEAN13(value);
  return encodeCode39(value);
}

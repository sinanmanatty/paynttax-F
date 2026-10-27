import { describe, expect, it } from "vitest";
import {
  DEFAULT_DOT_MATRIX_PAPER_CM,
  DOT_MATRIX_DESIGNER_PX_PER_CM,
  designerPxAtZoom,
  designerPxToCss,
  dotMatrixPageSize,
  paperCm,
  resolveDotMatrixPaper,
} from "./dotMatrixGeometry";

describe("dot-matrix paper dimensions", () => {
  it("defaults to 24.2cm x 28cm when there is no template / no page settings", () => {
    expect(dotMatrixPageSize(undefined)).toBe("24.2cm 28cm");
    expect(dotMatrixPageSize(null)).toBe("24.2cm 28cm");
    expect(dotMatrixPageSize({})).toBe("24.2cm 28cm");
    expect(DEFAULT_DOT_MATRIX_PAPER_CM).toEqual({ width: 24.2, height: 28 });
  });

  it("uses valid saved paperWidth / paperHeight (cm)", () => {
    expect(dotMatrixPageSize({ paperWidth: 21, paperHeight: 29.7 })).toBe("21cm 29.7cm");
    expect(dotMatrixPageSize({ paperWidth: 24, paperHeight: 28 })).toBe("24cm 28cm");
    expect(resolveDotMatrixPaper({ paperWidth: "21.5", paperHeight: "14" })).toEqual({ width: 21.5, height: 14 });
  });

  it("falls back to the default for invalid dimensions, per dimension", () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "", "abc", null, undefined, 4.9, 100.1, {}]) {
      expect(resolveDotMatrixPaper({ paperWidth: bad, paperHeight: bad })).toEqual({ width: 24.2, height: 28 });
    }
    expect(resolveDotMatrixPaper({ paperWidth: 21, paperHeight: 0 })).toEqual({ width: 21, height: 28 });
  });
});

describe("designer-to-print coordinate consistency", () => {
  // A saved field: x/y percent, width px (Designer px, 36 per cm at 100% zoom).
  const field = { x: 62, y: 28, width: 88 };
  const paper = { width: 24.2, height: 28 };

  it("a saved percent position is the same physical spot in the Designer and in print", () => {
    const designerCanvasCm = (paper.width * DOT_MATRIX_DESIGNER_PX_PER_CM) / DOT_MATRIX_DESIGNER_PX_PER_CM;
    const designerLeftCm = ((field.x / 100) * paper.width * DOT_MATRIX_DESIGNER_PX_PER_CM) / DOT_MATRIX_DESIGNER_PX_PER_CM;
    const printLeftCm = (field.x / 100) * Number(paperCm(paper.width).replace("cm", ""));
    expect(designerCanvasCm).toBeCloseTo(24.2, 6);
    expect(printLeftCm).toBeCloseTo(designerLeftCm, 3);
  });

  it("a saved px width is the same physical width in the Designer and in print", () => {
    const designerWidthCm = field.width / DOT_MATRIX_DESIGNER_PX_PER_CM;
    expect(designerPxToCss(field.width)).toBe(`${Number(designerWidthCm.toFixed(3))}cm`);
  });

  it("the Designer scale is 36 px per cm", () => {
    expect(DOT_MATRIX_DESIGNER_PX_PER_CM).toBe(36);
    expect(designerPxToCss(36)).toBe("1cm");
    expect(designerPxToCss(340)).toBe("9.444cm");
    expect(designerPxToCss(0)).toBe("0cm");
    expect(designerPxToCss(-18)).toBe("-0.5cm");
  });

  it("a non-finite saved value yields no CSS length instead of a broken one", () => {
    expect(designerPxToCss(undefined)).toBeUndefined();
    expect(designerPxToCss("abc")).toBeUndefined();
  });
});

describe("designerPxAtZoom", () => {
  it("is the identity at 100% and scales linearly elsewhere", () => {
    expect(designerPxAtZoom(130, 100)).toBe(130);
    expect(designerPxAtZoom(130, 88)).toBeCloseTo(114.4, 6);
    expect(designerPxAtZoom("340", 70)).toBeCloseTo(238, 6);
    expect(designerPxAtZoom(-36, 120)).toBeCloseTo(-43.2, 6);
  });
  it("treats missing/invalid values as 0", () => {
    for (const v of [undefined, null, "abc", NaN]) expect(designerPxAtZoom(v, 88)).toBe(0);
  });
});

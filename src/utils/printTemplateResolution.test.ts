import { describe, expect, it } from "vitest";
import {
  BUILT_IN_TEMPLATE_NAMES,
  describeTemplate,
  deriveModeTemplates,
  hasDocumentSpecificModeType,
  modeDefaultPrintTypes,
  resolveModeTemplate,
  resolveRegularTemplate,
} from "./printTemplateResolution";

describe("resolveRegularTemplate", () => {
  it("category pick wins and is explicit", () => {
    expect(
      resolveRegularTemplate(
        { categoryTemplates: { Invoice: "modern" }, selectedTemplate: "compact", invoiceTemplate: "classic" },
        "Invoice",
      ),
    ).toEqual({ template: "modern", hasLocalSelection: true });
  });

  it("Invoice falls back to legacy selectedTemplate, then invoiceTemplate", () => {
    expect(
      resolveRegularTemplate({ categoryTemplates: {}, selectedTemplate: "compact", invoiceTemplate: "classic" }, "Invoice"),
    ).toEqual({ template: "compact", hasLocalSelection: true });
    expect(
      resolveRegularTemplate({ categoryTemplates: {}, selectedTemplate: null, invoiceTemplate: "compact" }, "Invoice"),
    ).toEqual({ template: "compact", hasLocalSelection: false });
  });

  it("ignores a thermal / dot matrix selection stored in the shared column", () => {
    for (const sel of ["custom:thermal:4", "custom:dot_matrix:2", "thermal_template_2", "dot_matrix_1"] as const) {
      expect(
        resolveRegularTemplate({ categoryTemplates: {}, selectedTemplate: sel, invoiceTemplate: "modern" }, "Invoice"),
      ).toEqual({ template: "modern", hasLocalSelection: false });
    }
  });

  it("does not leak the legacy global pick into other categories", () => {
    expect(
      resolveRegularTemplate({ categoryTemplates: {}, selectedTemplate: "compact", invoiceTemplate: "compact" }, "Purchase"),
    ).toEqual({ template: "classic", hasLocalSelection: false });
  });

  it("tombstoned (null) category pick means no selection", () => {
    expect(
      resolveRegularTemplate({ categoryTemplates: { Purchase: null }, invoiceTemplate: "compact" }, "Purchase"),
    ).toEqual({ template: "classic", hasLocalSelection: false });
  });
});

describe("describeTemplate", () => {
  it("names built-ins the way the gallery does", () => {
    expect(describeTemplate("compact")).toBe("Template 3 (Compact)");
    expect(BUILT_IN_TEMPLATE_NAMES.compact).toBe("Template 3");
    expect(describeTemplate("classic")).toBe("Template 1 (Classic)");
  });
  it("labels custom templates", () => {
    expect(describeTemplate("custom:7", "My Layout")).toBe("Custom: My Layout");
    expect(describeTemplate("custom:7")).toBe("Custom template");
  });
});

describe("resolveModeTemplate (independent thermal / dot-matrix picks)", () => {
  it("each mode reads only its own slot", () => {
    const input = {
      modeTemplates: { thermal: "custom:thermal:3", dot_matrix: "custom:dot_matrix:5" },
      selectedTemplate: "custom:7",
    };
    expect(resolveModeTemplate(input, "thermal")).toEqual({ kind: "custom", id: 3, key: "custom:thermal:3", source: "mode" });
    expect(resolveModeTemplate(input, "dot_matrix")).toEqual({ kind: "custom", id: 5, key: "custom:dot_matrix:5", source: "mode" });
  });

  it("a regular pick in the shared column is not a thermal / dot-matrix pick", () => {
    for (const sel of ["custom:7", "classic", null] as const) {
      expect(resolveModeTemplate({ selectedTemplate: sel }, "thermal")).toEqual({ kind: "none" });
      expect(resolveModeTemplate({ selectedTemplate: sel }, "dot_matrix")).toEqual({ kind: "none" });
    }
  });

  it("interprets a legacy shared-column pick for its own mode only", () => {
    expect(resolveModeTemplate({ selectedTemplate: "custom:thermal:4" }, "thermal")).toEqual({ kind: "custom", id: 4, key: "custom:thermal:4", source: "legacy" });
    expect(resolveModeTemplate({ selectedTemplate: "custom:thermal:4" }, "dot_matrix")).toEqual({ kind: "none" });
    expect(resolveModeTemplate({ selectedTemplate: "custom:dot_matrix:2" }, "thermal")).toEqual({ kind: "none" });
  });

  it("own slot wins over a legacy value", () => {
    expect(
      resolveModeTemplate({ modeTemplates: { thermal: "custom:thermal:9" }, selectedTemplate: "custom:thermal:4" }, "thermal"),
    ).toMatchObject({ id: 9, source: "mode" });
  });

  it("built-in picks are explicit and stop backend default lookup", () => {
    expect(resolveModeTemplate({ modeTemplates: { thermal: "thermal_template_2" } }, "thermal")).toEqual({ kind: "builtin", key: "thermal_template_2" });
    expect(resolveModeTemplate({ selectedTemplate: "dot_matrix_1" }, "dot_matrix")).toEqual({ kind: "builtin", key: "dot_matrix_1" });
  });

  it("a key from another mode in a slot is invalid, never reused", () => {
    expect(resolveModeTemplate({ modeTemplates: { thermal: "custom:dot_matrix:5" } }, "thermal")).toEqual({ kind: "invalid", key: "custom:dot_matrix:5" });
    expect(resolveModeTemplate({ modeTemplates: { dot_matrix: "custom:0" } }, "dot_matrix")).toEqual({ kind: "invalid", key: "custom:0" });
  });

  it("tolerates a non-object modeTemplates", () => {
    expect(resolveModeTemplate({ modeTemplates: true }, "thermal")).toEqual({ kind: "none" });
    expect(resolveModeTemplate({ modeTemplates: null }, "dot_matrix")).toEqual({ kind: "none" });
  });
});

describe("deriveModeTemplates", () => {
  it("copies legacy mode picks without replacing existing slots", () => {
    expect(deriveModeTemplates(undefined, "custom:thermal:4")).toEqual({ thermal: "custom:thermal:4" });
    expect(deriveModeTemplates({ thermal: "custom:thermal:9" }, "custom:thermal:4")).toEqual({ thermal: "custom:thermal:9" });
    expect(deriveModeTemplates({ dot_matrix: "custom:dot_matrix:1" }, "custom:thermal:4")).toEqual({
      dot_matrix: "custom:dot_matrix:1",
      thermal: "custom:thermal:4",
    });
  });
  it("ignores regular picks and does not mutate its input", () => {
    const input = { thermal: "custom:thermal:2" };
    expect(deriveModeTemplates(input, "custom:7")).toEqual(input);
    expect(input).toEqual({ thermal: "custom:thermal:2" });
  });
});

describe("modeDefaultPrintTypes", () => {
  it("uses the document's own type, never another document family", () => {
    expect(modeDefaultPrintTypes("purchase_invoice", "dot_matrix")).toEqual(["purchase_invoice"]);
    expect(modeDefaultPrintTypes("sales_invoice", "dot_matrix")).toEqual(["sales_invoice"]);
  });
  it("thermal also accepts the thermal-wide receipt default", () => {
    expect(modeDefaultPrintTypes("purchase_invoice", "thermal")).toEqual(["purchase_invoice", "receipt"]);
  });
});

describe("hasDocumentSpecificModeType", () => {
  it("the shared chooser types are not document-specific", () => {
    expect(hasDocumentSpecificModeType("receipt", "thermal")).toBe(false);
    expect(hasDocumentSpecificModeType("sales_invoice", "dot_matrix")).toBe(false);
  });
  it("other document types are", () => {
    expect(hasDocumentSpecificModeType("sales_invoice", "thermal")).toBe(true);
    expect(hasDocumentSpecificModeType("purchase_invoice", "dot_matrix")).toBe(true);
    expect(hasDocumentSpecificModeType("quotation", "thermal")).toBe(true);
  });
});

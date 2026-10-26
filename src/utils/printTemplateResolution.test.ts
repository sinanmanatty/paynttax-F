import { describe, expect, it } from "vitest";
import {
  BUILT_IN_TEMPLATE_NAMES,
  describeTemplate,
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

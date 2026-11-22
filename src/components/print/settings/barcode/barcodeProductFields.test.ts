import { describe, expect, it } from "vitest";
import {
  ADDABLE_SYSTEM_FIELD_KEYS,
  defaultBarcodeSettings,
  normalizeBarcodeSettings,
} from "./barcodeDesignerTypes";
import { SYSTEM_FIELD_LABELS } from "./barcodeFieldRows";

describe("barcode unit / manufacturer / category fields", () => {
  it("are addable, labelled and hidden by default", () => {
    for (const key of ["unit", "manufacturer", "category"] as const) {
      expect(ADDABLE_SYSTEM_FIELD_KEYS).toContain(key);
      expect(SYSTEM_FIELD_LABELS[key]).toBeTruthy();
      expect(defaultBarcodeSettings.fields[key].visible).toBe(false);
      expect(defaultBarcodeSettings.activeFields).not.toContain(key);
    }
  });

  it("old saved settings gain the new field defaults", () => {
    const normalized = normalizeBarcodeSettings({ activeFields: ["name", "code"] } as any);
    expect(normalized.fields.unit.visible).toBe(false);
    expect(normalized.activeFields).toEqual(["name", "code"]);
  });
});

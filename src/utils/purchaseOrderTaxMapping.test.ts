import { describe, expect, it } from "vitest";
import {
  findUnmappedTaxLines, isUnmappedTaxLine, unmappedTaxLoadMessage, unmappedTaxSaveMessage,
} from "./purchaseOrderTaxMapping";

describe("isUnmappedTaxLine", () => {
  it("flags VAT without a Tax Master entry", () => {
    expect(isUnmappedTaxLine({ tax_pct: 18, tax_id: null })).toBe(true);
    expect(isUnmappedTaxLine({ tax_pct: "18", tax_id: 0 })).toBe(true);
    expect(isUnmappedTaxLine({ tax_pct: 18 })).toBe(true);
  });
  it("does not flag mapped or zero-tax lines", () => {
    expect(isUnmappedTaxLine({ tax_pct: 18, tax_id: 7 })).toBe(false);
    expect(isUnmappedTaxLine({ tax_pct: 0, tax_id: null })).toBe(false);
    expect(isUnmappedTaxLine({ tax_pct: undefined, tax_id: undefined })).toBe(false);
  });
});

describe("conversion messages", () => {
  const lines = [
    { product_name: "A", tax_pct: 18, tax_id: null, tax_resolution: "ambiguous" },
    { product_name: "B", tax_pct: 18, tax_id: 3, tax_resolution: "mapped" },
    { product_name: "C", tax_pct: 0, tax_id: null, tax_resolution: "none" },
  ];
  it("finds only the unmapped VAT lines", () => {
    expect(findUnmappedTaxLines(lines).map((l) => l.product_name)).toEqual(["A"]);
  });
  it("save message blocks naming the first line; null when everything is classified", () => {
    expect(unmappedTaxSaveMessage(lines)).toContain("A");
    expect(unmappedTaxSaveMessage(lines)).toContain("18% VAT");
    expect(unmappedTaxSaveMessage([lines[1], lines[2]])).toBeNull();
  });
  it("load message explains the reason and is null when nothing is unresolved", () => {
    expect(unmappedTaxLoadMessage(lines)).toContain("more than one Tax Master entry");
    expect(unmappedTaxLoadMessage([{ tax_pct: 18, tax_id: null, tax_resolution: "jurisdiction_undetermined" }]))
      .toContain("jurisdiction");
    expect(unmappedTaxLoadMessage([lines[1], lines[2]])).toBeNull();
  });
});

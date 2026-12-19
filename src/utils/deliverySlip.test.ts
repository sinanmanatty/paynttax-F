import { describe, expect, it } from "vitest";

import { deliveryLayoutName, resolveDeliveryBlocks, resolveDeliverySlip } from "./deliveryLayout";
import {
  DELIVERY_PRESETS, buildDeliverySlipHtml, cleanDeliveryTemplates, deliveryPresetBlocks,
} from "./deliverySlip";
import { sampleDeliverySlip } from "./deliverySlipSample";

const NOW = "2026-01-15T19:45:00";
const html = (preset: string, kind: Parameters<typeof sampleDeliverySlip>[0] = "delivery_cod") =>
  buildDeliverySlipHtml(sampleDeliverySlip(kind, "Spice Hub"), { company_name: "Spice Hub", blocks: deliveryPresetBlocks(preset) }, NOW);

describe("delivery slip blocks", () => {
  it("prints the rider facts on the Standard slip", () => {
    const out = html("standard");
    expect(out).toContain("Spice Hub");
    expect(out).toContain("DELIVERY SLIP");
    expect(out).toContain("KOT-0012");
    expect(out).toContain("Ravi Kumar");
    expect(out).toContain("9876543210");
    expect(out).toContain("MG Road");
    expect(out).toContain("Rider Copy");
    expect(out).toContain("Printed at");
  });

  it("shows the collect amount for cash on delivery and nothing to collect when prepaid", () => {
    expect(html("standard", "delivery_cod")).toMatch(/COLLECT .*731.* \(COD\)/);
    expect(html("standard", "delivery_paid")).toContain("PREPAID");
    expect(html("standard", "delivery_paid")).not.toContain("(COD)");
  });

  it("shows platform and rider PIN only for online orders", () => {
    expect(html("standard", "online")).toContain("Swiggy");
    expect(html("standard", "online")).toContain("4821");
    expect(html("standard", "delivery_cod")).not.toContain("4821");
  });

  it("compact is shorter than standard and keeps address and collect box", () => {
    const compact = html("compact");
    expect(compact.length).toBeLessThan(html("standard").length);
    expect(compact).toContain("MG Road");
    expect(compact).toContain("COLLECT");
    expect(compact).not.toContain("Printed at");
  });

  it("escapes customer text", () => {
    const data = { ...sampleDeliverySlip("delivery_cod", ""), delivery_address: "<b>x</b>" };
    const out = buildDeliverySlipHtml(data, { company_name: "", blocks: deliveryPresetBlocks("standard") }, NOW);
    expect(out).not.toContain("<b>x</b>");
    expect(out).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(out).not.toContain("PAYNTTAX");
  });

  it("hides a block turned off", () => {
    const blocks = deliveryPresetBlocks("standard").map((b) => (b.type === "address" ? { ...b, visible: false } : b));
    const out = buildDeliverySlipHtml(sampleDeliverySlip("delivery_cod", ""), { company_name: "", blocks }, NOW);
    expect(out).not.toContain("MG Road");
  });
});

describe("delivery layout resolving", () => {
  it("falls back to Standard when nothing is saved, unknown or deleted", () => {
    expect(resolveDeliveryBlocks(undefined)).toEqual(deliveryPresetBlocks("standard"));
    expect(resolveDeliveryBlocks({ deliveryLayout: "nope" })).toEqual(deliveryPresetBlocks("standard"));
    expect(resolveDeliveryBlocks({ deliveryLayout: "custom", deliveryTemplateId: "gone", deliveryTemplates: [] })).toEqual(deliveryPresetBlocks("standard"));
    expect(deliveryLayoutName({})).toBe("Standard slip");
  });

  it("uses a preset and an own layout", () => {
    const own = { id: "a", name: "Mine", blocks: [{ id: "x", type: "address", visible: true }] };
    expect(resolveDeliveryBlocks({ deliveryLayout: "compact" })).toEqual(deliveryPresetBlocks("compact"));
    expect(deliveryLayoutName({ deliveryLayout: "compact" })).toBe(DELIVERY_PRESETS.find((p) => p.value === "compact")!.label);
    const blocks = resolveDeliveryBlocks({ deliveryLayout: "custom", deliveryTemplateId: "a", deliveryTemplates: [own] });
    expect(blocks.map((b) => b.type)).toEqual(["address"]);
    expect(deliveryLayoutName({ deliveryLayout: "custom", deliveryTemplateId: "a", deliveryTemplates: [own] })).toBe("Mine");
  });

  it("follows the thermal paper width, font and header", () => {
    expect(resolveDeliverySlip({ thermalReceiptWidth: "58mm" }).printable_mm).toBeLessThan(resolveDeliverySlip({ thermalReceiptWidth: "80mm" }).printable_mm);
    const cfg = resolveDeliverySlip({ thermalFontSize: "large", thermalHeaderText: " Spice Hub " });
    expect(cfg.font_size).toBe("large");
    expect(cfg.company_name).toBe("Spice Hub");
  });

  it("cleans saved layouts", () => {
    const good = { id: "a", name: "A", blocks: [{ id: "x", type: "address", visible: true }] };
    const bad = { id: "b", name: "B", blocks: [{ id: "y", type: "bogus", visible: true }] };
    expect(cleanDeliveryTemplates([good, bad, { name: "no id", blocks: good.blocks }]).map((t) => t.id)).toEqual(["a"]);
    expect(cleanDeliveryTemplates("x")).toEqual([]);
  });
});

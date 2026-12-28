import { describe, expect, it } from "vitest";
import { buildKotTicketsHtml, kotCss, type KotPrintData } from "./kotPrint";
import { resolveKotPrint } from "./kotPrintProfile";
import { DEFAULT_KOT_PRESET, kotLayoutName, resolveKotBlocks } from "./kotLayout";
import { KOT_PRESETS, buildKotSlipHtml, cleanKotTemplates, kotPresetBlocks } from "./kotSlip";

const kot: KotPrintData = {
  kot_no: "KOT-0007", kot_date: "2026-01-15T19:30:00", table_name: "T4", mode_tag: "[TABLE T4]", order_type_name: "Dine In",
  customer_name: "Ravi", waiter_name: "Anil", narration: "no onion",
  items: [
    { product_name: "Tikka", qty: 2, unit: "Nos", kitchen_id: 1, specification: "spicy" },
    { product_name: "Rice", qty: 1.5, unit: "Kg", kitchen_id: 1, bundle_name: "Thali" },
    { product_name: "Mojito", qty: 1, unit: "Nos", kitchen_id: 2 },
  ],
};
const stations = { 1: "Grill", 2: "Bar" };
const cfg = resolveKotPrint(undefined);
const pages = (html: string) => html.split('<div class="kot-page">').length - 1;

describe("kot block presets", () => {
  it("every preset has the KOT number and the items", () => {
    for (const p of KOT_PRESETS) {
      const types = kotPresetBlocks(p.value).map((b) => b.type);
      expect(types).toContain("kot_no");
      expect(types).toContain("items");
    }
  });
  it("presets are copied, so an edit never changes the preset", () => {
    const a = kotPresetBlocks("standard");
    a[0].visible = false;
    expect(kotPresetBlocks("standard")[0].visible).toBe(true);
  });
});

describe("kitchen ticket built from blocks (standard preset)", () => {
  it("prints one ticket per station with the same lines the fixed layout had", () => {
    const html = buildKotTicketsHtml(kot, cfg, stations);
    expect(pages(html)).toBe(2);
    const [grill, bar] = html.split('<div class="kot-page">').slice(1);
    for (const text of ["KOT No: KOT-0007", "Table: T4", "Station: Grill", "[TABLE T4]", "2 x</b> Tikka", "1.50 Kg x</b> Rice", "[Combo: Thali]", "Note: spicy", "Dine In", "Ravi", "Anil", "no onion", "Printed at"]) {
      expect(grill).toContain(text);
    }
    expect(grill).not.toContain("Mojito");
    expect(bar).toContain("Station: Bar");
    expect(bar).toContain("Mojito");
  });

  it("the shop's content switches still hide their parts", () => {
    const off = buildKotTicketsHtml(kot, { ...cfg, show_order_type: false, show_customer: false, show_waiter: false, show_notes: false, show_printed_at: false }, stations);
    for (const text of ["Dine In", "Ravi", "Anil", "spicy", "no onion", "Printed at"]) expect(off).not.toContain(text);
    for (const text of ["KOT No: KOT-0007", "Table: T4", "Station: Grill", "Tikka"]) expect(off).toContain(text);
  });

  it("title, company and footer come from settings; copies repeat the ticket", () => {
    const html = buildKotTicketsHtml(kot, { ...cfg, title: "ORDER SLIP", company_name: "Spice Hub", footer: "Hot <b>&</b>", copies: 2 }, stations);
    expect(html).toContain("ORDER SLIP");
    expect(html).toContain("Spice Hub");
    expect(html).toContain("Hot &lt;b&gt;&amp;&lt;/b&gt;");
    expect(pages(html)).toBe(4);
  });

  it("a ticket with no items says so, and lines with no station get no station line", () => {
    expect(buildKotTicketsHtml({ ...kot, items: [] }, cfg, stations)).toContain("No items");
    expect(buildKotTicketsHtml({ ...kot, items: [{ product_name: "Tea", qty: 1 }] }, cfg, stations)).not.toContain("Station:");
  });
});

describe("own layouts", () => {
  const ctx = { kot, items: kot.items!, station: "Grill", cfg };
  it("print only the shown parts in order, with row and divider settings", () => {
    const html = buildKotSlipHtml(ctx, [
      { id: "a", type: "items", visible: true },
      { id: "b", type: "kot_no", visible: true, dividerTop: true },
      { id: "c", type: "table", visible: false },
    ]);
    expect(html.indexOf("Tikka")).toBeLessThan(html.indexOf("KOT No"));
    expect(html).toContain("<hr/>");
    expect(html).not.toContain("Table:");
  });
  it("a block label renames its row, and own text prints", () => {
    const html = buildKotSlipHtml(ctx, [
      { id: "a", type: "kot_no", visible: true, label: "Ticket" },
      { id: "t", type: "text", visible: true, text: "RUSH" },
    ]);
    expect(html).toContain("Ticket: KOT-0007");
    expect(html).toContain("RUSH");
  });
});

describe("cleanKotTemplates", () => {
  it("drops unknown parts and empty or id-less layouts", () => {
    const out = cleanKotTemplates([
      { id: "k1", name: "Mine", blocks: [{ id: "i", type: "items", visible: true }, { id: "x", type: "grand_total", visible: true }] },
      { id: "k2", name: "Empty", blocks: [{ id: "x", type: "grand_total", visible: true }] },
      { name: "No id", blocks: [{ id: "i", type: "items", visible: true }] },
    ]);
    expect(out.map((t) => t.id)).toEqual(["k1"]);
    expect(out[0].blocks.map((b) => b.type)).toEqual(["items"]);
    expect(cleanKotTemplates(undefined)).toEqual([]);
  });
});

describe("resolveKotBlocks / kotLayoutName", () => {
  const own = { id: "k1", name: "Mine", blocks: [{ id: "i", type: "items", visible: true }] };
  const standard = kotPresetBlocks(DEFAULT_KOT_PRESET).map((b) => b.type);
  it("falls back to the Standard ticket for nothing saved, an unknown id or a deleted own layout", () => {
    for (const saved of [undefined, {}, { kotLayout: "nope" }, { kotLayout: "custom", kotTemplateId: "gone", kotTemplates: [own] }]) {
      expect(resolveKotBlocks(saved).map((b) => b.type)).toEqual(standard);
    }
  });
  it("picks a preset or the own layout, and names it", () => {
    expect(resolveKotBlocks({ kotLayout: "compact" }).map((b) => b.type)).toEqual(kotPresetBlocks("compact").map((b) => b.type));
    expect(resolveKotBlocks({ kotLayout: "custom", kotTemplateId: "k1", kotTemplates: [own] }).map((b) => b.type)).toEqual(["items"]);
    expect(kotLayoutName({ kotLayout: "large" })).toBe("Large print");
    expect(kotLayoutName({ kotLayout: "custom", kotTemplateId: "k1", kotTemplates: [own] })).toBe("Mine");
    expect(kotLayoutName(undefined)).toBe("Standard ticket");
  });
});

describe("kotCss", () => {
  it("uses the slip rules with a layout and the original rules without one", () => {
    expect(kotCss(cfg)).toContain(".slip .kname");
    expect(kotCss({ ...cfg, blocks: undefined })).toContain(".kot .name");
  });

  it("a takeaway token never reads as a table", () => {
    const html = buildKotSlipHtml({ kot: { ...kot, table_name: null, table_no: "TA-1", mode_tag: null }, items: kot.items } as never, [{ id: "t", type: "table", visible: true, label: "Table" }]);
    expect(html).toContain("Token: TA-1");
    expect(html).not.toContain("Table");
  });
});

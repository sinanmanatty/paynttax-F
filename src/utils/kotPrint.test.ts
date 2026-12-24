import { describe, expect, it } from "vitest";
import { buildKotCancellationHtml, buildKotRefireHtml, buildKotTicketsHtml, type KotPrintData } from "./kotPrint";
import { DEFAULT_KOT_PRINT } from "./kotPrintProfile";

const kot: KotPrintData = {
  kot_no: "KOT-0007",
  table_name: "T4",
  items: [
    { product_name: "Tikka", qty: 2, unit: "Nos", kitchen_id: 1 },
    { product_name: "Mojito", qty: 1, unit: "Nos", kitchen_id: 2 },
    { product_name: "Naan", qty: 3, unit: "Nos", kitchen_id: 1 },
  ],
};
const stations = { 1: "Grill", 2: "Bar" };
const pages = (html: string) => html.split('<div class="kot-page">').length - 1;

describe("buildKotTicketsHtml", () => {
  it("calls a takeaway token a token, not a table", () => {
    const html = buildKotTicketsHtml({ ...kot, table_name: null, table_no: "TA-1" }, DEFAULT_KOT_PRINT, stations);
    expect(html).toContain("Token: TA-1");
    expect(html).not.toContain("Table:");
  });

  it("prints one ticket per kitchen station, each with only its own items", () => {
    const html = buildKotTicketsHtml(kot, DEFAULT_KOT_PRINT, stations);
    expect(pages(html)).toBe(2);
    const [grill, bar] = html.split('<div class="kot-page">').slice(1);
    expect(grill).toContain("Station: Grill");
    expect(grill).toContain("Tikka");
    expect(grill).toContain("Naan");
    expect(grill).not.toContain("Mojito");
    expect(bar).toContain("Station: Bar");
    expect(bar).toContain("Mojito");
    expect(bar).not.toContain("Tikka");
  });

  it("keeps the same KOT number and table on every station ticket", () => {
    const html = buildKotTicketsHtml(kot, DEFAULT_KOT_PRINT, stations);
    expect(html.match(/KOT No: KOT-0007/g)).toHaveLength(2);
    expect(html.match(/Table: T4/g)).toHaveLength(2);
  });

  it("stays one ticket when every item is for one station, in item order", () => {
    const one = { ...kot, items: kot.items!.filter((i) => i.kitchen_id === 1) };
    const html = buildKotTicketsHtml(one, DEFAULT_KOT_PRINT, stations);
    expect(pages(html)).toBe(1);
    expect(html.indexOf("Tikka")).toBeLessThan(html.indexOf("Naan"));
  });

  it("puts items with no station on one ticket without a station line", () => {
    const html = buildKotTicketsHtml({ ...kot, items: [{ product_name: "Tea", qty: 1 }] }, DEFAULT_KOT_PRINT, stations);
    expect(pages(html)).toBe(1);
    expect(html).not.toContain("Station:");
  });

  it("lists unstationed items after the stations rather than dropping them", () => {
    const mixed = { ...kot, items: [...kot.items!, { product_name: "Tea", qty: 1 }] };
    const html = buildKotTicketsHtml(mixed, DEFAULT_KOT_PRINT, stations);
    expect(pages(html)).toBe(3);
    expect(html).toContain("Tea");
  });

  it("falls back to a station number when the kitchen name is unknown", () => {
    expect(buildKotTicketsHtml(kot, DEFAULT_KOT_PRINT, {})).toContain("Station: Kitchen 2");
  });

  it("repeats each ticket for the configured copies", () => {
    const html = buildKotTicketsHtml(kot, { ...DEFAULT_KOT_PRINT, copies: 2 }, stations);
    expect(pages(html)).toBe(4);
  });

  it("uses the company name from settings, not a hardcoded one", () => {
    expect(buildKotTicketsHtml(kot, { ...DEFAULT_KOT_PRINT, company_name: "Spice Hub" }, stations)).toContain("Spice Hub");
    expect(buildKotTicketsHtml(kot, { ...DEFAULT_KOT_PRINT, company_name: "" }, stations)).not.toContain("PAYNTTAX");
  });

  it("prints the footer when one is set and escapes it", () => {
    const html = buildKotTicketsHtml(kot, { ...DEFAULT_KOT_PRINT, footer: "Hot <b>&</b> fresh" }, stations);
    expect(html).toContain("Hot &lt;b&gt;&amp;&lt;/b&gt; fresh");
  });

  it("prints a ticket with no items rather than nothing", () => {
    const html = buildKotTicketsHtml({ ...kot, items: [] }, DEFAULT_KOT_PRINT, stations);
    expect(pages(html)).toBe(1);
    expect(html).toContain("No items");
  });

  it("puts the quantity first on every item line, with a unit other than Nos", () => {
    const html = buildKotTicketsHtml({ ...kot, items: [{ product_name: "Tikka", qty: 2, unit: "Nos" }, { product_name: "Rice", qty: 1.5, unit: "Kg" }] }, DEFAULT_KOT_PRINT);
    expect(html).toContain("2 x</b> Tikka");
    expect(html).toContain("1.50 Kg x</b> Rice");
  });

  it("uses the custom title", () => {
    const html = buildKotTicketsHtml(kot, { ...DEFAULT_KOT_PRINT, title: "ORDER SLIP" }, stations);
    expect(html).toContain("ORDER SLIP");
    expect(html).not.toContain("KITCHEN ORDER TICKET");
  });

  it("leaves out the lines the shop turned off but never the KOT number, table, station or items", () => {
    const full: KotPrintData = { ...kot, order_type_name: "Dine In", customer_name: "Ravi", waiter_name: "Anil", narration: "no onion",
      items: [{ product_name: "Tikka", qty: 2, kitchen_id: 1, specification: "spicy" }] };
    const on = buildKotTicketsHtml(full, DEFAULT_KOT_PRINT, stations);
    for (const text of ["Dine In", "Ravi", "Anil", "spicy", "no onion", "Printed at"]) expect(on).toContain(text);
    const off = buildKotTicketsHtml(full, { ...DEFAULT_KOT_PRINT, show_order_type: false, show_customer: false, show_waiter: false, show_notes: false, show_printed_at: false }, stations);
    for (const text of ["Dine In", "Ravi", "Anil", "spicy", "no onion", "Printed at"]) expect(off).not.toContain(text);
    for (const text of ["KOT No: KOT-0007", "Table: T4", "Station: Grill", "Tikka"]) expect(off).toContain(text);
  });

  it("does not print a Cash Sale customer line when there is no customer", () => {
    expect(buildKotTicketsHtml(kot, DEFAULT_KOT_PRINT, stations)).not.toContain("Customer:");
  });
});

describe("buildKotCancellationHtml", () => {
  const html = buildKotCancellationHtml(kot, kot.items!, "Guest left", { ...DEFAULT_KOT_PRINT, show_notes: false }, stations);

  it("tells each station which of its dishes to stop, and why", () => {
    expect(pages(html)).toBe(2);
    const [, grill, bar] = html.split('<div class="kot-page">');
    expect(grill).toContain("Station: Grill");
    for (const text of ["KOT CANCELLATION", "CANCELLED - DO NOT PREPARE", "KOT-0007", "Table: T4", "Tikka", "Naan"]) expect(grill).toContain(text);
    expect(grill).not.toContain("Mojito");
    expect(bar).toContain("Mojito");
    expect(html.match(/Reason: Guest left/g)).toHaveLength(2); // printed even when notes are switched off
  });

  it("escapes the typed reason", () => {
    expect(buildKotCancellationHtml(kot, kot.items!, "<b>x</b>")).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

describe("buildKotRefireHtml", () => {
  const dish = kot.items![0];
  const refire = { refire_no: "RF-0003", reason: "Burnt", note: "Less <salt>" };

  it("is one slip for the dish's own station, clearly not a new order", () => {
    const html = buildKotRefireHtml(kot, { ...dish, qty: 1 }, refire, { ...DEFAULT_KOT_PRINT, show_notes: false, copies: 2 }, stations);
    expect(html.split('class="kot-page"').length - 1).toBe(1);
    for (const text of ["REFIRE", "REFIRE - BURNT", "KOT-0007", "Table: T4", "RF-0003", "Less &lt;salt&gt;", String(dish.product_name), "Station: "]) {
      expect(html).toContain(text);
    }
    for (const other of kot.items!.slice(1)) expect(html).not.toContain(String(other.product_name));
  });

  it("is taken back with its own slip", () => {
    const html = buildKotCancellationHtml(kot, [dish], "Dish was fine", DEFAULT_KOT_PRINT, stations, "REFIRE");
    for (const text of ["REFIRE CANCELLATION", "REFIRE CANCELLED - DO NOT PREPARE", "Dish was fine"]) expect(html).toContain(text);
  });
});

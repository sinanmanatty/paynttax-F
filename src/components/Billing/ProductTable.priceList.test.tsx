// @vitest-environment jsdom
// Price lists on sale lines: first item pick, customer change and offers, through the real resolver, offer preview
// hook and ProductTable. Only the HTTP services are replaced, by a small copy of the server's price rules.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useCallback, useState } from "react";

const PACKET = 21, BOX = 19;
const BISCUIT = { id: 21, name: "Biscuit", unit_name: "Packet", selling_price_exc_tax: 10, selling_price_inc_tax: 11.2,
  is_inventory_tracked: false, default_sales_tax_id: 0, sale_tax_percent: 12 };
const PLAIN = 5, WHOLESALE = 3, RETAIL = 6, INCLUSIVE = 4;
type List = { tax_inclusive: boolean; [unit: number]: number };

const server = vi.hoisted(() => ({
  lists: {} as Record<number, List>, defaultList: null as List | null, offer: 0, defaultSalesUnit: 0,
  holdUnits: false, holdPrices: false, units: [] as (() => void)[], prices: [] as { customer?: number; go: () => void }[],
}));
const listPrice = (customer: number | undefined, unit: number, taxMode: string) => {
  const own = customer ? server.lists[customer] : undefined;
  const [list, source] = own?.[unit] ? [own, "customer_price_list"] : [server.defaultList, "default_price_list"];
  return list?.[unit] ? { price: String(list[unit]), tax_inclusive: list.tax_inclusive, source }
    : { price: unit === BOX ? "230" : "10", tax_inclusive: taxMode === "inclusive", source: "product_price" };
};

vi.mock("../common/ProductSearchInput", () => ({
  default: ({ onSelect }: { onSelect: (p: unknown) => void }) => <button onClick={() => onSelect(BISCUIT)}>pick</button>,
  ensureSharedProducts: () => Promise.resolve([]), findProductByBarcode: () => undefined,
  findProductById: (id: number) => (id === BISCUIT.id ? BISCUIT : undefined),
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [{ id: 21, name: "Packet" }, { id: 19, name: "Box" }] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));
vi.mock("../../services/creations/taxService", () => ({ getAllTaxes: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/creations/taxComponentService", () => ({ getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));
vi.mock("../../services/inventory/StockService", () => ({
  getSalesStockAvailability: () => Promise.resolve({ data: { data: { available_base_qty: "999" } } }),
  getStockReport: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: () => new Promise((resolve) => {
    const go = () => resolve({ data: { base_unit_id: PACKET, default_sales_unit_id: server.defaultSalesUnit, data: [
      { unit_id: BOX, is_active: true, sales_enabled: true, variable_package_size: false, default_conversion_factor: "24", sales_price: "230" },
    ] } });
    if (server.holdUnits) server.units.push(go); else go();
  }),
}));
vi.mock("../../services/inventory/uomV3Service", () => ({
  getInventoryFeatures: () => Promise.resolve({ data: { data: [{ feature: "PRICE_LISTS", effective: true }] } }),
  resolvePrice: (q: { unit_id?: number; customer_id?: number; tax_mode: string }) => new Promise((resolve) => {
    const go = () => resolve({ data: { data: listPrice(q.customer_id, q.unit_id || PACKET, q.tax_mode) } });
    if (server.holdPrices) server.prices.push({ customer: q.customer_id, go }); else go();
  }),
}));
// The server rule: an offer is a percentage off the resolved list price, or off the normal price without a list.
vi.mock("../../services/billing/offerResolutionService", () => ({
  resolveOffersBatch: (lines: { sales_unit_id?: number; qty: number }[], customer: number | null, _d: unknown, _b: unknown, taxMode: string) =>
    Promise.resolve({ data: { data: lines.map((line) => {
      const unit = line.sales_unit_id || PACKET;
      const found = listPrice(customer || undefined, unit, taxMode);
      const normal = found.source !== "product_price" && found.tax_inclusive === (taxMode === "inclusive")
        ? Number(found.price) : unit === BOX ? 230 : taxMode === "inclusive" ? 11.2 : 10;
      return { applies: server.offer > 0, normal_rate: normal, offer_rate: normal * (1 - server.offer / 100),
        offer_percent: server.offer, eligible_qty: line.qty, reason: "ok", message: "" };
    }) } }),
}));

import ProductTable, { type InitialItem } from "./ProductTable";
import { usePriceListResolver } from "./usePriceListResolver";
import { useOfferPreviews } from "../hooks/useOfferPreviews";

type Type = "billing" | "quotation" | "sales_order";
type Item = { product_id: number; qty: number; rate: number; discount_pct?: number; sales_unit_id?: number };
type Doc = { type?: Type; customer: number | ""; taxMode?: "exclusive" | "inclusive"; initialItems?: InitialItem[]; total?: (n: number) => void };
let getItems: () => Item[] = () => [];
function Document({ type = "billing", customer, taxMode = "exclusive", initialItems, total }: Doc) {
  const resolver = usePriceListResolver(customer, "2026-12-16");
  const [items, setItems] = useState<Item[]>([]);
  const onGetItems = useCallback((fn: () => unknown[]) => { getItems = fn as () => Item[]; setItems(fn() as Item[]); }, []);
  const previews = useOfferPreviews(type === "billing" ? items.map((i) => ({ product_id: i.product_id, qty: i.qty,
    sales_unit_id: i.sales_unit_id })) : [], customer || null, [], [], taxMode);
  return <ProductTable type={type} taxMode={taxMode} initialItems={initialItems} onGetItems={onGetItems as never}
    offerPreviews={type === "billing" ? previews : undefined} resolveListPrice={resolver} priceCustomerId={customer}
    onTotalChange={total} />;
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0)); });
const rate = () => Number(getItems()[0]?.rate);
const tag = () => screen.queryByTestId("price-list-rate");
async function open(props: Doc) {
  const view = render(<Document {...props} />);
  await settle();
  return (next: Partial<Doc>) => { view.rerender(<Document {...props} {...next} />); return settle(); };
}
const pick = async () => { fireEvent.click(screen.getAllByText("pick")[0]); await settle(); };
const unitTo = async (unit: number) => { fireEvent.change(screen.getByLabelText("Sales unit"), { target: { value: String(unit) } }); await settle(); };
const type = async (from: string, to: string) => { fireEvent.change(screen.getAllByDisplayValue(from)[0], { target: { value: to } }); await settle(); };

beforeEach(() => {
  Object.assign(server, { defaultList: null, offer: 0, defaultSalesUnit: 0, holdUnits: false, holdPrices: false, units: [], prices: [],
    lists: { [WHOLESALE]: { tax_inclusive: false, [PACKET]: 9, [BOX]: 200 }, [RETAIL]: { tax_inclusive: false, [PACKET]: 8 },
             [INCLUSIVE]: { tax_inclusive: true, [PACKET]: 9.5 } } });
});
afterEach(cleanup);

describe("first item pick", () => {
  it.each(["billing", "quotation", "sales_order"] as const)("%s takes the customer's list price", async (type) => {
    await open({ type, customer: WHOLESALE });
    await pick();
    expect(rate()).toBe(9);
    expect(tag()).toBeTruthy();
  });
  it("takes it when the units answer arrives before the price answer (the reported race)", async () => {
    server.holdPrices = true;
    await open({ customer: WHOLESALE });
    await pick();
    expect((screen.getByLabelText("Sales unit") as HTMLSelectElement).value).toBe(String(PACKET));
    server.prices.forEach((p) => p.go());
    await settle();
    expect(rate()).toBe(9);
  });
  it("takes it when the price answer arrives first", async () => {
    server.holdUnits = true;
    await open({ customer: WHOLESALE });
    await pick();
    expect(rate()).toBe(9);
    server.units.forEach((go) => go());
    await settle();
    expect(rate()).toBe(9);
  });
  it("falls back to the default list, then to the normal price", async () => {
    server.defaultList = { tax_inclusive: false, [PACKET]: 9.75 };
    const change = await open({ customer: PLAIN });
    await pick();
    expect(rate()).toBe(9.75);
    server.defaultList = null;
    await change({ customer: "" });
    expect(rate()).toBe(10);
    expect(tag()).toBeNull();
  });
  it("prices the additional unit when it is the default sales unit", async () => {
    server.defaultSalesUnit = BOX;
    await open({ customer: WHOLESALE });
    await pick();
    expect(getItems()[0]).toMatchObject({ sales_unit_id: BOX, rate: 200 });
  });
  it("prices the base unit and the additional unit alike when the unit is switched", async () => {
    await open({ customer: WHOLESALE });
    await pick();
    await unitTo(BOX);
    expect(rate()).toBe(200);
    await unitTo(PACKET);
    expect(rate()).toBe(9);
  });
  it.each([["exclusive", 10], ["inclusive", 9.5]] as const)("uses a tax-inclusive list only on a matching document (%s)", async (taxMode, expected) => {
    await open({ customer: INCLUSIVE, taxMode });
    await pick();
    expect(rate()).toBe(expected);
  });
  it.each([["exclusive", 9], ["inclusive", 11.2]] as const)("uses a tax-exclusive list only on a matching document (%s)", async (taxMode, expected) => {
    await open({ customer: WHOLESALE, taxMode });
    await pick();
    expect(rate()).toBe(expected);
  });
  it("drops the list price when the document changes to the other tax mode", async () => {
    const change = await open({ customer: WHOLESALE });
    await pick();
    await change({ taxMode: "inclusive" });
    expect(rate()).toBe(11.2);
    await change({ taxMode: "exclusive" });
    expect(rate()).toBe(9);
  });
});

describe("customer change on a draft", () => {
  it.each(["billing", "quotation", "sales_order"] as const)("%s reprices existing lines both ways", async (type) => {
    const change = await open({ type, customer: WHOLESALE });
    await pick();
    expect(rate()).toBe(9);
    await change({ customer: PLAIN });
    expect(rate()).toBe(10);
    expect(tag()).toBeNull();
    await change({ customer: RETAIL });
    expect(rate()).toBe(8);
    expect(tag()).toBeTruthy();
    await change({ customer: "" });
    expect(rate()).toBe(10);
  });
  it("uses the default list for a customer without a list", async () => {
    server.defaultList = { tax_inclusive: false, [PACKET]: 9.75 };
    const change = await open({ customer: WHOLESALE });
    await pick();
    await change({ customer: PLAIN });
    expect(rate()).toBe(9.75);
  });
  it("reprices an additional-unit line", async () => {
    const change = await open({ customer: WHOLESALE });
    await pick();
    await unitTo(BOX);
    await change({ customer: PLAIN });
    expect(getItems()[0]).toMatchObject({ sales_unit_id: BOX, rate: 230 });
    await change({ customer: WHOLESALE });
    expect(rate()).toBe(200);
  });
  it("never shows the previous customer's price while the new one loads, and ignores late answers", async () => {
    const change = await open({ customer: WHOLESALE });
    await pick();
    server.holdPrices = true;
    await change({ customer: RETAIL });
    expect(rate()).toBe(10);
    await change({ customer: WHOLESALE });
    expect(server.prices.map((p) => p.customer)).toEqual([RETAIL, WHOLESALE]);
    server.prices[1].go();
    await settle();
    server.prices[0].go();
    await settle();
    expect(rate()).toBe(9);
  });
  it.each(["billing", "quotation"] as const)("%s keeps a price typed by the user", async (documentType) => {
    const change = await open({ type: documentType, customer: WHOLESALE });
    await pick();
    await type("9", "7.5");
    await change({ customer: PLAIN });
    expect(rate()).toBe(7.5);
  });
});

describe("offers on list prices", () => {
  const withOffer = async (customer: number, totals: number[]) => {
    server.offer = 10;
    const change = await open({ customer, total: (n) => totals.push(n) });
    await pick();
    const qty = screen.getAllByRole("spinbutton")[0];
    fireEvent.change(qty, { target: { value: "1" } });
    return change;
  };
  // 12% tax is added to the discounted price: 9 - 10% = 8.10, with tax 9.072.
  const shows = (totals: number[], listRate: number) => waitFor(() => {
    expect(getItems()[0]).toMatchObject({ rate: listRate, discount_pct: 10 });
    expect(totals.at(-1)).toBeCloseTo(listRate * 0.9 * 1.12, 3);
  }, { timeout: 2000 });

  it("takes the offer off the list price, and off the normal price without a list", async () => {
    const totals: number[] = [];
    const change = await withOffer(WHOLESALE, totals);
    await shows(totals, 9);
    await change({ customer: PLAIN });
    await shows(totals, 10);
    await change({ customer: RETAIL });
    await shows(totals, 8);
    await change({ customer: WHOLESALE });
    await shows(totals, 9);
  });
  it("prices a Packet line and a Box line of one product separately", async () => {
    const totals: number[] = [];
    server.offer = 10;
    await open({ customer: WHOLESALE, total: (n) => totals.push(n), initialItems: [
      { product_id: 21, product_name: "Biscuit", qty: 1, rate: 9, sales_unit_id: PACKET, tax_pct: 0 },
      { product_id: 21, product_name: "Biscuit", qty: 1, rate: 200, sales_unit_id: BOX, tax_pct: 0 }] });
    await waitFor(() => expect(totals.at(-1)).toBeCloseTo(188.1, 3), { timeout: 2000 });
    expect(getItems().map((i) => i.rate)).toEqual([9, 200]);
  });
});

describe("reopened draft", () => {
  const saved: InitialItem[] = [{ product_id: 21, product_name: "Biscuit", qty: 1, rate: 9, discount_pct: 10,
    offer_discount: true, sales_unit_id: PACKET, tax_pct: 0 }];
  it("keeps its saved rate on opening and is repriced, without the old offer discount, when the customer changes", async () => {
    const change = await open({ customer: "" });
    await change({ customer: RETAIL, initialItems: saved });      // opening sets customer and lines together
    expect(getItems()[0]).toMatchObject({ rate: 9, discount_pct: 10 });
    await change({ customer: PLAIN, initialItems: saved });
    expect(getItems()[0]).toMatchObject({ rate: 10, discount_pct: 0 });
    await change({ customer: WHOLESALE, initialItems: saved });
    expect(rate()).toBe(9);
    await change({ customer: PLAIN, taxMode: "inclusive", initialItems: saved });
    expect(rate()).toBe(11.2);
  });
  it("never reprices a KOT line", async () => {
    const kot = [{ ...saved[0], kot_item_id: 4, discount_pct: 0 }];
    const change = await open({ customer: WHOLESALE, initialItems: kot });
    await change({ customer: PLAIN, initialItems: kot });
    expect(rate()).toBe(9);
  });
});

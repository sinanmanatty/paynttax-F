// @vitest-environment jsdom
// Sales Invoice: removing, clearing or changing the quantity of one row of a combo. Only the HTTP services are
// replaced; the offer service below refuses an incomplete combo the way the server does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useCallback, useState } from "react";

const PIECE = 1, BOX = 2, COMBO = 5;
const A = { id: 38, name: "Product A", unit_name: "Piece", selling_price_exc_tax: 15, selling_price_inc_tax: 15, is_inventory_tracked: false };
const SOAP = { id: 15, name: "Soap", unit_name: "Piece", selling_price_exc_tax: 40, selling_price_inc_tax: 40, is_inventory_tracked: false };
const LIST: Record<number, number> = { [A.id]: 13.5, [SOAP.id]: 30 };
const COMBO_RATE: Record<number, number> = { [A.id]: 9, [SOAP.id]: 24 };

const server = vi.hoisted(() => ({ products: [] as { id: number }[], priceList: true, refused: 0, scan: (async () => {}) as (code: string) => Promise<void>,
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("react-hot-toast", () => ({ default: server.toast }));
vi.mock("../common/ProductSearchInput", () => ({
  default: () => <span>search</span>,
  ensureSharedProducts: () => Promise.resolve(server.products), findProductByBarcode: () => undefined,
  findProductById: (id: number) => server.products.find((p) => p.id === id),
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [{ id: 1, name: "Piece" }, { id: 2, name: "Box" }] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({
  useBarcodeScanner: ({ onScan }: { onScan: (code: string) => Promise<void> }) => { server.scan = onScan; } }));
vi.mock("../../services/creations/taxService", () => ({ getAllTaxes: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/creations/taxComponentService", () => ({ getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null),
  resolveBatchForSale: () => Promise.resolve({ data: { data: { action: "none", batches: [] } } }) }));
vi.mock("../../services/inventory/bundleService", () => ({ getBundleByBarcode: () => Promise.resolve({ data: { data: {
  id: 5, name: "Test Combo Min", barcode: "CB-000002", price: 33, items: [{ product_id: 38, qty: 1 }, { product_id: 15, qty: 1 }] } } }) }));
vi.mock("../../services/inventory/StockService", () => ({
  getSalesStockAvailability: () => Promise.resolve({ data: { data: { available_base_qty: "999" } } }),
  getStockReport: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/creations/productUomService", () => ({ getProductUnits: () => Promise.resolve({ data: { base_unit_id: 1, data: [
  { unit_id: 2, is_active: true, sales_enabled: true, variable_package_size: false, default_conversion_factor: "12", sales_price: "150" }] } }) }));
vi.mock("../../services/inventory/uomV3Service", () => ({
  getInventoryFeatures: () => Promise.resolve({ data: { data: [{ feature: "PRICE_LISTS", effective: true }] } }),
  resolvePrice: (q: { product_id: number; unit_id?: number }) => Promise.resolve({ data: { data: q.unit_id === BOX
    ? { price: "150", tax_inclusive: false, source: "product_price" }
    : server.priceList ? { price: String(LIST[q.product_id]), tax_inclusive: false, source: "default_price_list" }
      : { price: String(q.product_id === A.id ? 15 : 40), tax_inclusive: false, source: "product_price" } } }),
}));
type Asked = { product_id: number; qty: number; sales_unit_id?: number; bundle_id?: number; bundle_instance_id?: string };
vi.mock("../../services/billing/offerResolutionService", () => ({
  resolveOffersBatch: (lines: Asked[], _customer: unknown, declined: number[]) => {
    const inCombo = (line: Asked) => Boolean(line.bundle_id) && !declined.includes(-Number(line.bundle_id));
    const sets = new Map<string, Record<number, number>>();
    lines.filter(inCombo).forEach((line) => sets.set(String(line.bundle_instance_id), {
      ...sets.get(String(line.bundle_instance_id)), [line.product_id]: line.qty }));
    if ([...sets.values()].some((set) => !set[A.id] || set[A.id] !== set[SOAP.id])) {
      server.refused += 1;
      return Promise.reject(new Error("Combo must contain every configured component"));
    }
    return Promise.resolve({ data: { data: lines.map((line) => inCombo(line)
      ? { applies: true, normal_rate: COMBO_RATE[line.product_id], offer_rate: COMBO_RATE[line.product_id], offer_percent: 0,
          eligible_qty: line.qty, reason: "ok", message: "" }
      : { applies: false, normal_rate: LIST[line.product_id], offer_percent: 0, eligible_qty: 0, reason: "no_selected_offer", message: "",
          removed_combo_rate: line.bundle_id ? COMBO_RATE[line.product_id] : null }) } });
  },
}));

import ProductTable, { type InitialItem } from "./ProductTable";
import { usePriceListResolver } from "./usePriceListResolver";
import { useOfferPreviews } from "../hooks/useOfferPreviews";

type Item = Asked & { rate: number; discount_pct: number; product_name: string; invoice_item_id?: number | null };
let getItems: () => Item[] = () => [];
let total = 0;
function Invoice({ initialItems, declined = [] }: { initialItems?: InitialItem[]; declined?: number[] }) {
  const resolver = usePriceListResolver("", "2026-12-24");
  const [items, setItems] = useState<Item[]>([]);
  const onGetItems = useCallback((fn: () => unknown[]) => { getItems = fn as () => Item[]; setItems(fn() as Item[]); }, []);
  const previews = useOfferPreviews(items, null, declined, [], "exclusive");
  return <ProductTable type="billing" taxMode="exclusive" initialItems={initialItems} onGetItems={onGetItems as never}
    offerPreviews={previews} declinedOfferCampaignIds={declined} resolveListPrice={resolver} priceCustomerId=""
    enableBarcodeScanner onTotalChange={(value) => { total = value; }} />;
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 330)); });
const show = () => getItems().map((i) => [i.product_name, i.qty, i.rate, i.bundle_id ? "combo" : "plain"]);
const WHOLE = [["Product A", 1, 9, "combo"], ["Soap", 1, 24, "combo"]];

async function scanned(declined: number[] = []) {
  const view = render(<Invoice declined={declined} />);
  await settle();
  await act(async () => { await server.scan("CB-000002"); });
  await settle();
  return view;
}
const saved = (more: Partial<InitialItem> = {}): InitialItem[] => [A, SOAP].map((p, i) => ({ product_id: p.id, product_name: p.name,
  qty: 1, unit: "Piece", rate: COMBO_RATE[p.id], bundle_id: COMBO, bundle_instance_id: "saved-1", bundle_name: "Test Combo Min",
  bundle_price: 33, invoice_item_id: 100 + i, ...more }) as InitialItem);
async function opened(items: InitialItem[]) { const view = render(<Invoice initialItems={items} />); await settle(); return view; }

const qtyBox = (row: number) => screen.getAllByRole("row")[row + 1].querySelectorAll("input[type=number]")[0] as HTMLInputElement;
const type = async (row: number, value: string) => { fireEvent.change(qtyBox(row), { target: { value } }); await settle(); };
const leave = async (row: number) => { fireEvent.blur(qtyBox(row)); await settle(); };
const remove = async (row: number) => { fireEvent.click(screen.getAllByRole("row")[row + 1].querySelector("button.text-red-400")!); await settle(); };

beforeEach(() => { server.products = [A, SOAP]; server.priceList = true; server.refused = 0; total = 0; });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("one row of a combo on the Sales Invoice", () => {
  it("removed: the other item goes to its normal list price, and the server is never sent a broken combo", async () => {
    await scanned();
    expect(show()).toEqual(WHOLE);
    await remove(1);
    expect(show()).toEqual([["Product A", 1, 13.5, "plain"]]);
    expect(total).toBe(13.5);
    expect(server.refused).toBe(0);
    expect(server.toast).toHaveBeenCalledExactlyOnceWith(
      "Test Combo Min is no longer complete, so its items are now at their normal price.", expect.anything());
  });

  it("removed in a shop without a price list: the other item goes to its own price", async () => {
    server.priceList = false;
    await scanned();
    await remove(0);
    expect(show()).toEqual([["Soap", 1, 40, "plain"]]);
  });

  it("cleared with x: the same, and the emptied row stays for another item", async () => {
    await scanned();
    fireEvent.click(screen.getAllByLabelText("Clear item")[0]);
    await settle();
    expect(show()).toEqual([["Soap", 1, 30, "plain"]]);
    expect(screen.getAllByText("search")).toHaveLength(1);
    expect(server.refused).toBe(0);
  });

  it("raised: the combo stays, the extra is a row of its own at the list price", async () => {
    await scanned();
    await type(0, "1");
    await type(0, "12");
    // Nothing moves while the quantity is being typed.
    expect(getItems().map((i) => i.qty)).toEqual([12, 1]);
    await leave(0);
    expect(show()).toEqual([...WHOLE, ["Product A", 11, 13.5, "plain"]]);
    expect(total).toBe(9 + 24 + 11 * 13.5);
    expect(server.toast).toHaveBeenCalledExactlyOnceWith(
      "The combo has only 1 Product A. The extra is added at its normal price.", expect.anything());
  });

  it("raised with an empty row in the table: the extra fills it", async () => {
    await scanned();
    fireEvent.click(screen.getByText(/add (new )?(row|item|line)/i));
    await settle();
    await type(1, "3");
    await leave(1);
    expect(show()).toEqual([...WHOLE, ["Soap", 2, 30, "plain"]]);
    expect(screen.queryByText("search")).toBeNull();
  });

  it("lowered: the combo ends, and the row keeps the quantity typed", async () => {
    await scanned();
    await type(0, "0.5");
    await leave(0);
    expect(show()).toEqual([["Product A", 0.5, 13.5, "plain"], ["Soap", 1, 30, "plain"]]);
  });

  it("left without a change stays in the combo", async () => {
    await scanned();
    await leave(0);
    expect(show()).toEqual(WHOLE);
    expect(server.toast).not.toHaveBeenCalled();
  });

  it("sold in another unit: the combo ends, the row takes that unit's price", async () => {
    await scanned();
    fireEvent.change(screen.getAllByLabelText("Sales unit")[0], { target: { value: String(BOX) } });
    await settle();
    expect(show()).toEqual([["Product A", 1, 150, "plain"], ["Soap", 1, 30, "plain"]]);
    expect(getItems()[0].sales_unit_id).toBe(BOX);
    expect(getItems()[1].sales_unit_id).toBe(PIECE);
    expect(server.refused).toBe(0);
  });

  it("after the combo's price was taken off: a typed price stays, the others are at the normal price", async () => {
    await scanned([-COMBO]);
    expect(getItems().map((i) => i.rate)).toEqual([13.5, 30]);
    fireEvent.change(screen.getAllByDisplayValue("13.5")[0], { target: { value: "11" } });
    await settle();
    await type(1, "2");
    await leave(1);
    expect(show()).toEqual([["Product A", 1, 11, "plain"], ["Soap", 2, 30, "plain"]]);
    expect(server.toast).not.toHaveBeenCalled();
  });

  it("in a saved draft: the item left keeps its saved line, the extra gets none", async () => {
    await opened(saved());
    await remove(1);
    expect(show()).toEqual([["Product A", 1, 13.5, "plain"]]);
    expect(getItems()[0].invoice_item_id).toBe(100);
    cleanup();
    await opened(saved());
    await type(1, "2");
    await leave(1);
    expect(show()).toEqual([...WHOLE, ["Soap", 1, 30, "plain"]]);
    expect(getItems().map((i) => i.invoice_item_id)).toEqual([100, 101, null]);
  });

  it("of a restaurant order: its frozen price is left alone", async () => {
    await opened(saved({ kot_item_id: 7 }));
    await remove(1);
    expect(show()).toEqual([["Product A", 1, 9, "combo"]]);
    expect(server.toast).not.toHaveBeenCalled();
  });

  it("without the item list: the other item is not sold at the combo's price as an ordinary item", async () => {
    server.products = [];
    await opened(saved());
    await remove(1);
    expect(show()).toEqual([["Product A", 1, 9, "combo"]]);
    expect(server.toast.error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("Remove all of its items"));
  });
});

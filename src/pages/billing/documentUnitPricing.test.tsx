// @vitest-environment jsdom
// Unit prices on the real Quotation and Sales Order pages. Only the HTTP client is replaced (by a small copy of the
// server's price rules), together with the page frame and the dialogs, which take no part in pricing.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

const PACKET = 21, BOX = 19, GRAM = 11, KG = 12;
const ANIL = 3, BINA = 4, CATHY = 5;
const UNITS = [{ id: PACKET, name: "Packet", short_name: "Pkt" }, { id: BOX, name: "Box", short_name: "Box" },
  { id: GRAM, name: "Gram", short_name: "Gm" }, { id: KG, name: "Kilogram", short_name: "Kg" },
  { id: 4, name: "Litre", short_name: "Ltr" }, { id: 2, name: "Dozen", short_name: "Doz" }];
const CUSTOMERS = [{ id: ANIL, name: "Anil" }, { id: BINA, name: "Bina" }, { id: CATHY, name: "Cathy" }];
const PRODUCTS = [
  { id: 21, name: "Biscuit", code: "SM-BISCUIT", unit_name: "Packet", unit_id: PACKET, stock_qty: 500, item_type: "product",
    selling_price_exc_tax: 10, selling_price_inc_tax: 11.2, sale_tax_percent: 12 },
  { id: 35, name: "Rice Premium Test", code: "SM-RICE", unit_name: "Gram", unit_id: GRAM, stock_qty: 0, item_type: "product",
    selling_price_exc_tax: 0.06, selling_price_inc_tax: 0.06, sale_tax_percent: 5 },
];
type Mapping = { unit_id: number; default_conversion_factor: string; sales_price: string | null; is_active: boolean;
  sales_enabled: boolean; variable_package_size: boolean };
const mapping = (unit_id: number, factor: string, sales_price: string | null = null, extra = {}): Mapping =>
  ({ unit_id, default_conversion_factor: factor, sales_price, is_active: true, sales_enabled: true, variable_package_size: false, ...extra });
type PriceQuery = { product_id: number; unit_id?: number; customer_id?: number; tax_mode: string };
type Saved = Record<string, unknown> & { items: Record<string, unknown>[] };
type List = { tax_inclusive: boolean; prices: Record<string, number> };

const server = vi.hoisted(() => ({
  base: {} as Record<number, number>, mappings: {} as Record<number, unknown[]>, defaultSalesUnit: {} as Record<number, number>,
  customerLists: {} as Record<number, unknown>, defaultList: null as unknown, documents: {} as Record<string, unknown>,
  holdPrices: false, prices: [] as { unit?: number; customer?: number; go: () => void }[],
  asked: [] as { product_id: number; unit_id?: number }[], posts: [] as { url: string; body: unknown }[],
}));

// Same order as services/billing/pricingService.resolve_price: customer list, default list, unit price, product price.
function resolvePrice(q: PriceQuery) {
  const unit = q.unit_id || server.base[q.product_id];
  for (const [list, source] of [[q.customer_id && server.customerLists[q.customer_id], "customer_price_list"],
                                [server.defaultList, "default_price_list"]] as [List | undefined, string][]) {
    const price = list?.prices[`${q.product_id}:${unit}`];
    if (price !== undefined) return { price: String(price), tax_inclusive: list!.tax_inclusive, source };
  }
  return { price: "0", tax_inclusive: false, source: "product_price" };
}

vi.mock("../../api/api", () => {
  const ok = (data: unknown) => Promise.resolve({ data });
  const get = (url: string, config?: { params?: PriceQuery }) => {
    if (url === "/pricing/resolve") {
      const q = config!.params!;
      server.asked.push(q);
      return new Promise((resolve) => {
        const go = () => resolve({ data: { data: resolvePrice(q) } });
        if (server.holdPrices) server.prices.push({ unit: q.unit_id, customer: q.customer_id, go }); else go();
      });
    }
    const units = url.match(/^\/product\/(\d+)\/units$/);
    if (units) return ok({ base_unit_id: server.base[+units[1]], data: server.mappings[+units[1]] || [],
      default_sales_unit_id: server.defaultSalesUnit[+units[1]] || server.base[+units[1]] });
    if (url === "/unit") return ok({ data: UNITS });
    if (url === "/product") return ok({ data: PRODUCTS });
    if (url === "/customer") return ok({ data: CUSTOMERS });
    if (url === "/inventory/feature-settings") return ok({ data: [{ feature: "PRICE_LISTS", effective: true }] });
    if (server.documents[url]) return ok({ data: server.documents[url] });
    return ok({ data: [] });
  };
  const write = (url: string, body: unknown) => { server.posts.push({ url, body }); return ok({ data: { quotation_no: "Q-1", order_no: "S-1" } }); };
  return { default: { get, post: write, put: write, delete: () => ok({}), patch: write } };
});
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/Billing/CustomerCreationDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/CreateItemDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/MoreSalesInfoDrawer", () => ({ default: () => null }));
vi.mock("../../components/common/DraftsModal", () => ({
  default: ({ onLoad }: { onLoad: (id: number) => void }) => <button onClick={() => onLoad(7)}>load draft 7</button> }));
vi.mock("../../components/billing&inventory/CreateSalesOrderFrommodal", () => ({
  default: ({ onConfirm }: { onConfirm: (customer: number, ids: number[]) => void }) =>
    <button onClick={() => onConfirm(BINA, [7])}>load quotation 7</button> }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: () => undefined }) }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));

import QuotationPage from "./QuotationPage";
import SalesOrderPage from "./SalesOrderPage";
import ProductTable, { type InitialItem } from "../../components/Billing/ProductTable";
import { loadInvoiceFromSource } from "../../services/billing/Mergeinvoicesources";

const settle = () => act(async () => { for (let i = 0; i < 4; i += 1) await new Promise((r) => setTimeout(r, 0)); });
const unitBox = (line = 0) => screen.getAllByLabelText("Sales unit")[line] as HTMLSelectElement;
const chosen = (line = 0) => unitBox(line).selectedOptions[0]?.textContent;
const offered = () => [...unitBox().options].filter((o) => !o.disabled).map((o) => o.textContent);
const setUnit = (unit: number, line = 0) => fireEvent.change(unitBox(line), { target: { value: String(unit) } });
const unitTo = async (unit: number, line = 0) => { setUnit(unit, line); await settle(); };
const taxMode = async (label: "Tax Included" | "Tax Excluded") => { fireEvent.click(screen.getByText(label)); await settle(); };
async function customer(name: string) {
  const field = screen.getByPlaceholderText("Type to search");
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: name } });
  fireEvent.click(await screen.findByText(name));
  await settle();
}
async function pick(name: string) {
  const field = screen.getByPlaceholderText("Search / Choose Item");
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: name } });
  const option = within(await waitFor(() => {
    const portal = document.getElementById("product-search-portal");
    if (!portal) throw new Error("no results yet");
    return portal;
  })).getByText(name);
  fireEvent.mouseDown(option);
  fireEvent.click(option);
  await settle();
}
/** What the line shows, by column title. */
function line(index = 0) {
  const heads = [...document.querySelectorAll("table thead th")].map((th) => th.textContent?.trim().toUpperCase());
  const cells = document.querySelectorAll("table tbody tr")[index].children;
  const number = (title: string) => {
    const cell = cells[heads.indexOf(title)];
    return Number((cell.querySelector("input") as HTMLInputElement | null)?.value ?? cell.textContent);
  };
  return { rate: number("RATE"), tax: number("TAX AMT"), total: number("TOTAL"),
    label: Boolean(cells[heads.indexOf("RATE")].querySelector("[data-testid=price-list-rate]")) };
}
const saveDraft = async () => { fireEvent.click(screen.getByText("Save Draft")); await settle(); return server.posts.at(-1) as { url: string; body: Saved }; };

const PAGES = [["Quotation", QuotationPage, "/quotation"], ["Sales Order", SalesOrderPage, "/sales-order"]] as const;

beforeEach(() => {
  const binaList: List = { tax_inclusive: true, prices: { [`21:${PACKET}`]: 9, [`21:${BOX}`]: 200 } };
  const anilList: List = { tax_inclusive: false, prices: { [`35:${KG}`]: 55 } };
  Object.assign(server, {
    base: { 21: PACKET, 35: GRAM }, mappings: { 21: [mapping(BOX, "24")], 35: [mapping(KG, "1000", "60")] }, defaultSalesUnit: {},
    customerLists: { [BINA]: binaList, [ANIL]: anilList }, defaultList: null, documents: {},
    holdPrices: false, prices: [], asked: [], posts: [],
  });
});
afterEach(cleanup);

describe.each(PAGES)("%s unit prices", (_name, Page, api) => {
  const open = async (who?: string, mode?: "Tax Included" | "Tax Excluded") => {
    render(<MemoryRouter><Page /></MemoryRouter>);
    await settle();
    if (mode) await taxMode(mode);
    if (who) await customer(who);
  };
  const oneOf = async (item: string) => {
    await pick(item);
    const qty = document.querySelectorAll("table tbody tr")[0].querySelector("input[type=number]")!;
    fireEvent.change(qty, { target: { value: "1" } });
    await settle();
  };

  it("first pick takes the base unit at the customer's list price", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    expect(chosen()).toBe("Packet");
    expect(line()).toEqual({ rate: 9, tax: 0.96, total: 9, label: true });
  });
  it("Packet to Box takes the list price of a Box, and back again (tax-inclusive list)", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    await unitTo(BOX);
    // 200 with 12% tax inside: 200 - 200 / 1.12 = 21.43
    expect(line()).toEqual({ rate: 200, tax: 21.43, total: 200, label: true });
    expect(server.asked.at(-1)).toMatchObject({ product_id: 21, unit_id: BOX });
    await unitTo(PACKET);
    expect(line()).toEqual({ rate: 9, tax: 0.96, total: 9, label: true });
  });
  it("Gram to Kilogram takes the list price of a Kilogram (tax-exclusive list)", async () => {
    await open("Anil", "Tax Excluded");
    await oneOf("Rice Premium Test");
    expect(chosen()).toBe("Gram");
    expect(line()).toMatchObject({ rate: 0.06, label: false });
    await unitTo(KG);
    expect(line()).toEqual({ rate: 55, tax: 2.75, total: 57.75, label: true });
    await unitTo(GRAM);
    expect(line()).toMatchObject({ rate: 0.06, label: false });
  });
  it.each([["Tax Excluded", 240, 28.8, 268.8], ["Tax Included", 268.8, 28.8, 268.8]] as const)(
    "without a list a Box has its normal price, no label (%s)", async (mode, rate, tax, total) => {
      await open("Cathy", mode);
      await oneOf("Biscuit");
      await unitTo(BOX);
      expect(line()).toEqual({ rate, tax, total, label: false });
    });
  it("without a list a Kilogram has the unit's own normal price", async () => {
    await open("Cathy", "Tax Excluded");
    await oneOf("Rice Premium Test");
    await unitTo(KG);
    expect(line()).toEqual({ rate: 60, tax: 3, total: 63, label: false });
  });
  it("falls back to the default list for the chosen unit, after the customer's own list", async () => {
    server.defaultList = { tax_inclusive: true, prices: { [`21:${BOX}`]: 210 } };
    await open("Cathy", "Tax Included");
    await oneOf("Biscuit");
    expect(line()).toMatchObject({ rate: 11.2, label: false });
    await unitTo(BOX);
    expect(line()).toMatchObject({ rate: 210, total: 210, label: true });
    await customer("Bina");
    expect(line()).toMatchObject({ rate: 200, label: true });
  });
  it("never uses a list of the other tax basis", async () => {
    await open("Bina", "Tax Excluded");
    await oneOf("Biscuit");
    await unitTo(BOX);
    expect(line()).toMatchObject({ rate: 240, label: false });
    cleanup();
    await open("Anil", "Tax Included");
    await oneOf("Rice Premium Test");
    await unitTo(KG);
    expect(line()).toMatchObject({ rate: 60, label: false });
  });
  it("reprices the Box when the customer changes", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    await unitTo(BOX);
    await customer("Cathy");
    expect(chosen()).toBe("Box");
    expect(line()).toEqual({ rate: 268.8, tax: 28.8, total: 268.8, label: false });
    await customer("Bina");
    expect(line()).toEqual({ rate: 200, tax: 21.43, total: 200, label: true });
  });
  it("reprices the Box when the tax mode changes", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    await unitTo(BOX);
    await taxMode("Tax Excluded");
    expect(chosen()).toBe("Box");
    expect(line()).toEqual({ rate: 240, tax: 28.8, total: 268.8, label: false });
    await taxMode("Tax Included");
    expect(line()).toEqual({ rate: 200, tax: 21.43, total: 200, label: true });
  });
  it("offers only the units configured and enabled for the item", async () => {
    server.mappings[21] = [mapping(BOX, "24"), mapping(2, "12", null, { sales_enabled: false }), mapping(4, "6", null, { is_active: false })];
    await open("Bina", "Tax Included");
    expect(screen.queryByLabelText("Sales unit")).toBeNull();      // nothing to choose before an item is picked
    await pick("Biscuit");
    expect(offered()).toEqual(["Packet", "Box"]);
  });
  it("offers no other unit for an item without a unit setup", async () => {
    server.base[21] = 0; server.mappings[21] = [];
    await open("Cathy", "Tax Excluded");
    await pick("Biscuit");
    expect(screen.queryByLabelText("Sales unit")).toBeNull();
    expect(document.querySelector("table tbody tr")!.textContent).toContain("Packet");
    expect(line().rate).toBe(10);
  });
  it("ignores late price answers after rapid unit changes, in any order", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    server.holdPrices = true;
    setUnit(BOX); setUnit(PACKET); setUnit(BOX); setUnit(PACKET);
    await settle();
    expect(server.prices.map((p) => p.unit)).toEqual([BOX, PACKET, BOX, PACKET]);
    expect(line()).toMatchObject({ rate: 11.2, label: false });     // the Packet's normal price while waiting
    server.prices[3].go(); await settle();
    expect(line()).toMatchObject({ rate: 9, label: true });
    for (const late of [2, 0, 1]) { server.prices[late].go(); await settle(); }
    expect(chosen()).toBe("Packet");
    expect(line()).toEqual({ rate: 9, tax: 0.96, total: 9, label: true });
  });
  it("ignores a Box price asked for the previous customer", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    server.holdPrices = true;
    await unitTo(BOX);
    await customer("Cathy");
    server.prices.forEach((p) => p.go());
    await settle();
    expect(line()).toMatchObject({ rate: 268.8, label: false });
  });
  it("keeps a price typed after the unit change, and drops it when the unit changes again", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    server.holdPrices = true;
    await unitTo(BOX);
    const rate = document.querySelectorAll("table tbody tr")[0].querySelectorAll("input[type=number]")[1];
    fireEvent.change(rate, { target: { value: "190" } });
    server.prices.forEach((p) => p.go());
    await settle();
    expect(line()).toMatchObject({ rate: 190, label: false });
    server.holdPrices = false;
    await unitTo(PACKET);
    expect(line()).toMatchObject({ rate: 9, label: true });
  });
  it("takes the item's default sales unit and its price on the first pick", async () => {
    server.defaultSalesUnit[35] = KG;
    await open("Anil", "Tax Excluded");
    await oneOf("Rice Premium Test");
    expect(chosen()).toBe("Kilogram");
    expect(line()).toEqual({ rate: 55, tax: 2.75, total: 57.75, label: true });
  });
  it("prices a Packet line and a Box line of one item separately", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    fireEvent.click(screen.getByText("Add New Row"));
    await settle();
    await pick("Biscuit");
    await unitTo(BOX, 1);
    expect([line(0).rate, line(1).rate]).toEqual([9, 200]);
  });
  it("saves the unit and the price shown", async () => {
    await open("Bina", "Tax Included");
    await oneOf("Biscuit");
    await unitTo(BOX);
    const sent = await saveDraft();
    expect(sent.url).toBe(api);
    expect(sent.body).toMatchObject({ customer_id: BINA, tax_mode: "inclusive", status: "draft",
      items: [{ product_id: 21, qty: 1, unit: "Box", rate: 200, tax_pct: 12 }] });
  });

  describe("reopened draft", () => {
    const reopen = async (unit: string, rate: number, customerId = BINA) => {
      server.documents[`${api}/7`] = { id: 7, customer_id: customerId, customer_name: customerId === BINA ? "Bina" : "Cathy",
        tax_mode: "inclusive", status: "draft",
        items: [{ product_id: 21, product_name: "Biscuit", product_code: "SM-BISCUIT", qty: 1, unit, rate, tax_pct: 12 }] };
      await open();
      fireEvent.click(screen.getByText("load draft 7"));
      await settle();
    };
    it("finds its unit again and keeps its saved price, then follows the customer", async () => {
      await reopen("Box", 195);
      expect(chosen()).toBe("Box");
      expect(line()).toMatchObject({ rate: 195, total: 195 });
      await customer("Cathy");
      expect(line()).toMatchObject({ rate: 268.8, label: false });
      await customer("Bina");
      expect(line()).toMatchObject({ rate: 200, label: true });
    });
    it("prices another unit from the item, not from the saved rate", async () => {
      await reopen("Box", 195, CATHY);
      await unitTo(PACKET);
      expect(line()).toMatchObject({ rate: 11.2, label: false });
      await unitTo(BOX);
      expect(line()).toMatchObject({ rate: 268.8, label: false });
    });
    it("keeps the saved price of a Box when the tax mode changes", async () => {
      await reopen("Box", 195);
      await taxMode("Tax Excluded");
      expect(line().rate).toBe(195);
    });
    it("keeps an old line whose unit the item does not have, and never prices it as another unit", async () => {
      await reopen("Dozen", 100);
      expect(unitBox().value).toBe("");
      expect(chosen()).toBe("Dozen (not set up for this item)");
      expect(offered()).toEqual(["Packet", "Box"]);
      await customer("Cathy");
      expect(line()).toMatchObject({ rate: 100, label: false });
      expect((await saveDraft()).body.items[0]).toMatchObject({ unit: "Dozen", rate: 100 });
    });
    it("prices such a line once a configured unit is chosen", async () => {
      await reopen("Dozen", 100);
      await unitTo(BOX);
      expect(line()).toMatchObject({ rate: 200, label: true });
    });
  });
});

describe("the unit on the way to the next document", () => {
  const box = { product_id: 21, product_name: "Biscuit", product_code: "SM-BISCUIT", qty: 2, unit: "Box", rate: 200, discount_pct: 0, tax_pct: 12 };
  it("a quotation's Box stays a Box at its quoted price in the sales order", async () => {
    server.documents["/quotation/7"] = { id: 7, quotation_no: "Q-7", customer_id: BINA, customer_name: "Bina", tax_mode: "inclusive", items: [box] };
    render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
    await settle();
    fireEvent.click(screen.getByText("load quotation 7"));
    await settle();
    expect(chosen()).toBe("Box");
    expect(line()).toMatchObject({ rate: 200, total: 400 });
    expect((await saveDraft()).body.items[0]).toMatchObject({ qty: 2, unit: "Box", rate: 200 });
  });
  const invoice = async (items: InitialItem[]) => {
    let getItems: () => unknown[] = () => [];
    render(<ProductTable type="billing" taxMode="inclusive" initialItems={items} onGetItems={(fn) => { getItems = fn as never; }} />);
    await settle();
    return getItems()[0];
  };
  it.each(["quotation", "sales_order"] as const)("a %s Box is invoiced as a Box, not as a Packet at the Box price", async (source) => {
    server.documents["/sale/from-source"] = { source_type: source, source_id: 7, tax_mode: "inclusive", items: [box] };
    const loaded = await loadInvoiceFromSource(source, 7);
    expect(await invoice(loaded!.items as InitialItem[])).toMatchObject({ sales_unit_id: BOX, unit: "Box", qty: 2, rate: 200 });
  });
  it("other billing lines without a unit id stay base-unit lines", async () => {
    expect(await invoice([{ ...box, rate: 9 }])).toMatchObject({ sales_unit_id: PACKET, qty: 2, rate: 9 });
  });
  it("an invoiced unit the item does not have falls back to the base unit, as before", async () => {
    expect(await invoice([{ ...box, unit: "Dozen", unit_by_name: true }])).toMatchObject({ sales_unit_id: PACKET, rate: 200 });
  });
});

// @vitest-environment jsdom
// Product units on Delivery Notes and Proforma Invoices, and on the Sales Invoice made from them, on the real pages.
// Only the HTTP client is replaced (by a small copy of the server's price and storage rules), together with the page
// frame and the dialogs. The server rules are tested in backend/tests/integration/test_dispatch_document_units.py.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import toast from "react-hot-toast";
import type { ReactNode } from "react";

const PACKET = 21, BOX = 19, KG = 12;
const BISCUIT = 21, RICE = 35;
const ANIL = 3, BINA = 4, CATHY = 5;

type Mode = "exclusive" | "inclusive";
type List = { tax_inclusive: boolean; prices: Record<string, number> };
type Line = { product_id: number; qty: number; unit: string; rate: number; sales_unit_id?: number };
type Body = { items: Line[]; tax_mode: Mode; customer_id?: number } & Record<string, unknown>;

const server = vi.hoisted(() => ({
  lists: {} as Record<number, unknown>, defaultList: null as unknown,
  documents: {} as Record<string, unknown>, saved: [] as { url: string; body: unknown }[],
}));

const UNITS = [{ id: 21, name: "Packet" }, { id: 19, name: "Box" }, { id: 11, name: "Gram" }, { id: 12, name: "Kilogram" },
  { id: 30, name: "Sack" }];
const CUSTOMERS = [{ id: 3, name: "Anil" }, { id: 4, name: "Bina" }, { id: 5, name: "Cathy" }];
const product = (id: number, name: string, unit_id: number, exc: number, inc: number, tax: number) => ({ id, name,
  code: name, unit_id, unit_name: UNITS.find((u) => u.id === unit_id)!.name, selling_price_exc_tax: exc,
  selling_price_inc_tax: inc, sale_tax_percent: tax, item_type: "product", stock_qty: 100000 });
const PRODUCTS = [product(21, "Biscuit", 21, 10, 11.2, 12), product(35, "Rice Premium Test", 11, 0.06, 0.06, 5)];
const mapping = (unit_id: number, factor: string, sales_price: string | null = null) => ({ unit_id,
  default_conversion_factor: factor, sales_price, is_active: true, sales_enabled: true, variable_package_size: false });
const UNIT_SETUP: Record<number, { base: number; data: ReturnType<typeof mapping>[] }> = {
  21: { base: 21, data: [mapping(19, "24")] },
  35: { base: 11, data: [mapping(12, "1000", "60")] },
};

const factor = (productId: number, unit: number) => unit === UNIT_SETUP[productId].base ? 1
  : Number(UNIT_SETUP[productId].data.find((m) => m.unit_id === unit)!.default_conversion_factor);
/** The unit's price without price lists: its own price, otherwise the product price times the factor. */
function normalPrice(productId: number, unit: number, mode: Mode) {
  const own = UNIT_SETUP[productId].data.find((m) => m.unit_id === unit)?.sales_price;
  const item = PRODUCTS.find((p) => p.id === productId)!;
  const base = mode === "inclusive" ? item.selling_price_inc_tax : item.selling_price_exc_tax;
  return own != null ? Number(own) : Math.round(base * factor(productId, unit) * 10000) / 10000;
}
/** Customer list, then default list, then the normal price (services/billing/pricingService.resolve_price). */
function resolvePrice(productId: number, unit: number, customer: number | undefined, mode: Mode) {
  for (const [list, source] of [[customer && server.lists[customer], "customer_price_list"],
                                [server.defaultList, "default_price_list"]] as [List | undefined, string][]) {
    const price = list?.prices[`${productId}:${unit}`];
    if (price !== undefined) return { price: String(price), tax_inclusive: list!.tax_inclusive, source };
  }
  return { price: String(normalPrice(productId, unit, mode)), tax_inclusive: mode === "inclusive", source: "product_price" };
}

vi.mock("../../api/api", () => {
  const ok = (data: unknown) => Promise.resolve({ data });
  const get = (url: string, config?: { params?: Record<string, unknown> }) => {
    if (url === "/pricing/resolve") {
      const q = config!.params as { product_id: number; unit_id?: number; customer_id?: number; tax_mode: Mode };
      return ok({ data: resolvePrice(q.product_id, q.unit_id || UNIT_SETUP[q.product_id].base, q.customer_id, q.tax_mode) });
    }
    const units = url.match(/^\/product\/(\d+)\/units$/);
    if (units) return ok({ base_unit_id: UNIT_SETUP[+units[1]].base, data: UNIT_SETUP[+units[1]].data,
      default_sales_unit_id: UNIT_SETUP[+units[1]].base });
    if (url === "/unit") return ok({ data: UNITS });
    if (url === "/product") return ok({ data: PRODUCTS });
    if (url === "/customer") return ok({ data: CUSTOMERS });
    if (url === "/inventory/feature-settings") return ok({ data: [{ feature: "PRICE_LISTS", effective: true }] });
    if (url.startsWith("/stock/sales-availability/")) return ok({ data: { available_base_qty: "1000000" } });
    if (url === "/sale/from-source") return ok({ data: server.documents[`invoice:${config!.params!.source_type}`] });
    if (url === "/delivery-note/from-source") return ok({ data: server.documents[`note:${config!.params!.source_type}`] });
    if (url === "/delivery-note/7" || url === "/proforma/7") return ok({ data: server.documents[url] });
    return ok({ data: [] });
  };
  const write = (url: string, body: Body) => {
    if (url === "/offers/resolve/batch") return ok({ data: (body as unknown as { lines: unknown[] }).lines.map(() => ({
      applies: false, normal_rate: 0, offer_rate: 0, offer_percent: 0, eligible_qty: 0 })) });
    // Asked 200 ms after every cart change, so it only shows up on a slow machine. It saves nothing.
    if (url === "/offers/cart-preview") return ok({ data: [] });
    server.saved.push({ url, body });
    const stored = { ...body, id: 7, status: "draft", items: body.items?.map((item, i) => ({ id: i + 1, ...item })) };
    if (url.startsWith("/delivery-note")) server.documents["/delivery-note/7"] = stored;
    if (url.startsWith("/proforma")) server.documents["/proforma/7"] = stored;
    return ok({ data: stored });
  };
  return { default: { get, post: write, put: write, delete: () => ok({}), patch: write } };
});
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/Billing/CustomerCreationDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/CreateItemDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/PaymentSection", () => ({ default: () => null }));
vi.mock("../../components/Billing/PriceApprovalPanel", () => ({ default: () => null }));
vi.mock("../../components/POS/ProformaHistoryModal", () => ({ default: () => null }));
vi.mock("../../components/Billing/MoreSalesInfoDrawer", () => ({ default: () => null }));
type Confirm = (type: string, customer: number, id: number | number[]) => void;
vi.mock("../../components/billing&inventory/Createinvoicefrommodal", () => ({
  default: ({ onConfirm }: { onConfirm: Confirm }) => <>
    {["delivery_note", "proforma", "quotation"].map((type) =>
      <button key={type} onClick={() => onConfirm(type, 5, 1)}>{`invoice from ${type}`}</button>)}
  </> }));
vi.mock("../../components/billing&inventory/Createdeliverynotefrommodal", () => ({
  default: ({ onConfirm }: { onConfirm: Confirm }) => <>
    {["sales_order", "quotation"].map((type) =>
      <button key={type} onClick={() => onConfirm(type, 5, [1])}>{`note from ${type}`}</button>)}
  </> }));
vi.mock("../../components/common/DraftsModal", () => ({
  default: ({ onLoad }: { onLoad: (id: number) => void }) => <button onClick={() => onLoad(7)}>load draft 7</button> }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: () => undefined }) }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));

import BillingPage from "./billingPage";
import DeliveryNotePage from "./DeliveryNotePage";
import ProformaInvoicePage from "./ProformaInvoicePage";

// Whole-page tests.
vi.setConfig({ testTimeout: 30_000 });

const settle = () => act(async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); });
const unitBox = (line = 0) => screen.getAllByLabelText("Sales unit")[line] as HTMLSelectElement;
const unitName = (line = 0) => unitBox(line).selectedOptions[0].textContent;
const offered = (line = 0) => [...unitBox(line).options].filter((o) => !o.disabled).map((o) => o.textContent);
const unitTo = async (unit: number, line = 0) => { fireEvent.change(unitBox(line), { target: { value: String(unit) } }); await settle(); };
const taxMode = async (label: "Tax Included" | "Tax Excluded") => { fireEvent.click(screen.getByText(label)); await settle(); };
async function customer(name: string) {
  const field = screen.getByPlaceholderText("Type to search");
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: name } });
  fireEvent.click(await screen.findByText(name));
  await settle();
}
async function pick(name: string) {
  const fields = screen.getAllByPlaceholderText("Search / Choose Item");
  const field = fields.find((f) => !(f as HTMLInputElement).value) || fields[0];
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
const heads = () => [...document.querySelectorAll("table thead th")].map((th) => th.textContent?.trim().toUpperCase());
const cell = (title: string, index = 0) => document.querySelectorAll("table tbody tr")[index].children[heads().indexOf(title)];
const number = (title: string, index = 0) => Number((cell(title, index).querySelector("input") as HTMLInputElement | null)?.value
  ?? cell(title, index).textContent);
const rate = (index = 0) => number("RATE", index);
const total = (index = 0) => number("TOTAL", index);
const baseQty = (index = 0) => cell("UNIT", index).querySelector('[data-testid="base-qty-preview"]')?.textContent?.trim();
const type = async (title: string, value: string, index = 0) => {
  fireEvent.change(cell(title, index).querySelector("input")!, { target: { value } }); await settle();
};
const click = async (text: string) => { fireEvent.click(screen.getByText(text)); await settle(); };
const saveDraft = async () => {
  const before = server.saved.length;
  await click("Save Draft");
  await waitFor(() => expect(server.saved.length).toBe(before + 1));
  await settle();
  return server.saved.at(-1)!.body as Body;
};
const open = async (Page: () => ReactNode) => { cleanup(); render(<MemoryRouter><Page /></MemoryRouter>); await settle(); };

const header = { customer_id: CATHY, customer_name: "Cathy", employee_id: 1, stock_location_id: 1, tax_mode: "exclusive",
  currency: "INR", trn_no: "", phone: "", email: "", branch_id: null, branch_name: "" };
const sourceLine = (productId: number, unit: string, lineRate: number, qty = 2) => ({ product_id: productId,
  product_name: PRODUCTS.find((p) => p.id === productId)!.name, product_code: "", qty, unit, rate: lineRate,
  discount_pct: 0, tax_pct: PRODUCTS.find((p) => p.id === productId)!.sale_tax_percent });

beforeEach(() => {
  const bina: List = { tax_inclusive: true, prices: { [`${BISCUIT}:${PACKET}`]: 9, [`${BISCUIT}:${BOX}`]: 200 } };
  const anil: List = { tax_inclusive: false, prices: { [`${RICE}:${KG}`]: 55 } };
  Object.assign(server, { lists: { [BINA]: bina, [ANIL]: anil }, defaultList: null, documents: {}, saved: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe.each([["Delivery Note", DeliveryNotePage], ["Proforma Invoice", ProformaInvoicePage]] as const)(
  "%s units", (_title, Page) => {
    const start = async (name = "Cathy", item = "Biscuit") => {
      await open(Page); await customer(name); await pick(item); await type("QTY", "1");
    };

    it("offers only the product's sales units, starting at the base unit", async () => {
      await start();
      expect(offered()).toEqual(["Packet", "Box"]);
      expect([unitName(), rate()]).toEqual(["Packet", 10]);
    });

    it("takes each unit's price and base quantity however often the unit is switched", async () => {
      await start();
      await type("QTY", "2");
      for (let i = 0; i < 3; i += 1) {
        await unitTo(BOX);
        expect([rate(), total(), baseQty()]).toEqual([240, 537.6, "Approx. base qty: 48"]);
        await unitTo(PACKET);
        expect([rate(), total(), baseQty()]).toEqual([10, 22.4, "Approx. base qty: 2"]);
      }
      await unitTo(BOX);
      expect((await saveDraft()).items[0]).toMatchObject({ unit: "Box", qty: 2, rate: 240 });
    });

    it("prices a new line by the tax mode", async () => {
      await start();
      await taxMode("Tax Included");
      expect([rate(), total()]).toEqual([11.2, 11.2]);
      await unitTo(BOX);
      expect([rate(), total()]).toEqual([268.8, 268.8]);
      await taxMode("Tax Excluded");
      expect([rate(), total()]).toEqual([240, 268.8]);
    });

    it("applies the customer's price list, then the default list, then the normal price", async () => {
      await start("Bina");
      await taxMode("Tax Included");
      await waitFor(() => expect(rate()).toBe(9));
      await unitTo(BOX);
      expect(rate()).toBe(200);
      await customer("Cathy");
      expect(rate()).toBe(268.8);
      server.defaultList = { tax_inclusive: true, prices: { [`${BISCUIT}:${BOX}`]: 230 } };
      await customer("Anil");
      expect(rate()).toBe(230);
    });

    it("applies a price list to the unit it names only", async () => {
      await start("Anil", "Rice Premium Test");
      expect([unitName(), rate()]).toEqual(["Gram", 0.06]);
      await unitTo(KG);
      expect(rate()).toBe(55);
    });

    it("reopens with unit and rate, keeps the rate on a tax mode change and reprices on a unit change", async () => {
      await start();
      await unitTo(BOX);
      await saveDraft();
      await open(Page);
      await click("load draft 7");
      expect([unitName(), rate()]).toEqual(["Box", 240]);
      await taxMode("Tax Included");
      expect([rate(), total()]).toEqual([240, 240]);
      await unitTo(PACKET);
      expect(rate()).toBe(11.2);
      await unitTo(BOX);
      expect(rate()).toBe(268.8);
      await customer("Bina");
      expect(rate()).toBe(200);
    });
  });

describe("Delivery Note from a source document", () => {
  it.each(["sales_order", "quotation"])("keeps the %s line's unit, rate and base quantity", async (source) => {
    server.documents[`note:${source}`] = { ...header, source_type: source, source_ids: [1], source_nos: ["1"],
      items: [sourceLine(BISCUIT, "Box", 240), sourceLine(BISCUIT, "Packet", 10, 3)] };
    await open(DeliveryNotePage);
    await click(`note from ${source}`);
    expect([unitName(0), rate(0), baseQty(0)]).toEqual(["Box", 240, "Approx. base qty: 48"]);
    expect([unitName(1), rate(1), baseQty(1)]).toEqual(["Packet", 10, "Approx. base qty: 3"]);
    const sent = await saveDraft();
    expect(sent.items.map((i) => [i.unit, i.qty, i.rate])).toEqual([["Box", 2, 240], ["Packet", 3, 10]]);
  });

  it("keeps an unknown unit as written, also when the same item is added again", async () => {
    server.documents["note:sales_order"] = { ...header, source_type: "sales_order", source_ids: [1], source_nos: ["1"],
      items: [sourceLine(BISCUIT, "Crate", 500)] };
    await open(DeliveryNotePage);
    await click("note from sales_order");
    expect(unitName()).toBe("Crate (not set up for this item)");
    await click("Add New Row");
    await pick("Biscuit");
    expect([unitName(0), rate(0), unitName(1)]).toEqual(["Crate (not set up for this item)", 500, "Packet"]);
  });
});

describe.each([["delivery_note"], ["proforma"]])("Sales Invoice from a %s", (source) => {
  const load = async (lines: unknown[]) => {
    server.documents[`invoice:${source}`] = { ...header, source_type: source, source_id: 1, source_no: "1", items: lines };
    await open(BillingPage);
    await click(`invoice from ${source}`);
  };

  it("bills the unit of the source line, so 2 Box are 48 base units", async () => {
    await load([sourceLine(BISCUIT, "Box", 240), sourceLine(BISCUIT, "Packet", 10, 3)]);
    expect([unitName(0), rate(0), baseQty(0)]).toEqual(["Box", 240, "Approx. base qty: 48"]);
    expect((await saveDraft()).items).toMatchObject([
      { sales_unit_id: BOX, qty: 2, rate: 240 }, { sales_unit_id: PACKET, qty: 3, rate: 10 }]);
  });

  it("does not save a unit it cannot match as base units; the user chooses one", async () => {
    const error = vi.spyOn(toast, "error");
    await load([sourceLine(BISCUIT, "Crate", 500)]);
    expect(unitName()).toBe("Crate (not set up for this item)");
    await click("Save Draft");
    expect(error).toHaveBeenCalledWith("Choose a sales unit for Biscuit before saving.");
    expect(server.saved).toHaveLength(0);
    await unitTo(BOX);
    expect((await saveDraft()).items[0]).toMatchObject({ sales_unit_id: BOX, rate: 240 });
  });
});

describe("Sales Invoice from a quotation", () => {
  it("still reads a unit it cannot match as the base unit, as before", async () => {
    server.documents["invoice:quotation"] = { ...header, source_type: "quotation", source_id: 1, source_no: "1",
      items: [sourceLine(BISCUIT, "Crate", 500)] };
    await open(BillingPage);
    await click("invoice from quotation");
    expect([unitName(), rate()]).toEqual(["Packet", 500]);
    expect((await saveDraft()).items[0]).toMatchObject({ sales_unit_id: PACKET });
  });
});

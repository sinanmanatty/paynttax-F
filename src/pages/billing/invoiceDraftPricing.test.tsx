// @vitest-environment jsdom
// Reopened Sales Invoice drafts on the real Sales Invoice page. Only the HTTP client is replaced (by a small copy of
// the server's price, offer and draft rules), together with the page frame and the dialogs, which take no part in
// pricing. The server rules themselves are tested in backend/tests/integration/test_invoice_draft_pricing.py.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

const PACKET = 21, BOX = 19, GRAM = 11, KG = 12, SACK = 30;
const BISCUIT = 21, RICE = 35, FLOUR = 40;
const ANIL = 3, BINA = 4, CATHY = 5;

type Line = { product_id: number; qty: number; rate: number; discount_pct: number; sales_unit_id?: number; unit?: string;
  package_content_qty?: string; server_offer_preview?: boolean };
type Mode = "exclusive" | "inclusive";
type List = { tax_inclusive: boolean; prices: Record<string, number> };

const server = vi.hoisted(() => ({
  lists: {} as Record<number, unknown>, defaultList: null as unknown, offer: 0, holdOffers: false, taxes: [] as unknown[],
  draft: null as unknown, saved: [] as unknown[],
}));

const UNITS = [{ id: 21, name: "Packet" }, { id: 19, name: "Box" }, { id: 11, name: "Gram" }, { id: 12, name: "Kilogram" },
  { id: 30, name: "Sack" }];
const CUSTOMERS = [{ id: 3, name: "Anil" }, { id: 4, name: "Bina" }, { id: 5, name: "Cathy" }];
const product = (id: number, name: string, unit_id: number, exc: number, inc: number, tax: number) => ({ id, name,
  code: name, unit_id, unit_name: UNITS.find((u) => u.id === unit_id)!.name, selling_price_exc_tax: exc,
  selling_price_inc_tax: inc, sale_tax_percent: tax, item_type: "product", stock_qty: 100000 });
const PRODUCTS = [product(21, "Biscuit", 21, 10, 11.2, 12), product(35, "Rice Premium Test", 11, 0.06, 0.06, 5),
  product(40, "Flour", 11, 0.05, 0.05, 0)];
const mapping = (unit_id: number, factor: string, sales_price: string | null = null, extra = {}) => ({ unit_id,
  default_conversion_factor: factor, sales_price, is_active: true, sales_enabled: true, variable_package_size: false, ...extra });
const UNIT_SETUP: Record<number, { base: number; data: ReturnType<typeof mapping>[] }> = {
  21: { base: 21, data: [mapping(19, "24")] },
  35: { base: 11, data: [mapping(12, "1000", "60")] },
  40: { base: 11, data: [mapping(30, "500", null, { conversion_mode: "EDITABLE" })] },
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
function appliedPrice(productId: number, unit: number, customer: number | undefined, mode: Mode) {
  const found = resolvePrice(productId, unit, customer, mode);
  return found.source !== "product_price" && found.tax_inclusive === (mode === "inclusive")
    ? Number(found.price) : normalPrice(productId, unit, mode);
}
/** What PUT /sale does with a draft: with an offer the server price and offer win; an offer discount without an
 *  offer is dropped; anything else is stored as sent. */
function store(body: { customer_id?: number; tax_mode: Mode; items: Line[] } & Record<string, unknown>) {
  server.saved.push(body);
  const items = body.items.map((line, index) => {
    const unit = line.sales_unit_id || UNIT_SETUP[line.product_id].base;
    const priced = server.offer > 0
      ? { rate: appliedPrice(line.product_id, unit, body.customer_id, body.tax_mode), discount_pct: server.offer,
          promotion_snapshot: { campaign_id: 1, campaign_name: "Ten" } }
      : { rate: line.rate, discount_pct: line.server_offer_preview ? 0 : line.discount_pct, promotion_snapshot: null };
    return { id: index + 1, ...line, unit: UNITS.find((u) => u.id === unit)!.name, entered_unit_id: unit,
      tax_pct: PRODUCTS.find((p) => p.id === line.product_id)!.sale_tax_percent,
      product_name: PRODUCTS.find((p) => p.id === line.product_id)!.name, ...priced };
  });
  server.draft = { ...body, id: 7, status: "draft", invoice_no: null, items };
  return server.draft;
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
    if (url === "/tax-components") return ok({ data: server.taxes });
    if (url === "/inventory/feature-settings") return ok({ data: [{ feature: "PRICE_LISTS", effective: true }] });
    if (url.startsWith("/stock/sales-availability/")) return ok({ data: { available_base_qty: "1000000" } });
    if (url === "/sale/7") return ok({ data: server.draft });
    return ok({ data: [] });
  };
  const post = (url: string, body: never) => {
    if (url === "/offers/resolve/batch") {
      const q = body as { lines: { product_id: number; qty: number; sales_unit_id?: number }[]; customer_id?: number; tax_mode: Mode };
      if (server.holdOffers) return new Promise(() => undefined);
      return ok({ data: q.lines.map((line) => {
        const normal = appliedPrice(line.product_id, line.sales_unit_id || UNIT_SETUP[line.product_id].base,
          q.customer_id, q.tax_mode);
        return { applies: server.offer > 0, normal_rate: normal, offer_rate: normal * (1 - server.offer / 100),
          offer_percent: server.offer, eligible_qty: server.offer > 0 ? line.qty : 0, reason: "ok", message: "" };
      }) });
    }
    if (url === "/sale") return ok({ data: store(body) });
    return ok({ data: [] });
  };
  const put = (url: string, body: never) => ok({ data: url === "/sale/7" ? store(body) : [] });
  return { default: { get, post, put, delete: () => ok({}), patch: put } };
});
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/Billing/CustomerCreationDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/CreateItemDrawer", () => ({ default: () => null }));
vi.mock("../../components/Billing/PaymentSection", () => ({ default: () => null }));
vi.mock("../../components/Billing/PriceApprovalPanel", () => ({ default: () => null }));
vi.mock("../../components/billing&inventory/Createinvoicefrommodal", () => ({ default: () => null }));
vi.mock("../../components/Billing/MoreSalesInfoDrawer", () => ({
  default: ({ onFormChange }: { onFormChange: (key: string, value: unknown) => void }) =>
    <button onClick={() => { onFormChange("employee_id", 1); onFormChange("stock_location_id", 1); }}>set employee</button> }));
vi.mock("../../components/common/DraftsModal", () => ({
  default: ({ onLoad }: { onLoad: (id: number) => void }) => <button onClick={() => onLoad(7)}>load draft 7</button> }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: () => undefined }) }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));

import BillingPage from "./billingPage";

// Whole-page tests that wait for each debounced offer preview.
vi.setConfig({ testTimeout: 30_000 });

const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0)); });
// Offer previews are requested 300 ms after the lines change.
const preview = () => act(async () => { await new Promise((r) => setTimeout(r, 340)); });
const unitBox = (line = 0) => screen.getAllByLabelText("Sales unit")[line] as HTMLSelectElement;
const unitTo = async (unit: number, line = 0) => { fireEvent.change(unitBox(line), { target: { value: String(unit) } }); await settle(); await preview(); };
const taxMode = async (label: "Tax Included" | "Tax Excluded") => { fireEvent.click(screen.getByText(label)); await settle(); await preview(); };
async function customer(name: string) {
  const field = screen.getByPlaceholderText("Type to search");
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: name } });
  fireEvent.click(await screen.findByText(name));
  await settle(); await preview();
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
const heads = () => [...document.querySelectorAll("table thead th")].map((th) => th.textContent?.trim().toUpperCase());
const cell = (title: string, index = 0) => document.querySelectorAll("table tbody tr")[index].children[heads().indexOf(title)];
/** What the line shows, by column title. */
function line(index = 0) {
  const number = (title: string) => Number((cell(title, index).querySelector("input") as HTMLInputElement | null)?.value
    ?? cell(title, index).textContent);
  return { rate: number("RATE"), discount: number("DIS %"), tax: number("TAX AMT"), total: number("TOTAL") };
}
const type = async (title: string, value: string, index = 0) => {
  fireEvent.change(cell(title, index).querySelector("input")!, { target: { value } }); await settle(); await preview();
};
const saveDraft = async () => {
  const before = server.saved.length;
  fireEvent.click(screen.getByText("Save Draft"));
  await waitFor(() => expect(server.saved.length).toBe(before + 1));
  await settle(); await preview();
  return server.saved.at(-1) as { items: Line[]; tax_mode: Mode; customer_id?: number };
};

const open = async () => { render(<MemoryRouter><BillingPage /></MemoryRouter>); await settle(); };
const reopen = async () => {
  cleanup();
  await open();
  fireEvent.click(screen.getByText("load draft 7"));
  await settle(); await preview(); await settle();
};
type Spec = [productId: number, unit: number, rate: number, extra?: Record<string, unknown>];
/** A draft as the server returns it, then opened on a fresh page. */
async function openDraft(lines: Spec[], { customer_id = CATHY, tax_mode = "exclusive" as Mode } = {}) {
  server.draft = { id: 7, status: "draft", invoice_no: null, customer_id, employee_id: 1, stock_location_id: 1,
    customer_name: CUSTOMERS.find((c) => c.id === customer_id)!.name, tax_mode, payment_method: "CASH",
    items: lines.map(([productId, unit, rate, extra], index) => ({ id: index + 1, product_id: productId,
      product_name: PRODUCTS.find((p) => p.id === productId)!.name, qty: 1, rate, discount_pct: 0,
      tax_pct: PRODUCTS.find((p) => p.id === productId)!.sale_tax_percent, entered_unit_id: unit,
      unit: UNITS.find((u) => u.id === unit)!.name, ...extra })) };
  await reopen();
}
const offerLine = { discount_pct: 10, promotion_snapshot: { campaign_id: 1, campaign_name: "Ten" } };

beforeEach(() => {
  const bina: List = { tax_inclusive: true, prices: { [`${BISCUIT}:${PACKET}`]: 9, [`${BISCUIT}:${BOX}`]: 200 } };
  const anil: List = { tax_inclusive: false, prices: { [`${RICE}:${KG}`]: 55 } };
  Object.assign(server, { lists: { [BINA]: bina, [ANIL]: anil }, defaultList: null, offer: 0, holdOffers: false,
    taxes: [], draft: null, saved: [] });
});
afterEach(cleanup);

describe("save and reopen", () => {
  it.each([["Box", BOX, 240, 268.8], ["Packet", PACKET, 10, 11.2]] as const)(
    "a new %s draft keeps unit, quantity, rate, tax and total", async (name, unit, rate, total) => {
      await open();
      fireEvent.click(screen.getByText("More Info"));
      fireEvent.click(screen.getByText("set employee"));
      await customer("Cathy");
      await pick("Biscuit");
      await unitTo(unit);
      await type("QTY", "2");
      const sent = await saveDraft();
      expect(sent.items[0]).toMatchObject({ sales_unit_id: unit, qty: 2, rate });
      await reopen();
      expect(unitBox().selectedOptions[0].textContent).toBe(name);
      expect(line()).toMatchObject({ rate, total: total * 2 });
      expect((await saveDraft()).items[0]).toMatchObject({ sales_unit_id: unit, qty: 2, rate, discount_pct: 0 });
    });
});

describe("tax mode change on a reopened draft", () => {
  it.each([[BOX, 240], [PACKET, 10]])("excluded to included keeps the saved rate (unit %i)", async (unit, rate) => {
    await openDraft([[BISCUIT, unit, rate]]);
    await taxMode("Tax Included");
    expect(line()).toMatchObject({ rate, total: rate });
    expect(line().tax).toBeCloseTo(rate - rate / 1.12, 2);
    await taxMode("Tax Excluded");
    expect(line()).toMatchObject({ rate, total: Math.round(rate * 112) / 100 });
    expect((await saveDraft()).items[0]).toMatchObject({ sales_unit_id: unit, rate });
  });
  it.each([[BOX, 268.8], [PACKET, 11.2]])("included to excluded keeps the saved rate (unit %i)", async (unit, rate) => {
    await openDraft([[BISCUIT, unit, rate]], { tax_mode: "inclusive" });
    for (let i = 0; i < 3; i += 1) { await taxMode("Tax Excluded"); await taxMode("Tax Included"); }
    await taxMode("Tax Excluded");
    expect(line().rate).toBe(rate);
    expect(line().total).toBeCloseTo(rate * 1.12, 2);
  });
  it("is not disturbed by tax components that arrive after the draft", async () => {
    server.taxes = [{ id: 1, tax_id: 1, component_name: "CGST", rate: 6, sales_rate: 6 }];
    await openDraft([[BISCUIT, BOX, 240, { tax_id: 1 }]]);
    expect(line().rate).toBe(240);
  });
});

describe("unit change on a reopened draft", () => {
  it.each([["exclusive", 240, 10], ["inclusive", 268.8, 11.2]] as const)(
    "Box to Packet and back takes each unit's own price (%s)", async (mode, box, packet) => {
      await openDraft([[BISCUIT, BOX, box]], { tax_mode: mode });
      await unitTo(PACKET);
      expect(line().rate).toBe(packet);
      expect((await saveDraft()).items[0]).toMatchObject({ sales_unit_id: PACKET, rate: packet });
      await unitTo(BOX);
      expect(line().rate).toBe(box);
    });
  it("Packet to Box takes the Box price", async () => {
    await openDraft([[BISCUIT, PACKET, 10]]);
    await unitTo(BOX);
    expect(line()).toMatchObject({ rate: 240 });
  });
  it("repeated switching never multiplies the factor in", async () => {
    await openDraft([[BISCUIT, BOX, 240]]);
    for (const [label, packet, box] of [["Tax Excluded", 10, 240], ["Tax Included", 11.2, 268.8],
      ["Tax Excluded", 10, 240], ["Tax Included", 11.2, 268.8]] as const) {
      await taxMode(label);
      for (let i = 0; i < 3; i += 1) {
        await unitTo(PACKET);
        expect(line().rate).toBe(packet);
        await unitTo(BOX);
        expect(line().rate).toBe(box);
      }
    }
  });
  it("uses the customer's list price for the new unit", async () => {
    await openDraft([[BISCUIT, BOX, 200]], { customer_id: BINA, tax_mode: "inclusive" });
    await unitTo(PACKET);
    expect(line().rate).toBe(9);
    await unitTo(BOX);
    expect(line().rate).toBe(200);
  });
  it("prices new package content from the product price, not from the saved rate", async () => {
    await openDraft([[FLOUR, SACK, 25, { package_content_qty: "500" }]]);
    const content = screen.getByLabelText("Actual content per package");
    fireEvent.change(content, { target: { value: "400" } });
    await settle();
    expect(line().rate).toBe(20);
  });
});

describe("customer change on a reopened draft", () => {
  it("drops the previous customer's list price and takes the new one", async () => {
    await openDraft([[BISCUIT, BOX, 200]], { customer_id: BINA, tax_mode: "inclusive" });
    expect(line().rate).toBe(200);
    await customer("Cathy");
    expect(line().rate).toBe(268.8);
    await customer("Bina");
    expect(line().rate).toBe(200);
  });
  it("takes the chosen customer's list price for a Kilogram line", async () => {
    await openDraft([[RICE, KG, 60]]);
    await customer("Anil");
    expect(line().rate).toBe(55);
  });
  it("falls back to the default list", async () => {
    server.defaultList = { tax_inclusive: false, prices: { [`${BISCUIT}:${BOX}`]: 230 } };
    await openDraft([[BISCUIT, BOX, 200]], { customer_id: BINA });
    await customer("Cathy");
    expect(line().rate).toBe(230);
  });
  it("uses the normal price when no list applies on this tax basis", async () => {
    await openDraft([[BISCUIT, BOX, 240]]);
    await customer("Bina");
    expect(line().rate).toBe(240);
  });
});

describe("offers and discounts on a reopened draft", () => {
  it("applies the offer once, however often the draft is saved and reopened", async () => {
    server.offer = 10;
    await openDraft([[BISCUIT, BOX, 240, offerLine]]);
    for (let i = 0; i < 2; i += 1) {
      expect(line()).toMatchObject({ rate: 240, discount: 10, total: 241.92 });
      expect((await saveDraft()).items[0]).toMatchObject({ rate: 240, discount_pct: 10, server_offer_preview: true });
      await reopen();
    }
  });
  it("shows the offer price of the new tax mode and unit, as the server will save it", async () => {
    server.offer = 10;
    await openDraft([[BISCUIT, BOX, 240, offerLine]]);
    await taxMode("Tax Included");
    expect(line()).toMatchObject({ rate: 268.8, discount: 10, total: 241.92 });
    await unitTo(PACKET);
    expect(line()).toMatchObject({ rate: 11.2, discount: 10 });
    expect((await saveDraft()).items[0]).toMatchObject({ sales_unit_id: PACKET, rate: 11.2, discount_pct: 10 });
  });
  it("uses the customer's list price under the offer", async () => {
    server.offer = 10;
    await openDraft([[BISCUIT, BOX, 200, offerLine]], { customer_id: BINA, tax_mode: "inclusive" });
    expect(line()).toMatchObject({ rate: 200, discount: 10, total: 180 });
    await customer("Cathy");
    expect(line()).toMatchObject({ rate: 268.8, discount: 10, total: 241.92 });
  });
  it("removes the saved offer discount when the offer no longer applies", async () => {
    await openDraft([[BISCUIT, BOX, 240, offerLine]]);
    expect(line()).toMatchObject({ rate: 240, discount: 0, total: 268.8 });
    expect((await saveDraft()).items[0]).toMatchObject({ rate: 240, discount_pct: 0 });
  });
  it("saves it as an offer discount while the preview has not answered", async () => {
    server.holdOffers = true;
    await openDraft([[BISCUIT, BOX, 240, offerLine]]);
    expect(line().discount).toBe(10);
    expect((await saveDraft()).items[0]).toMatchObject({ discount_pct: 10, server_offer_preview: true });
  });
  it("keeps the discount of a free line", async () => {
    await openDraft([[BISCUIT, PACKET, 10, { discount_pct: 100,
      promotion_snapshot: { campaign_id: 2, campaign_name: "Free", is_reward: true } }]]);
    expect(line()).toMatchObject({ discount: 100, total: 0 });
    expect((await saveDraft()).items[0]).toMatchObject({ discount_pct: 100, server_offer_preview: false });
  });
  it("keeps a manual discount through reopening, tax mode and unit changes", async () => {
    await openDraft([[BISCUIT, BOX, 240, { discount_pct: 5 }]]);
    expect(line()).toMatchObject({ discount: 5, total: 255.36 });
    await taxMode("Tax Included");
    expect(line()).toMatchObject({ rate: 240, discount: 5, total: 228 });
    await unitTo(PACKET);
    expect(line()).toMatchObject({ rate: 11.2, discount: 5 });
    expect((await saveDraft()).items[0]).toMatchObject({ discount_pct: 5, server_offer_preview: false });
  });
});

describe("several products in different units", () => {
  it("each line keeps its own price, and a change touches only its line", async () => {
    await openDraft([[BISCUIT, BOX, 240], [BISCUIT, PACKET, 10], [RICE, KG, 60]]);
    await taxMode("Tax Included");
    expect([0, 1, 2].map((i) => line(i).rate)).toEqual([240, 10, 60]);
    await unitTo(PACKET, 0);
    expect([0, 1, 2].map((i) => line(i).rate)).toEqual([11.2, 10, 60]);
    await unitTo(GRAM, 2);
    expect([0, 1, 2].map((i) => line(i).rate)).toEqual([11.2, 10, 0.06]);
    const sent = await saveDraft();
    expect(sent.items.map((i) => [i.sales_unit_id, i.rate])).toEqual([[PACKET, 11.2], [PACKET, 10], [GRAM, 0.06]]);
  });
});

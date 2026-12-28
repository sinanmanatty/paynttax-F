import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import WaiterOrderScreen from "./WaiterOrderScreen";
import * as kotService from "../../services/creations/kotMasterService";
import { useAuthStore } from "../../store/authStore";

vi.mock("../../services/creations/kotMasterService", () => ({
  getOrderTypes: vi.fn(), createKot: vi.fn(), getFloorState: vi.fn(), getNextTakeawayToken: vi.fn(), requestTableBill: vi.fn(),
  updateKotItemStatus: vi.fn(),
}));
vi.mock("../../services/creations/productService", () => ({ getProducts: vi.fn() }));
vi.mock("../../services/creations/categoryService", () => ({ getCategories: vi.fn(async () => ({ data: { data: [] } })) }));
const dish = (id: number, name: string, over: object = {}) => ({ id, name, price: 10, is_non_inventory: true, ...over });
vi.mock("../../services/billing/restaurantMenuService", () => {
  const none = async () => ({ data: { data: [] } });
  return { getMenuSections: none, getRestaurantCombos: none, getRestaurantFavorites: none, getRestaurantPopular: none, getRestaurantCatalog: vi.fn(), getRestaurantMenuConfig: vi.fn() };
});
vi.mock("../billing/restaurantMenuEligibility", async (original) => ({
  ...(await original<object>()),
  loadRestaurantCatalogSafe: async () => ({ rows: { data: { data: [dish(1, "Tikka"), dish(2, "Naan")] } }, catalogFailed: false }),
}));
vi.mock("../../hooks/useUiClickSound", () => ({ useUiClickSound: () => ({ playClick: vi.fn(), playNewOrder: vi.fn() }) }));

const service = kotService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const line = (id: number, name: string, line_status: string) => ({ id, product_id: id, product_name: name, qty: 1, billed_qty: 0, unit: "Nos", line_status, kitchen_id: 1, requires_kitchen: true });
const running = {
  id: 9, kot_no: "KOT-9", kot_date: new Date().toISOString(), table_id: 5, table_name: "T5", order_mode: "Dine In", is_cancelled: false,
  merged_into_kot_id: null, billing_state: "not_billed", grand_total: 10, bill_requested_at: null, order_meta_json: { cover_count: 3 },
  narration: null, refires: [], pos_order_id: null, items: [line(91, "Soup", "pending"), line(92, "Rice", "completed")],
};
const floor = (data: object[], sold_out: object[] = []) => ({ data: { version: String(Math.random()), data, sold_out } });
const show = (state: object) => render(
  <MemoryRouter initialEntries={[{ pathname: "/waiter/order", state }]}>
    <Routes><Route path="/waiter/order" element={<WaiterOrderScreen />} /><Route path="/waiter" element={<p>All tables</p>} /></Routes>
  </MemoryRouter>,
);
const T5 = { tableId: 5, tableName: "T5" };
const sentBody = () => service.createKot.mock.calls[0][0];

describe("waiter order", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useAuthStore.setState({ role: "user", staffRole: "waiter", permissions: ["KOT"], userId: 4 } as never);
    service.getOrderTypes.mockResolvedValue({ data: { data: [{ id: 1, name: "Dine In", order_mode: "Dine In" }, { id: 2, name: "Parcel", order_mode: "Takeaway" }] } });
    service.getFloorState.mockResolvedValue(floor([running]));
    service.createKot.mockImplementation(async (body: any) => ({ data: { data: { id: 10, ...body } } }));
    service.getNextTakeawayToken.mockResolvedValue({ data: { data: { token_number: "TA-7" } } });
    service.requestTableBill.mockResolvedValue({});
    service.updateKotItemStatus.mockResolvedValue({});
  });
  afterEach(cleanup);

  it("shouts when the print agent is offline, also while the waiter takes an order", async () => {
    service.getFloorState.mockResolvedValue({ data: { ...floor([running]).data, print: { live: true, online: false, problems: [] } } });
    show(T5);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Print agent offline/);
  });

  it("never says that a phone prints the kitchen slips itself", async () => {
    show(T5);
    fireEvent.click(await screen.findByRole("button", { name: /^Tikka/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "SEND TO KOT" })[0]);
    await waitFor(() => expect(service.createKot).toHaveBeenCalledTimes(1));
    expect(service.createKot.mock.calls[0][2]).toBeUndefined();
  });

  it("sends guests, note, allergy and priority with the round", async () => {
    show(T5);
    fireEvent.click(await screen.findByRole("button", { name: /^Tikka/ }));
    fireEvent.click(screen.getByRole("button", { name: /Note$/ }));
    fireEvent.click(screen.getByRole("button", { name: "One guest more" }));
    fireEvent.change(screen.getByLabelText("Note for the whole order"), { target: { value: "Together" } });
    fireEvent.change(screen.getByLabelText("Allergy"), { target: { value: "Nuts" } });
    fireEvent.click(screen.getByRole("button", { name: "Rush" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getAllByRole("button", { name: "SEND TO KOT" })[0]);
    expect(await screen.findByText("All tables")).toBeTruthy();
    expect(sentBody()).toMatchObject({
      table_id: 5, order_type_id: 1, narration: "Together", order_meta_json: { cover_count: 4, allergy: "Nuts", priority: "rush" },
    });
  });

  it("sends a takeaway without a table under a server token, and never as dine-in", async () => {
    show({ takeaway: true });
    fireEvent.click(await screen.findByRole("button", { name: /^Naan/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "SEND TO KOT" })[0]);
    expect(await screen.findByText("All tables")).toBeTruthy();
    expect(sentBody()).toMatchObject({ order_type_id: 2, order_meta_json: { token_number: "TA-7" } });
    expect(sentBody().table_id).toBeUndefined();
    cleanup();
    vi.clearAllMocks();
    service.getOrderTypes.mockResolvedValue({ data: { data: [{ id: 1, name: "Dine In", order_mode: "Dine In" }] } });
    show({ takeaway: true });
    fireEvent.click(await screen.findByRole("button", { name: /^Naan/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "SEND TO KOT" })[0]);
    await new Promise((r) => setTimeout(r, 20));
    expect(service.createKot).not.toHaveBeenCalled();
  });

  it("keeps the token when a takeaway got no answer and is sent again", async () => {
    show({ takeaway: true });
    fireEvent.click(await screen.findByRole("button", { name: /^Naan/ }));
    service.createKot.mockRejectedValueOnce(Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" }));
    fireEvent.click(screen.getAllByRole("button", { name: "SEND TO KOT" })[0]);
    await waitFor(() => expect(service.createKot).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((screen.getAllByRole("button", { name: "SEND TO KOT" }).at(-1) as HTMLButtonElement).disabled).toBeFalsy());
    fireEvent.click(screen.getAllByRole("button", { name: "SEND TO KOT" })[0]);
    expect(await screen.findByText("All tables")).toBeTruthy();
    expect(service.getNextTakeawayToken).toHaveBeenCalledTimes(1);
    expect(service.createKot.mock.calls[1][0]).toEqual(service.createKot.mock.calls[0][0]);
  });

  it("asks for the bill, and greys out a sold-out dish", async () => {
    service.getFloorState.mockResolvedValue(floor([running], [{ product_id: 1, product_name: "Tikka", since: "" }]));
    show(T5);
    fireEvent.click(await screen.findByRole("button", { name: "Request bill" }));
    await waitFor(() => expect(service.requestTableBill).toHaveBeenCalledWith(5, true));
    const tile = await screen.findByRole("button", { name: /^Tikka/ });
    expect(within(tile).getByText("Sold out")).toBeTruthy();
    fireEvent.click(tile);
    expect(screen.queryByText("SEND TO KOT")).toBeNull();
  });

  it("lets only a manager void a sent dish, with a reason", async () => {
    show(T5);
    await screen.findByText("1× Soup");
    expect(screen.queryByRole("button", { name: "Void Soup" })).toBeNull();
    cleanup();
    useAuthStore.setState({ role: "admin", staffRole: null, permissions: ["KOT", "KOT_MASTERS"] } as never);
    show(T5);
    fireEvent.click(await screen.findByRole("button", { name: "Void Soup" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Void" }));
    expect(service.updateKotItemStatus).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Wrong Item Punched" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Void" }));
    await waitFor(() => expect(service.updateKotItemStatus).toHaveBeenCalledWith(9, 91, "cancelled", { reason: "Wrong Item Punched" }));
  });

  it("asks one question for the table, however many KOTs run on it", async () => {
    service.getFloorState.mockResolvedValue(floor([running, { ...running, id: 12, kot_no: "KOT-12" }, { ...running, id: 13, table_id: 6 }]));
    show(T5);
    expect(await screen.findByText("KOT-12:")).toBeTruthy();
    expect(screen.queryByText("KOT-13:")).toBeNull();
    expect(service.getFloorState).toHaveBeenCalledTimes(1);
  });
});

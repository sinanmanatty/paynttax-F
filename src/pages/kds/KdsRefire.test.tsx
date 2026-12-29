import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import KDSPage from "./KDSPage";
import * as kotService from "../../services/creations/kotMasterService";
import { useAuthStore } from "../../store/authStore";

vi.mock("../../hooks/useKotPrint", () => ({ useKotPrint: () => ({ printKot: vi.fn() }) }));
vi.mock("../../services/creations/kotMasterService", () => ({
  getKitchenQueue: vi.fn(), getKdsSettings: vi.fn(), getKitchens: vi.fn(), setRefireReady: vi.fn(),
  getClearedKitchenTickets: vi.fn(), bumpKitchenTicket: vi.fn(), recallKitchenTicket: vi.fn(),
}));
const playNewOrder = vi.fn();
vi.mock("../../hooks/useUiClickSound", () => ({ useUiClickSound: () => ({ playNewOrder, playClick: vi.fn() }) }));

type Mock = ReturnType<typeof vi.fn>;
const service = kotService as unknown as Record<string, Mock>;
const refire = {
  id: 5, refire_no: "RF-0005", kot_id: 3, kot_no: "KOT-0003", item_id: 11, product_name: "Tikka", qty: 1, unit: "Nos",
  specification: "No onion", kitchen_id: 7, reason_code: "burnt", reason: "Burnt", note: "hurry", status: "pending",
  approved_by: "Asha", created_at: new Date().toISOString(), completed_at: null, table_name: "Table 4", order_type_name: "Dine In",
};
const order = {
  id: 9, kot_no: "KOT-0009", kot_date: new Date().toISOString(), table_name: "Table 1", order_type_name: "Dine In", is_held: false,
  items: [{ id: 1, product_name: "Tikka", qty: 2, unit: "Nos", line_status: "pending", kitchen_id: 7, specification: null }],
};
const answer = (over: object = {}) => ({ data: { success: true, version: String(Math.random()), data: [order], refires: [], cancellations: [], ...over } });

const refresh = () => {
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
};

describe("kitchen screen refires", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    useAuthStore.setState({ role: "user", userId: 2, assignedKitchenId: 7 });
    service.getKdsSettings.mockResolvedValue({ data: { data: { caution_minutes: 5, critical_minutes: 10 } } });
    service.setRefireReady.mockResolvedValue({});
  });
  afterEach(cleanup);

  it("puts the refire before the orders with reason, dish, original KOT, table and note", async () => {
    service.getKitchenQueue.mockResolvedValue(answer({ refires: [refire] }));
    render(<KDSPage />, { wrapper: MemoryRouter });
    const card = await screen.findByRole("region", { name: "Refire RF-0005" });
    for (const text of ["REFIRE · BURNT", "RF-0005", "Table 4 · KOT-0003", /^1× ?Tikka$|^1 Tikka$/, "No onion", "Note: hurry", /Approved by Asha/]) {
      expect(within(card).getByText(text)).toBeTruthy();
    }
    const orderCard = screen.getByText("KOT-0009");
    expect(card.compareDocumentPosition(orderCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Refire 1")).toBeTruthy();
    expect(within(screen.getByTestId("kds-all-day")).getByText("3× Tikka")).toBeTruthy(); // 2 ordered + 1 again
  });

  it("does not say the queue is empty while only a refire waits, and Ready takes it off", async () => {
    service.getKitchenQueue.mockResolvedValueOnce(answer({ data: [], refires: [refire] })).mockResolvedValue(answer({ data: [] }));
    render(<KDSPage />, { wrapper: MemoryRouter });
    const button = await screen.findByRole("button", { name: "Refire ready" });
    expect(screen.queryByText(/Queue empty/)).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Refire ready" })).toBeNull());
    expect(service.setRefireReady).toHaveBeenCalledWith(3, 5, true, null);
    expect(screen.getByText(/Queue empty/)).toBeTruthy();
  });

  it("the status buttons filter the orders, never a refire", async () => {
    service.getKitchenQueue.mockResolvedValue(answer({ refires: [refire] }));
    render(<KDSPage />, { wrapper: MemoryRouter });
    await screen.findByText("KOT-0009");
    fireEvent.click(screen.getByRole("button", { name: "Ready 0" }));
    expect(screen.queryByText("KOT-0009")).toBeNull();
    expect(screen.getByRole("region", { name: "Refire RF-0005" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pending 1" }));
    expect(screen.getByText("KOT-0009")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pending 1" })); // the same button again shows all
    expect(screen.getByText("KOT-0009")).toBeTruthy();
  });

  it("rings for a new refire", async () => {
    service.getKitchenQueue.mockResolvedValueOnce(answer()).mockResolvedValue(answer({ refires: [refire] }));
    render(<KDSPage />, { wrapper: MemoryRouter });
    await screen.findByText("KOT-0009");
    expect(playNewOrder).not.toHaveBeenCalled();
    refresh();
    await screen.findByRole("region", { name: "Refire RF-0005" });
    expect(playNewOrder).toHaveBeenCalledTimes(1);
  });

  it("brings a refire back after a wrong tap", async () => {
    service.getKitchenQueue.mockResolvedValue(answer());
    service.getClearedKitchenTickets.mockResolvedValue({ data: { data: [], refires: [{ ...refire, status: "completed" }] } });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await screen.findByText("KOT-0009");
    fireEvent.click(screen.getByRole("button", { name: /^Recall/ }));
    const row = (await screen.findByText(/Refire RF-0005 · KOT-0003 · Table 4/)).parentElement!.parentElement!;
    fireEvent.click(within(row).getByRole("button", { name: "Recall" }));
    await waitFor(() => expect(service.setRefireReady).toHaveBeenCalledWith(3, 5, false, null));
  });

  it("shows an undone refire as a stop alert", async () => {
    service.getKitchenQueue.mockResolvedValue(answer({ cancellations: [{
      id: -5, kot_id: 3, kot_no: "KOT-0003", event_type: "refire", table_name: "Table 4", order_type: "Dine In",
      items: [{ item_id: 11, product_name: "Tikka", qty: 1, unit: "Nos" }], reason: "Dish was fine", actor_id: 1, actor_name: "Asha",
      created_at: new Date().toISOString(),
    }] }));
    render(<KDSPage />, { wrapper: MemoryRouter });
    expect(await screen.findByText("REFIRE CANCELLED")).toBeTruthy();
    expect(screen.getByText(/Dish was fine/)).toBeTruthy();
  });
});

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import KDSPage from "./KDSPage";
import * as kotService from "../../services/creations/kotMasterService";
import { useAuthStore } from "../../store/authStore";

vi.mock("../../hooks/useKotPrint", () => ({ useKotPrint: () => ({ printKot: vi.fn() }) }));
vi.mock("../../services/creations/kotMasterService", () => ({
  getKitchenQueue: vi.fn(),
  getKdsSettings: vi.fn(),
  updateKotItemStatus: vi.fn(),
  setKotHold: vi.fn(),
  updateKdsSettings: vi.fn(),
  getKitchens: vi.fn(async () => ({ data: { data: [] } })),
}));

const mockPlayNewOrder = vi.fn();
const mockPlayClick = vi.fn();

vi.mock("../../hooks/useUiClickSound", () => ({
  useUiClickSound: () => ({
    playNewOrder: mockPlayNewOrder,
    playClick: mockPlayClick,
  }),
}));

describe("KDSPage - Cancellation Alerts", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.removeItem("user");
    useAuthStore.setState({ role: null, userId: null, assignedKitchenId: null });
    vi.resetAllMocks();
    (kotService.getKdsSettings as any).mockResolvedValue({
      data: { data: { caution_minutes: 5, critical_minutes: 10 } },
    });
    (kotService.getKitchens as any).mockResolvedValue({ data: { data: [] } });
  });

  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it("displays red cancellation alerts for full KOT and voided items with all required details", async () => {
    const mockKots = [
      {
        id: 101,
        kot_no: "KOT-101",
        kot_date: new Date().toISOString(),
        table_name: "Table 1",
        order_type_name: "Dine In",
        items: [
          {
            id: 1,
            product_name: "Butter Chicken",
            qty: 1,
            unit: "Nos",
            line_status: "pending",
            kitchen_id: 1,
          },
        ],
        is_held: false,
      },
    ];

    const mockCancellations = [
      {
        id: 501,
        kot_id: 102,
        kot_no: "KOT-102",
        event_type: "full_kot",
        table_name: "Table 3",
        order_type: "Dine In",
        items: [
          { item_id: 10, product_name: "Grilled Salmon", qty: 2, unit: "Nos" },
        ],
        reason: "Customer Changed Mind",
        actor_id: 77,
        actor_name: "John Chef",
        created_at: new Date().toISOString(),
      },
      {
        id: 502,
        kot_id: 103,
        kot_no: "KOT-103",
        event_type: "item",
        table_name: "Takeaway #4",
        order_type: "Takeaway",
        items: [
          { item_id: 11, product_name: "Mango Lassi", qty: 1, unit: "Nos" },
        ],
        reason: "Out of Mango Pulp",
        actor_id: 55,
        actor_name: "Manager Sarah",
        created_at: new Date().toISOString(),
      },
    ];

    (kotService.getKitchenQueue as any).mockResolvedValue({
      data: {
        success: true,
        data: mockKots,
        cancellations: mockCancellations,
      },
    });

    render(<KDSPage />, { wrapper: MemoryRouter });

    // Active queue renders normally
    await waitFor(() => {
      expect(screen.getByText("KOT-101")).toBeTruthy();
    });

    // Full KOT cancellation alert
    expect(screen.getByText("KOT CANCELLED")).toBeTruthy();
    expect(screen.getByText("KOT-102")).toBeTruthy();
    expect(screen.getByText(/2 Nos × Grilled Salmon/)).toBeTruthy();
    expect(screen.getByText(/Customer Changed Mind/)).toBeTruthy();
    expect(screen.getByText(/John Chef/)).toBeTruthy();

    // Item void alert
    expect(screen.getByText("ITEM VOIDED")).toBeTruthy();
    expect(screen.getByText("KOT-103")).toBeTruthy();
    expect(screen.getByText(/1 Nos × Mango Lassi/)).toBeTruthy();
    expect(screen.getByText(/Out of Mango Pulp/)).toBeTruthy();
    expect(screen.getByText(/Manager Sarah/)).toBeTruthy();
  });

  it("allows kitchen staff to acknowledge alerts, persisting dismissal across polls", async () => {
    const mockCancellations = [
      {
        id: 601,
        kot_id: 105,
        kot_no: "KOT-105",
        event_type: "item",
        table_name: "Table 7",
        order_type: "Dine In",
        items: [
          { item_id: 20, product_name: "Garlic Naan", qty: 3, unit: "Nos" },
        ],
        reason: "Order Delayed",
        actor_id: 77,
        actor_name: "John Chef",
        created_at: new Date().toISOString(),
      },
    ];

    (kotService.getKitchenQueue as any).mockResolvedValue({
      data: {
        success: true,
        data: [],
        cancellations: mockCancellations,
      },
    });

    render(<KDSPage />, { wrapper: MemoryRouter });

    await waitFor(() => {
      expect(screen.getByText("KOT-105")).toBeTruthy();
    });

    const ackBtn = screen.getByRole("button", { name: /acknowledge/i });
    expect(ackBtn).toBeTruthy();

    // Click Acknowledge
    fireEvent.click(ackBtn);

    // Alert is immediately dismissed
    expect(screen.queryByText("KOT-105")).toBeNull();

    // Stored in sessionStorage
    const stored = sessionStorage.getItem("kds:acknowledged_cancellations:none:none:null:null:null");
    expect(stored).toContain("601");

    // Click Refresh button (triggers new poll)
    const refreshBtn = screen.getByRole("button", { name: /refresh/i });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(kotService.getKitchenQueue).toHaveBeenCalledTimes(2);
      expect(screen.queryByText("KOT-105")).toBeNull();
    });
  });

  it("handles polling failures without losing already displayed alerts", async () => {
    const mockCancellations = [
      {
        id: 701,
        kot_id: 109,
        kot_no: "KOT-109",
        event_type: "full_kot",
        table_name: "Table 9",
        order_type: "Dine In",
        items: [
          { item_id: 30, product_name: "Tandoori Platter", qty: 1, unit: "Nos" },
        ],
        reason: "Guest Cancelled",
        actor_id: 77,
        actor_name: "John Chef",
        created_at: new Date().toISOString(),
      },
    ];

    (kotService.getKitchenQueue as any)
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: [],
          cancellations: mockCancellations,
        },
      })
      .mockRejectedValueOnce(new Error("Network timeout"));

    render(<KDSPage />, { wrapper: MemoryRouter });

    await waitFor(() => {
      expect(screen.getByText("KOT-109")).toBeTruthy();
    });

    const refreshBtn = screen.getByRole("button", { name: /refresh/i });
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(screen.getByText(/Cannot reach the server/)).toBeTruthy();
    });

    // The already displayed cancellation alert is STILL visible!
    expect(screen.getByText("KOT-109")).toBeTruthy();
    expect(screen.getByText(/1 Nos × Tandoori Platter/)).toBeTruthy();
  });

  it("does not chime twice when same alert disappears and returns after reconnection", async () => {
    const alert = {
      id: 801, kot_id: 801, kot_no: "KOT-801", event_type: "item",
      table_name: "Table 8", order_type: "Dine In",
      items: [{ item_id: 81, product_name: "Soup", qty: 1, unit: "Nos" }],
      reason: "Wrong order", actor_id: 8, actor_name: "Manager", created_at: null,
    };
    (kotService.getKitchenQueue as any)
      .mockResolvedValueOnce({ data: { data: [], cancellations: [] } })
      .mockResolvedValueOnce({ data: { data: [], cancellations: [alert] } })
      .mockResolvedValueOnce({ data: { data: [], cancellations: [] } })
      .mockResolvedValueOnce({ data: { data: [], cancellations: [alert] } });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(kotService.getKitchenQueue).toHaveBeenCalledTimes(1));
    const refresh = screen.getByRole("button", { name: /refresh/i });
    fireEvent.click(refresh);
    await waitFor(() => expect(screen.getByText("KOT-801")).toBeTruthy());
    expect(mockPlayNewOrder).toHaveBeenCalledTimes(1);
    fireEvent.click(refresh);
    await waitFor(() => expect(screen.queryByText("KOT-801")).toBeNull());
    fireEvent.click(refresh);
    await waitFor(() => expect(screen.getByText("KOT-801")).toBeTruthy());
    expect(mockPlayNewOrder).toHaveBeenCalledTimes(1);
  });

  it("keeps acknowledgements scoped to user and kitchen", async () => {
    localStorage.setItem("user", JSON.stringify({ admin_id: 910, branch_id: 7 }));
    useAuthStore.setState({ role: "user", userId: 77, assignedKitchenId: 10 });
    const alert = {
      id: 901, kot_id: 901, kot_no: "KOT-901", event_type: "full_kot",
      table_name: "Table 9", order_type: "Dine In",
      items: [{ item_id: 91, product_name: "Tea", qty: 1, unit: "Nos" }],
      reason: "Guest left", actor_id: 9, actor_name: "Manager", created_at: null,
    };
    (kotService.getKitchenQueue as any).mockResolvedValue({ data: { data: [], cancellations: [alert] } });
    const view = render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText("KOT-901")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /acknowledge/i }));
    expect(sessionStorage.getItem("kds:acknowledged_cancellations:910:7:user:77:10")).toContain("901");
    view.unmount();
    useAuthStore.setState({ role: "user", userId: 78, assignedKitchenId: 10 });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText("KOT-901")).toBeTruthy());
    useAuthStore.setState({ role: null, userId: null, assignedKitchenId: null });
  });

  it("ignores overlapping refreshes while poll is pending", async () => {
    let finishPoll!: (value: unknown) => void;
    (kotService.getKitchenQueue as any)
      .mockResolvedValueOnce({ data: { data: [], cancellations: [] } })
      .mockImplementation(() => new Promise((resolve) => {
        finishPoll = resolve;
      }));
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText(/Queue empty/)).toBeTruthy());
    const refresh = screen.getByRole("button", { name: /refresh/i });
    fireEvent.click(refresh);
    fireEvent.click(refresh);
    expect(kotService.getKitchenQueue).toHaveBeenCalledTimes(2);
    finishPoll({ data: { data: [], cancellations: [] } });
    await waitFor(() => expect(kotService.getKitchenQueue).toHaveBeenCalledTimes(2));
  });

  it("asks with the version on screen and keeps the tickets when nothing changed", async () => {
    const ticket = {
      id: 1, kot_no: "KOT-0001", kot_date: new Date().toISOString(), table_name: "T1", order_type_name: "Dine In",
      items: [{ id: 1, product_name: "Dosa", qty: 1, unit: "Nos", line_status: "pending", kitchen_id: 1 }], is_held: false,
    };
    (kotService.getKitchenQueue as any)
      .mockResolvedValueOnce({ data: { version: "a1", data: [ticket], cancellations: [] } })
      .mockResolvedValue({ data: { version: "a1", unchanged: true } });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText("KOT-0001")).toBeTruthy());
    expect(kotService.getKitchenQueue).toHaveBeenLastCalledWith(null, null);
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    await waitFor(() => expect(kotService.getKitchenQueue).toHaveBeenLastCalledWith(null, "a1"));
    expect(screen.getByText("KOT-0001")).toBeTruthy();
  });

  it("never calls the kitchen empty when the orders could not be loaded", async () => {
    (kotService.getKitchenQueue as any)
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValue({ data: { version: "a1", data: [], cancellations: [] } });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/Cannot reach the server/));
    expect(screen.queryByText(/Queue empty/)).toBeNull();
    expect(screen.getByText(/There may be open orders/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    await waitFor(() => expect(screen.getByText(/Queue empty/)).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("another station: the old tickets go at once and a late answer of the old station is dropped", async () => {
    localStorage.setItem("kds:pickedKitchen", "1");
    useAuthStore.setState({ role: "admin" });
    (kotService.getKitchens as any).mockResolvedValue({ data: { data: [{ id: 1, name: "Grill" }, { id: 2, name: "Bar" }] } });
    const ticket = (no: string, kitchen_id: number) => ({
      id: kitchen_id, kot_no: no, kot_date: new Date().toISOString(), table_name: "T1", order_type_name: "Dine In",
      items: [{ id: kitchen_id, product_name: "Dish", qty: 1, unit: "Nos", line_status: "pending", kitchen_id }], is_held: false,
    });
    let late!: (value: unknown) => void;
    (kotService.getKitchenQueue as any)
      .mockResolvedValueOnce({ data: { version: "a1", data: [ticket("KOT-GRILL", 1)], cancellations: [] } })
      .mockImplementationOnce(() => new Promise((resolve) => { late = resolve; }))
      .mockResolvedValue({ data: { version: "b1", data: [ticket("KOT-BAR", 2)], cancellations: [] } });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText("KOT-GRILL")).toBeTruthy());
    await waitFor(() => expect(screen.getByRole("option", { name: /Bar/ })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } });
    expect(screen.queryByText("KOT-GRILL")).toBeNull();
    late({ data: { version: "a2", data: [ticket("KOT-GRILL", 1)], cancellations: [] } });
    await waitFor(() => expect(screen.getByText("KOT-BAR")).toBeTruthy());
    expect(screen.queryByText("KOT-GRILL")).toBeNull();
    expect(kotService.getKitchenQueue).toHaveBeenLastCalledWith(2, null);
    localStorage.removeItem("kds:pickedKitchen");
    useAuthStore.setState({ role: null });
  });

  it("asks at once when the connection comes back", async () => {
    (kotService.getKitchenQueue as any).mockResolvedValue({ data: { version: "a1", data: [], cancellations: [] } });
    render(<KDSPage />, { wrapper: MemoryRouter });
    await waitFor(() => expect(screen.getByText(/Queue empty/)).toBeTruthy());
    const before = (kotService.getKitchenQueue as any).mock.calls.length;
    window.dispatchEvent(new Event("online"));
    expect((kotService.getKitchenQueue as any).mock.calls.length).toBe(before + 1);
  });
});

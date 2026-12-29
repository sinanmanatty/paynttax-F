// INV-05B: "Available" must belong to the currently selected source location.
import { describe, expect, it, afterEach, vi, beforeEach } from "vitest";
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/react";

const available = vi.hoisted(() => vi.fn());
const list = vi.hoisted(() => vi.fn());
vi.mock("../../services/inventory/inventoryUnitTransferService", () => ({
  QuantityTransferService: { list, available, dispatch: vi.fn(), receive: vi.fn(), cancel: vi.fn(), get: vi.fn() },
}));
vi.mock("../../services/creations/stockLocationService", () => ({
  getStockLocations: async () => ({ data: [{ id: 1, name: "Loc A" }, { id: 2, name: "Loc B" }, { id: 3, name: "Loc C" }] }),
}));
vi.mock("../../services/creations/productService", () => ({
  getProducts: async () => ({ data: [{ id: 10, name: "Widget", tracking_mode: "quantity" }] }),
}));
vi.mock("../../utils/apiResponse", () => ({ getResponseList: (r: any) => r.data }));

import QuantityTransfersPanel from "./QuantityTransfersPanel";

beforeEach(() => {
  available.mockReset();
  list.mockReset();
  list.mockResolvedValue([]);
});
afterEach(cleanup);

describe("QuantityTransfersPanel available stock", () => {
  it("re-reads availability when the source location changes", async () => {
    available.mockImplementation(async (loc: number) => (loc === 1 ? 5 : 9));
    render(<QuantityTransfersPanel />);
    fireEvent.click(screen.getByText("New Transfer"));
    const [src] = screen.getAllByRole("combobox") as HTMLSelectElement[];
    await waitFor(() => expect(screen.getByRole("option", { name: "Widget" })).toBeTruthy());
    fireEvent.change(src, { target: { value: "1" } });
    fireEvent.change(screen.getAllByRole("combobox")[2], { target: { value: "10" } });
    // UOM v3 S7: availability is labelled as base-unit quantity.
    await waitFor(() => expect(screen.getByText("Available: 5 (base)")).toBeTruthy());

    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "2" } });
    await waitFor(() => expect(screen.getByText("Available: 9 (base)")).toBeTruthy());
    expect(screen.queryByText("Available: 5 (base)")).toBeNull();
    expect(available).toHaveBeenLastCalledWith(2, 10);
  });

  it("ignores a late reply for a previous source", async () => {
    let releaseOld: (n: number) => void = () => undefined;
    available.mockImplementation((loc: number) => (loc === 1 ? new Promise<number>((r) => { releaseOld = r; }) : Promise.resolve(9)));
    render(<QuantityTransfersPanel />);
    fireEvent.click(screen.getByText("New Transfer"));
    await waitFor(() => expect(screen.getByRole("option", { name: "Widget" })).toBeTruthy());
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "1" } });
    fireEvent.change(screen.getAllByRole("combobox")[2], { target: { value: "10" } });
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "2" } });
    await waitFor(() => expect(screen.getByText("Available: 9 (base)")).toBeTruthy());
    releaseOld(5);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText("Available: 9 (base)")).toBeTruthy();
    expect(screen.queryByText("Available: 5 (base)")).toBeNull();
  });
});

// 2026-12-28: the list reads one date format; older transfers (no transfer_date) show the day they were saved.
describe("QuantityTransfersPanel list", () => {
  it("shows every transfer day as DD-MM-YYYY with its reason", async () => {
    const line = { product_id: 10, product_name: "Widget", qty: 1, pending_qty: 1 };
    list.mockResolvedValue([
      { id: 2, transfer_no: "TRF-0001", transfer_date: "2026-12-28", created_at: "2026-12-28T06:00:00Z",
        updated_at: "2026-12-28T06:00:00Z", notes: "Weekend stock", status: "pending",
        source_location_id: 1, destination_location_id: 2, quantity_items: [line] },
      { id: 1, transfer_no: "TRF-AC7ADA1F", transfer_date: null, created_at: "2026-12-26T00:00:00",
        updated_at: "2026-12-26T00:00:00", notes: null, status: "completed",
        source_location_id: 1, destination_location_id: 2, quantity_items: [{ ...line, pending_qty: 0 }] },
    ]);
    render(<QuantityTransfersPanel />);
    await waitFor(() => expect(screen.getByText("TRF-0001")).toBeTruthy());
    expect(screen.getByText("28-12-2026")).toBeTruthy();
    expect(screen.getByText("26-12-2026")).toBeTruthy();
    expect(screen.getByText("Weekend stock")).toBeTruthy();
  });
});

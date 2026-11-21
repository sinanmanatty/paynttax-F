// INV-05B: "Available" must belong to the currently selected source location.
import { describe, expect, it, afterEach, vi, beforeEach } from "vitest";
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/react";

const available = vi.hoisted(() => vi.fn());
vi.mock("../../services/inventory/inventoryUnitTransferService", () => ({
  QuantityTransferService: { list: async () => [], available, dispatch: vi.fn(), receive: vi.fn(), cancel: vi.fn(), get: vi.fn() },
}));
vi.mock("../../services/creations/stockLocationService", () => ({
  getStockLocations: async () => ({ data: [{ id: 1, name: "Loc A" }, { id: 2, name: "Loc B" }, { id: 3, name: "Loc C" }] }),
}));
vi.mock("../../services/creations/productService", () => ({
  getProducts: async () => ({ data: [{ id: 10, name: "Widget", tracking_mode: "quantity" }] }),
}));
vi.mock("../../utils/apiResponse", () => ({ getResponseList: (r: any) => r.data }));

import QuantityTransfersPanel from "./QuantityTransfersPanel";

beforeEach(() => available.mockReset());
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

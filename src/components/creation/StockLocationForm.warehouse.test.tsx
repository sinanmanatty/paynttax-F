import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ getWarehouses: vi.fn(), getVehicles: vi.fn() }));
vi.mock("../../services/creations/branchService", () => ({ getWarehouses: mocks.getWarehouses }));
vi.mock("../../services/creations/vehicleService", () => ({ getVehicles: mocks.getVehicles }));
vi.mock("../../store/authStore", () => ({ useAuthStore: (selector: (state: { role: string }) => unknown) => selector({ role: "admin" }) }));
vi.mock("../common/Select", () => ({
  default: ({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props}>{children}</select>,
}));

import StockLocationForm from "./StockLocationForm";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getVehicles.mockResolvedValue({ data: [] });
  mocks.getWarehouses.mockResolvedValue({ data: [
    { id: 10, name: "Central", status: "Active" },
    { id: 11, name: "Closed", status: "Inactive" },
  ] });
});
afterEach(cleanup);

describe("stock-location warehouse selection", () => {
  it("offers active warehouses without silently assigning one", async () => {
    const setFormData = vi.fn();
    const { container } = render(<StockLocationForm mode="create" setFormData={setFormData} />);
    await waitFor(() => expect(setFormData).toHaveBeenLastCalledWith(expect.objectContaining({ warehouse_mode: "ready" })));
    const selector = container.querySelector<HTMLSelectElement>('select[name="warehouse_id"]')!;
    expect(selector.value).toBe("");
    expect(Array.from(selector.options).filter((option) => !option.disabled).map((option) => option.value)).toEqual(["", "10"]);
    fireEvent.change(selector, { target: { value: "10" } });
    await waitFor(() => expect(setFormData).toHaveBeenLastCalledWith(expect.objectContaining({ warehouse_id: "10" })));
  });

  it("keeps the existing legacy form path when the migration is absent", async () => {
    mocks.getWarehouses.mockRejectedValue({ response: { status: 503 } });
    const setFormData = vi.fn();
    const { container } = render(<StockLocationForm mode="create" setFormData={setFormData} />);
    await waitFor(() => expect(setFormData).toHaveBeenLastCalledWith(expect.objectContaining({ warehouse_mode: "legacy" })));
    expect(container.querySelector('select[name="warehouse_id"]')).toBeNull();
  });
});

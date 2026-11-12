// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProductUomConfigurator from "./ProductUomConfigurator";

const mocks = vi.hoisted(() => ({
  getUnits: vi.fn(), getProductUnits: vi.fn(), setProductBaseUnit: vi.fn(),
  createProductUnit: vi.fn(), updateProductUnit: vi.fn(),
}));
vi.mock("../../services/creations/unitService", () => ({ getUnits: mocks.getUnits }));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: mocks.getProductUnits, setProductBaseUnit: mocks.setProductBaseUnit,
  createProductUnit: mocks.createProductUnit, updateProductUnit: mocks.updateProductUnit,
}));

const units = [
  { id: 12, name: "Kilogram", short_name: "Kg" },
  { id: 15, name: "Bag", short_name: "Bag" },
];
const product = { id: 3, item_type: "product", is_non_inventory: false,
  tracking_mode: "quantity", base_unit_id: 12, base_unit_status: "configured" };

beforeEach(() => {
  mocks.getUnits.mockResolvedValue({ data: units });
  mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: 12, data: [] } });
  mocks.setProductBaseUnit.mockResolvedValue({ data: { success: true } });
  mocks.createProductUnit.mockResolvedValue({ data: { success: true } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Product UOM configuration", () => {
  it("keeps unreconciled legacy product locked", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: null, data: [] } });
    render(<ProductUomConfigurator product={{ ...product, id: 1, base_unit_id: null,
      base_unit_status: "reconciliation_pending" }} />);
    expect(await screen.findByText(/Legacy Stock Reconciliation Pending/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Set base unit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add unit" })).toBeNull();
  });

  it("sets a base unit for an unstocked product through existing API", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: null, data: [] } });
    render(<ProductUomConfigurator product={{ ...product, id: 9, base_unit_id: null,
      base_unit_status: "unconfigured" }} />);
    await screen.findByText("Set base unit");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Set base unit" }));
    await waitFor(() => expect(mocks.setProductBaseUnit).toHaveBeenCalledWith(9, 12));
  });

  it("saves variable Bag mapping without a default factor", async () => {
    render(<ProductUomConfigurator product={product} />);
    await screen.findByText("No purchase or sales units configured.");
    fireEvent.change(screen.getByPlaceholderText("Search available units"), { target: { value: "bag" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "15" } });
    fireEvent.click(screen.getByLabelText("Purchase eligible"));
    fireEvent.click(screen.getByLabelText("Sales eligible"));
    fireEvent.click(screen.getByLabelText("Package unit"));
    fireEvent.click(screen.getByLabelText("Variable package size"));
    fireEvent.change(screen.getByLabelText("Sales price suggestion"), { target: { value: "2900" } });
    fireEvent.click(screen.getByRole("button", { name: "Add unit" }));
    await waitFor(() => expect(mocks.createProductUnit).toHaveBeenCalledWith(3,
      expect.objectContaining({ unit_id: 15, purchase_enabled: true, sales_enabled: true,
        is_package_unit: true, variable_package_size: true,
        default_conversion_factor: null, sales_price: "2900" })));
  });

  it("edits price suggestions and deactivates an existing mapping", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: 12, data: [{
      id: 7, unit_id: 12, purchase_enabled: true, sales_enabled: true,
      default_conversion_factor: "1", is_package_unit: false,
      variable_package_size: false, purchase_price: "50", sales_price: "60", is_active: true,
    }] } });
    render(<ProductUomConfigurator product={product} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Sales price suggestion"), { target: { value: "65" } });
    fireEvent.click(screen.getByLabelText("Active"));
    fireEvent.click(screen.getByRole("button", { name: "Update unit" }));
    await waitFor(() => expect(mocks.updateProductUnit).toHaveBeenCalledWith(3, 7,
      expect.objectContaining({ sales_price: "65", is_active: false })));
  });
});

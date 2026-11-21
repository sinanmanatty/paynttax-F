// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProductUomConfigurator from "./ProductUomConfigurator";

const mocks = vi.hoisted(() => ({
  getUnits: vi.fn(), getProductUnits: vi.fn(), setProductBaseUnit: vi.fn(),
  createProductUnit: vi.fn(), updateProductUnit: vi.fn(),
  getAdoptionEvidence: vi.fn(), adoptBaseUnit: vi.fn(),
}));
vi.mock("../../services/creations/unitService", () => ({ getUnits: mocks.getUnits }));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: mocks.getProductUnits, setProductBaseUnit: mocks.setProductBaseUnit,
  createProductUnit: mocks.createProductUnit, updateProductUnit: mocks.updateProductUnit,
}));
vi.mock("../../services/inventory/uomV3Service", () => ({
  getAdoptionEvidence: mocks.getAdoptionEvidence, adoptBaseUnit: mocks.adoptBaseUnit,
}));

const units = [{ id: 12, name: "Kilogram", short_name: "Kg" }, { id: 15, name: "Bag", short_name: "Bag" }];
const product = { id: 3, item_type: "product", is_non_inventory: false, tracking_mode: "quantity",
  base_unit_id: 12, base_unit_status: "configured" };

beforeEach(() => {
  mocks.getUnits.mockResolvedValue({ data: units });
  mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: 12, data: [] } });
  mocks.createProductUnit.mockResolvedValue({ data: { success: true } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("UOM v3 product unit configuration", () => {
  it("sends an Editable Tomato bag with limits, pack sizes and defaults", async () => {
    render(<ProductUomConfigurator product={product} />);
    await screen.findByText("No purchase or sales units configured.");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "15" } });
    fireEvent.click(screen.getByLabelText("Purchase eligible"));
    fireEvent.click(screen.getByLabelText("Sales eligible"));
    fireEvent.click(screen.getByLabelText("Package unit"));
    fireEvent.click(screen.getByLabelText("Editable content per transaction"));
    fireEvent.click(screen.getByLabelText("Default purchase unit"));
    fireEvent.change(screen.getByPlaceholderText("Base Kg per unit"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Minimum content"), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Maximum content"), { target: { value: "55" } });
    fireEvent.change(screen.getByLabelText("Allowed contents"), { target: { value: "48, 50" } });
    expect(screen.getByText("Editable")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add unit" }));
    await waitFor(() => expect(mocks.createProductUnit).toHaveBeenCalledWith(3, expect.objectContaining({
      unit_id: 15, conversion_mode: "EDITABLE", default_conversion_factor: "50", min_content: "45",
      max_content: "55", pack_sizes: ["48", "50"], is_default_purchase: true, is_default_sales: false,
      variable_package_size: false })));
  });

  it("a Fixed unit sends no content limits", async () => {
    render(<ProductUomConfigurator product={product} />);
    await screen.findByText("No purchase or sales units configured.");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "15" } });
    fireEvent.click(screen.getByLabelText("Purchase eligible"));
    fireEvent.click(screen.getByLabelText("Package unit"));
    fireEvent.change(screen.getByPlaceholderText("Base Kg per unit"), { target: { value: "25" } });
    expect(screen.queryByLabelText("Minimum content")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add unit" }));
    await waitFor(() => expect(mocks.createProductUnit).toHaveBeenCalledWith(3, expect.objectContaining({
      conversion_mode: "FIXED", min_content: null, max_content: null, pack_sizes: [] })));
  });

  it("legacy adoption loads evidence only on request and shows server blockers", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: null, data: [] } });
    mocks.getAdoptionEvidence.mockResolvedValue({ data: { data: {
      legacy_unit_id: 12, stock_ledger_rows: 3, stock_ledger_qty: "10", opening_stock_rows: 0,
      opening_stock_qty: "0", moving_average_cost: "40", blockers: ["Open purchase drafts must be posted or cancelled first: PD-1"],
    } } });
    render(<ProductUomConfigurator product={{ ...product, base_unit_id: null, base_unit_status: "reconciliation_pending" }} />);
    await screen.findByText(/Legacy Stock Reconciliation Pending/);
    expect(mocks.getAdoptionEvidence).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Review legacy adoption" }));
    expect(await screen.findByText(/Open purchase drafts/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Adopt/ })).toBeNull();
  });

  it("legacy adoption requires a reason and adopts the legacy unit only", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: null, data: [] } });
    mocks.getAdoptionEvidence.mockResolvedValue({ data: { data: {
      legacy_unit_id: 12, stock_ledger_rows: 3, stock_ledger_qty: "10", opening_stock_rows: 0,
      opening_stock_qty: "0", moving_average_cost: "40", blockers: [] } } });
    mocks.adoptBaseUnit.mockResolvedValue({ data: { success: true } });
    render(<ProductUomConfigurator product={{ ...product, base_unit_id: null, base_unit_status: "reconciliation_pending" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Review legacy adoption" }));
    const adopt = await screen.findByRole("button", { name: "Adopt Kilogram as base unit" });
    fireEvent.click(adopt);
    expect(await screen.findByText("Enter the reason for this adoption")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Counted in KG" } });
    fireEvent.click(adopt);
    await waitFor(() => expect(mocks.adoptBaseUnit).toHaveBeenCalledWith(3, 12, "Counted in KG"));
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../common/ProductSearchInput", () => ({
  default: () => null, ensureSharedProducts: () => Promise.resolve([]),
  findProductByBarcode: () => undefined, findProductById: () => undefined,
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [
  { id: 12, name: "Kilogram" }, { id: 13, name: "Bag" },
  { id: 14, name: "Box" }, { id: 15, name: "Loose Bag" },
] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));
vi.mock("../../services/creations/taxService", () => ({ getAllTaxes: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/creations/taxComponentService", () => ({ getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));
vi.mock("../../services/inventory/StockService", () => ({
  getSalesStockAvailability: () => Promise.resolve({ data: { data: { available_base_qty: "25" } } }),
  getStockReport: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: () => Promise.resolve({ data: { base_unit_id: 12, data: [
    { unit_id: 13, is_active: true, sales_enabled: true,
      variable_package_size: true, sales_price: "2500" },
    { unit_id: 14, is_active: true, sales_enabled: true,
      variable_package_size: false, default_conversion_factor: "5", sales_price: null },
    { unit_id: 15, is_active: true, sales_enabled: true,
      variable_package_size: true, sales_price: null },
  ] } }),
}));

import ProductTable from "./ProductTable";

afterEach(cleanup);

describe("sales unit selector", () => {
  it("sends selected unit ID and variable package content with suggested rate", async () => {
    const state = {};
    render(<ProductTable type="billing" initialItems={[{
      product_id: 3, product_name: "Rice", qty: 2, unit: "Kilogram", rate: 50,
    }]} onGetItems={(getItems) => { state.getItems = getItems; }} />);
    await waitFor(() => expect(screen.getByLabelText("Sales unit").value).toBe("12"));
    fireEvent.change(screen.getByLabelText("Sales unit"), { target: { value: "13" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "50" } });
    await waitFor(() => expect(state.getItems()[0]).toMatchObject({
      sales_unit_id: 13, package_content_qty: "50", qty: 2, rate: 2500,
    }));
  });
  it("derives variable package price and retains manual override", async () => {
    const state = {};
    render(<ProductTable type="billing" initialItems={[{
      product_id: 3, product_name: "Rice", qty: 1, unit: "Kilogram", rate: 96,
      selling_price_exc_tax: 96, stock_qty: 25, stock_unit: "Kilogram",
    }]} onGetItems={(getItems) => { state.getItems = getItems; }} />);
    await waitFor(() => expect(screen.getByLabelText("Sales unit").value).toBe("12"));
    fireEvent.change(screen.getByLabelText("Sales unit"), { target: { value: "15" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "100" } });
    await waitFor(() => expect(state.getItems()[0].rate).toBe(9600));
    expect(screen.getByText(/Insufficient stock/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "50" } });
    await waitFor(() => expect(state.getItems()[0].rate).toBe(4800));
    const rateInput = screen.getByDisplayValue("4800");
    fireEvent.change(rateInput, { target: { value: "4700" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "150" } });
    await waitFor(() => expect(state.getItems()[0].rate).toBe(4700));
  });
  it("reports location shortage for posting controls", async () => {
    const onStockError = vi.fn();
    render(<ProductTable type="billing" salesStockLocationId={2} onStockError={onStockError}
      initialItems={[{ product_id: 3, product_name: "Rice", qty: 1, unit: "Kilogram",
        rate: 96, selling_price_exc_tax: 96 }]} />);
    await waitFor(() => expect(screen.getByLabelText("Sales unit").value).toBe("12"));
    fireEvent.change(screen.getByLabelText("Sales unit"), { target: { value: "15" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "100" } });
    await waitFor(() => expect(onStockError).toHaveBeenLastCalledWith(
      expect.stringContaining("Available: 25")));
  });
});

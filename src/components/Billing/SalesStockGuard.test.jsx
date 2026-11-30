// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";

const availability = vi.hoisted(() => vi.fn());
vi.mock("../common/ProductSearchInput", () => ({
  default: () => null, ensureSharedProducts: () => Promise.resolve([]),
  findProductByBarcode: () => undefined, findProductById: () => undefined,
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [
  { id: 12, name: "Kilogram" }, { id: 19, name: "Bag" },
] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));
vi.mock("../../services/creations/taxService", () => ({ getAllTaxes: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/creations/taxComponentService", () => ({ getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: () => Promise.resolve({ data: { base_unit_id: 12, data: [
    { unit_id: 19, is_active: true, sales_enabled: true,
      variable_package_size: true, sales_price: null },
  ] } }),
}));
vi.mock("../../services/inventory/StockService", () => ({
  getSalesStockAvailability: availability,
  getStockReport: () => Promise.resolve({ data: { data: [] } }),
}));

import ProductTable from "./ProductTable";
import ActionFooter from "./ActionFooter";

function Harness({ initialItems, locationId = 2 }) {
  const [error, setError] = useState(null);
  return <>
    <ProductTable type="billing" initialItems={initialItems} salesStockLocationId={locationId}
      onStockError={setError} />
    <ActionFooter grandTotal={0} actionsDisabled={Boolean(error)}
      onPrimary={() => {}} onSecondary={() => {}} />
    <output data-testid="stock-error">{error || ""}</output>
  </>;
}

const rice = (qty) => [{ product_id: 7, product_name: "Rose Rice", qty,
  unit: "Kilogram", rate: 96, selling_price_exc_tax: 96, stock_qty: 25,
  stock_unit: "Kilogram" }];
const save = () => screen.getByRole("button", { name: "Save" });
const savePrint = () => screen.getByRole("button", { name: "Save & Print" });

afterEach(() => { cleanup(); availability.mockReset(); });

describe("sales stock posting controls", () => {
  it.each([[3, false], [25, false], [26, true]])("25 KG available, %i KG requested", async (qty, blocked) => {
    availability.mockResolvedValue({ data: { data: { available_base_qty: "25" } } });
    render(<Harness initialItems={rice(qty)} />);
    await waitFor(() => expect(screen.getByLabelText("Sales unit").value).toBe("12"));
    await waitFor(() => expect(save().disabled).toBe(blocked));
    expect(savePrint().disabled).toBe(blocked);
    if (blocked) expect(screen.getByTestId("stock-error").textContent).toContain("Available: 25");
  });

  it("blocks 100 KG Bag and recalculates after content change", async () => {
    availability.mockResolvedValue({ data: { data: { available_base_qty: "25" } } });
    render(<Harness initialItems={rice(1)} />);
    await waitFor(() => expect(screen.getByLabelText("Sales unit").value).toBe("12"));
    fireEvent.change(screen.getByLabelText("Sales unit"), { target: { value: "19" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "100" } });
    await waitFor(() => expect(save().disabled).toBe(true));
    expect(screen.getByTestId("stock-error").textContent).toContain("Required: 100");
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "20" } });
    await waitFor(() => expect(save().disabled).toBe(false));
  });

  it("blocks while stock loads and when request fails", async () => {
    availability.mockImplementation(() => new Promise(() => {}));
    const view = render(<Harness initialItems={rice(3)} />);
    await waitFor(() => expect(screen.getByTestId("stock-error").textContent).toContain("Checking stock"));
    expect(save().disabled).toBe(true);
    view.unmount();
    availability.mockRejectedValue(new Error("offline"));
    render(<Harness initialItems={rice(3)} />);
    await waitFor(() => expect(save().disabled).toBe(true));
    expect(savePrint().disabled).toBe(true);
    await waitFor(() => expect(screen.getByTestId("stock-error").textContent).toContain("Could not check stock"));
  });

  it("refreshes stock on location change", async () => {
    availability.mockImplementation((_product, location) => Promise.resolve({
      data: { data: { available_base_qty: location === 2 ? "25" : "0" } },
    }));
    const items = rice(3);
    const view = render(<Harness initialItems={items} locationId={2} />);
    await waitFor(() => expect(save().disabled).toBe(false));
    view.rerender(<Harness initialItems={items} locationId={3} />);
    await waitFor(() => expect(save().disabled).toBe(true));
    expect(availability).toHaveBeenCalledWith(7, 3);
  });

  it("clears old product availability when product changes", async () => {
    availability.mockImplementation((product) => product === 7
      ? Promise.resolve({ data: { data: { available_base_qty: "25" } } })
      : new Promise(() => {}));
    const view = render(<Harness initialItems={rice(3)} />);
    await waitFor(() => expect(save().disabled).toBe(false));
    view.rerender(<Harness initialItems={[{ ...rice(3)[0], product_id: 8, product_name: "Other Rice" }]} />);
    await waitFor(() => expect(availability).toHaveBeenCalledWith(8, 2));
    await waitFor(() => expect(save().disabled).toBe(true));
    expect(screen.getByTestId("stock-error").textContent).toContain("Other Rice");
  });
});

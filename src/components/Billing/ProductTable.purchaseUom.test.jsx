// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const purchaseUnit = vi.hoisted(() => ({ price: "2500" }));

vi.mock("../common/ProductSearchInput", () => ({
  default: ({ onSelect }) => <button type="button" onClick={() => onSelect({
    id: 3, name: "Rose Rice", unit_name: "Kilogram", purchase_cost: "80",
    is_inventory_tracked: true, tracking_mode: "quantity",
  })}>Pick Rose Rice</button>,
  ensureSharedProducts: () => Promise.resolve([]),
  findProductByBarcode: () => undefined,
  findProductById: () => undefined,
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [
  { id: 12, name: "Kilogram" }, { id: 13, name: "Bag" },
] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));
vi.mock("../../services/creations/taxService", () => ({
  getAllTaxes: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/creations/taxComponentService", () => ({
  getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }),
}));
vi.mock("../../services/inventory/batchService", () => ({
  getBatchByBarcode: () => Promise.resolve(null),
}));
vi.mock("../../services/inventory/purchaseService", () => ({
  getPurchaseProductUnits: () => Promise.resolve({ data: { base_unit_id: 12, data: [
    { unit_id: 13, is_active: true, purchase_enabled: true,
      variable_package_size: true, purchase_price: purchaseUnit.price },
  ] } }),
}));

import ProductTable from "./ProductTable";
import { toPresetItems } from "../../pages/inventory/purchaseReturnLines";

afterEach(() => { cleanup(); purchaseUnit.price = "2500"; });

describe("purchase unit selector", () => {
  it("defaults to base and sends actual Bag content with the selected ID and suggested rate", async () => {
    const state = {};
    render(<ProductTable type="purchase" initialItems={[{
      product_id: 3, product_name: "Rice", qty: 10, unit: "Kilogram", rate: 50,
    }]} onGetItems={(getItems) => { state.getItems = getItems; }} />);
    await waitFor(() => expect(screen.getByLabelText("Purchase unit").value).toBe("12"));
    await waitFor(() => expect(state.getItems()[0].purchase_unit_id).toBe(12));
    fireEvent.change(screen.getByLabelText("Purchase unit"), { target: { value: "13" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "50" } });
    await waitFor(() => expect(state.getItems()[0]).toMatchObject({
      purchase_unit_id: 13, package_content_qty: "50", qty: 10, rate: 2500,
    }));
  });

  it.each([["50", 4000], ["100", 8000], ["150", 12000]])(
    "suggests actual %s KG Bag price from base cost and updates amount", async (content, rate) => {
      purchaseUnit.price = null;
      const state = {};
      const { container } = render(<ProductTable type="purchase" onGetItems={(getItems) => { state.getItems = getItems; }} />);
      fireEvent.click(screen.getByText("Pick Rose Rice"));
      fireEvent.change(container.querySelector("tbody tr td:nth-child(3) input"), { target: { value: "1" } });
      await waitFor(() => expect(screen.getByLabelText("Purchase unit").value).toBe("12"));
      fireEvent.change(screen.getByLabelText("Purchase unit"), { target: { value: "13" } });
      expect(screen.getByLabelText("Purchase rate per Bag").value).toBe("0");
      fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: content } });
      await waitFor(() => expect(state.getItems()[0]).toMatchObject({
        qty: 1, purchase_unit_id: 13, package_content_qty: content, rate,
      }));
      expect(screen.getByLabelText("Purchase rate per Bag").value).toBe(String(rate));
      expect(screen.getByText("Based on 80 per base unit; rate per Bag")).toBeTruthy();
      expect(Number(container.querySelector("tbody tr td:nth-child(6)").textContent.replaceAll(",", ""))).toBe(rate);
    },
  );

  it("keeps a manually entered per-Bag rate when package content changes", async () => {
    purchaseUnit.price = null;
    const state = {};
    render(<ProductTable type="purchase" onGetItems={(getItems) => { state.getItems = getItems; }} />);
    fireEvent.click(screen.getByText("Pick Rose Rice"));
    await waitFor(() => expect(screen.getByLabelText("Purchase unit").value).toBe("12"));
    fireEvent.change(screen.getByLabelText("Purchase unit"), { target: { value: "13" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Purchase rate per Bag"), { target: { value: "7500" } });
    fireEvent.change(screen.getByLabelText("Base unit content per package"), { target: { value: "150" } });
    await waitFor(() => expect(state.getItems()[0]).toMatchObject({
      purchase_unit_id: 13, package_content_qty: "150", rate: 7500,
    }));
  });
});

describe("source-linked purchase return unit selector", () => {
  const source = {
    purchase_item_id: 9, product_id: 3, product_name: "Rose Rice", product_code: "PO-0005",
    purchased_qty: 1, already_returned_qty: 0, returnable_qty: "1",
    returnable_base_qty: "100", already_returned_base_qty: "0",
    unit: "Bag", entered_unit_id: 13, entered_unit_name: "Bag",
    base_unit_id: 12, base_unit_name: "Kilogram", conversion_factor: "100",
    package_content_qty: "100", rate: 8000, tax_pct: 0,
  };

  it("keeps full Bag return and offers a 25 KG return at the proportional rate", async () => {
    const state = {};
    const preset = toPresetItems([source]);
    const { container } = render(<ProductTable type="purchase_return" presetItems={preset}
      onGetItems={(getItems) => { state.getItems = getItems; }} />);
    await waitFor(() => expect(screen.getByLabelText("Return unit for Rose Rice").value).toBe("13"));
    expect(state.getItems()[0]).toMatchObject({ qty: 1, unit: "Bag", rate: 8000, return_unit_id: 13 });
    expect(screen.getByText(/Original content: 100 Kilogram per Bag/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Return unit for Rose Rice"), { target: { value: "12" } });
    fireEvent.change(container.querySelector("tbody tr td:nth-child(3) input"), { target: { value: "25" } });
    await waitFor(() => expect(state.getItems()[0]).toMatchObject({
      purchase_item_id: 9, qty: 25, unit: "Kilogram", rate: 80, return_unit_id: 12,
    }));
    expect(screen.getByText(/Remaining: 100 Kilogram/)).toBeTruthy();
    expect(Number(container.querySelector("tbody tr td:nth-child(6)").textContent.replaceAll(",", ""))).toBe(2000);
  });

  it("maps PINV-0007 API fields to Bag and Kilogram, then uses 75 KG remaining", async () => {
    const state = {};
    const apiLine = {
      purchase_item_id: 9, batch_id: null, product_id: 5,
      product_name: "Rose Rice", product_code: "PO-0005", purchased_qty: 1,
      already_returned_qty: "0.25", returnable_qty: "0.75",
      already_returned_base_qty: "25", returnable_base_qty: "75",
      unit: "Bag", rate: 8000, tax_pct: 0, tracking_mode: "quantity",
      entered_unit_id: 19, entered_unit_name: "Bag", base_unit_id: 12,
      base_unit_name: "Kilogram", conversion_factor: "100.000000000",
      package_content_qty: "100.000000000",
    };
    const { container } = render(<ProductTable type="purchase_return" presetItems={toPresetItems([apiLine])}
      onGetItems={(getItems) => { state.getItems = getItems; }} />);
    const unit = await screen.findByLabelText("Return unit for Rose Rice");
    expect(Array.from(unit.options).map((option) => option.textContent)).toEqual([
      "Bag (purchased)", "Kilogram (partial return)",
    ]);
    fireEvent.change(unit, { target: { value: "12" } });
    fireEvent.change(container.querySelector("tbody tr td:nth-child(3) input"), { target: { value: "25" } });
    await waitFor(() => expect(state.getItems()[0]).toMatchObject({
      purchase_item_id: 9, return_unit_id: 12, qty: 25, unit: "Kilogram", rate: 80,
    }));
    expect(screen.getByText(/Remaining: 75 Kilogram/)).toBeTruthy();
    expect(Number(container.querySelector("tbody tr td:nth-child(6)").textContent.replaceAll(",", ""))).toBe(2000);
  });
});

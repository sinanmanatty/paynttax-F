// @vitest-environment jsdom
// Create Item > Pricing: Tax Master is the only tax input; no manual % fields; legacy rates preserved.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../services/creations/categoryService", () => ({ getParentCategories: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../services/creations/unitService", () => ({
  createUnit: vi.fn(), getParentUnits: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock("../../services/creations/stockLocationService", () => ({ getStockLocations: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../services/creations/kotMasterService", () => ({ getKitchens: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../services/creations/taxService", () => ({
  getAllTaxes: vi.fn().mockResolvedValue({
    data: [{ id: 1, tax_name: "GST 18", sales_rate: 18, purchase_rate: 18, calculation_type: "percentage" }],
  }),
}));
vi.mock("../../services/creations/barcodeSeriesService", () => ({
  getBarcodeSeries: vi.fn().mockResolvedValue({ data: [] }),
  previewBarcodeSeriesCode: vi.fn().mockResolvedValue({ data: {} }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({ getTenantCurrency: vi.fn().mockResolvedValue("INR") }));
vi.mock("../common/RightDrawer", () => ({ default: () => null }));
vi.mock("./CategoryForm", () => ({ default: () => null }));
vi.mock("./unitiForm", () => ({ default: () => null }));

import { useAuthStore } from "../../store/authStore";
import ProductForm from "./productForm";

const mountForm = (initialData?: any, mode: "create" | "edit" = "create") => {
  const setFormData = vi.fn();
  render(<ProductForm mode={mode} initialData={initialData} setFormData={setFormData} />);
  const last = () => setFormData.mock.calls[setFormData.mock.calls.length - 1]?.[0];
  return { last };
};

const manualInput = (name: string) => document.querySelector(`input[name="${name}"]`);

beforeEach(() => {
  useAuthStore.setState({ businessCategory: "GROCERY", staffRole: null } as any);
});
afterEach(cleanup);

describe("Create Item tax fields", () => {
  it("new item: no manual tax inputs, no tax, payload carries zero rates and no masters", async () => {
    const { last } = mountForm();
    await waitFor(() => expect(screen.getByText("Sales Tax (Tax Master)")).toBeTruthy());
    expect(manualInput("sale_tax_percent")).toBeNull();
    expect(manualInput("purchase_tax_percent")).toBeNull();
    expect(screen.queryByText(/None \(manual rate\)/)).toBeNull();
    expect(screen.getAllByText("No tax").length).toBeGreaterThan(0);
    await waitFor(() => expect(last()).toBeTruthy());
    expect(last().sale_tax_percent).toBe(0);
    expect(last().purchase_tax_percent).toBe(0);
    expect(last().default_sales_tax_id).toBeNull();
    expect(last().default_purchase_tax_id).toBeNull();
  });

  it("existing product with a historical manual rate keeps it, shows it read-only, and survives unrelated edits", async () => {
    const { last } = mountForm(
      { id: 9, name: "Old Item", item_type: "product", sale_tax_percent: 12, purchase_tax_percent: 5,
        default_sales_tax_id: null, default_purchase_tax_id: null },
      "edit",
    );
    await waitFor(() => expect(screen.getByText(/Existing saved rate: 12%/)).toBeTruthy());
    expect(screen.getByText(/Existing saved rate: 5%/)).toBeTruthy();
    expect(manualInput("sale_tax_percent")).toBeNull();
    expect(manualInput("purchase_tax_percent")).toBeNull();
    const nameInput = document.querySelector('input[name="name"]') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { name: "name", value: "Old Item 2" } });
    await waitFor(() => expect(last().name).toBe("Old Item 2"));
    expect(last().sale_tax_percent).toBe(12);
    expect(last().purchase_tax_percent).toBe(5);
    expect(last().default_sales_tax_id).toBeNull();
  });

  it("existing product with a Tax Master shows its rate from the master and saves both fields unchanged", async () => {
    const { last } = mountForm(
      { id: 10, name: "Taxed", item_type: "product", sale_tax_percent: 18, purchase_tax_percent: 18,
        default_sales_tax_id: 1, default_purchase_tax_id: 1 },
      "edit",
    );
    await waitFor(() => expect(screen.getAllByText(/\(from Tax Master\)/).length).toBe(2));
    expect(last().sale_tax_percent).toBe(18);
    expect(last().default_sales_tax_id).toBe(1);
    expect(last().default_purchase_tax_id).toBe(1);
  });
});

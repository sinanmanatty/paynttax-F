// @vitest-environment jsdom
// Product Master: "Requires Kitchen Preparation" (direct-service products).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../services/creations/categoryService", () => ({ getParentCategories: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../services/creations/unitService", () => ({
  createUnit: vi.fn(), getParentUnits: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock("../../services/creations/stockLocationService", () => ({ getStockLocations: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../services/creations/kotMasterService", () => ({
  getKitchens: vi.fn().mockResolvedValue({ data: [{ id: 5, name: "Main Kitchen" }] }),
}));
vi.mock("../../services/creations/taxService", () => ({ getAllTaxes: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../services/creations/barcodeSeriesService", () => ({
  getBarcodeSeries: vi.fn().mockResolvedValue({ data: [] }),
  previewBarcodeSeriesCode: vi.fn().mockResolvedValue({ data: {} }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({ getTenantCurrency: vi.fn().mockResolvedValue("INR") }));
vi.mock("../common/RightDrawer", () => ({ default: () => null }));
vi.mock("./CategoryForm", () => ({ default: () => null }));
vi.mock("./unitiForm", () => ({ default: () => null }));

import { useAuthStore } from "../../store/authStore";
import ProductForm, { DEFAULT } from "./productForm";

const mountForm = (initialData?: any, mode: "create" | "edit" = "create") => {
  const setFormData = vi.fn();
  render(<ProductForm mode={mode} initialData={initialData} setFormData={setFormData} />);
  const last = () => setFormData.mock.calls[setFormData.mock.calls.length - 1]?.[0];
  return { last };
};

const checkboxByName = (name: string) =>
  document.querySelector(`input[type="checkbox"][name="${name}"]`) as HTMLInputElement;
const stationSelect = () => screen.queryByText("Kitchen Station");

beforeEach(() => {
  useAuthStore.setState({ businessCategory: "RESTAURANT", staffRole: null } as any);
});
afterEach(cleanup);

describe("Requires Kitchen Preparation (Product Master)", () => {
  it("default form value is TRUE (kitchen required)", () => {
    expect(DEFAULT.requires_kitchen).toBe(true);
  });

  it("new product: toggle checked and kitchen station visible; payload carries true", async () => {
    const { last } = mountForm();
    await waitFor(() => expect(checkboxByName("requires_kitchen")).toBeTruthy());
    expect(screen.getByText("Requires Kitchen Preparation")).toBeTruthy();
    expect(checkboxByName("requires_kitchen").checked).toBe(true);
    expect(stationSelect()).not.toBeNull();
    expect(last().requires_kitchen).toBe(true);
  });

  it("turning it OFF hides Kitchen Station and saves requires_kitchen=false", async () => {
    const { last } = mountForm();
    await waitFor(() => expect(checkboxByName("requires_kitchen")).toBeTruthy());
    fireEvent.click(checkboxByName("requires_kitchen"));
    await waitFor(() => expect(last().requires_kitchen).toBe(false));
    expect(checkboxByName("requires_kitchen").checked).toBe(false);
    expect(stationSelect()).toBeNull();
    // turning it back ON restores the station field
    fireEvent.click(checkboxByName("requires_kitchen"));
    await waitFor(() => expect(last().requires_kitchen).toBe(true));
    expect(stationSelect()).not.toBeNull();
  });

  it("loads a saved direct-service product as OFF", async () => {
    const { last } = mountForm({ id: 1, name: "Water", item_type: "product", requires_kitchen: false, kitchen_id: null }, "edit");
    await waitFor(() => expect(checkboxByName("requires_kitchen").checked).toBe(false));
    expect(stationSelect()).toBeNull();
    expect(last().requires_kitchen).toBe(false);
  });

  it("existing products with no value (legacy payload) load as TRUE and keep their station", async () => {
    const { last } = mountForm({ id: 2, name: "Burger", item_type: "product", kitchen_id: 5 }, "edit");
    await waitFor(() => expect(checkboxByName("requires_kitchen").checked).toBe(true));
    await waitFor(() => expect(last().kitchen_id).toBe(5));
    expect(last().requires_kitchen).toBe(true);
  });

  it("show_in_kot stays independent of requires_kitchen, in both directions", async () => {
    const { last } = mountForm();
    await waitFor(() => expect(checkboxByName("show_in_kot")).toBeTruthy());
    expect(checkboxByName("show_in_kot").checked).toBe(true);
    // requires_kitchen off does not touch show_in_kot
    fireEvent.click(checkboxByName("requires_kitchen"));
    await waitFor(() => expect(last().requires_kitchen).toBe(false));
    expect(last().show_in_kot).toBe(true);
    // show_in_kot off does not touch requires_kitchen
    fireEvent.click(checkboxByName("requires_kitchen"));
    fireEvent.click(checkboxByName("show_in_kot"));
    await waitFor(() => expect(last().show_in_kot).toBe(false));
    expect(last().requires_kitchen).toBe(true);
  });

  it("hidden for non restaurant/cafe businesses (no kitchen concept there)", () => {
    useAuthStore.setState({ businessCategory: "RETAIL", staffRole: null } as any);
    mountForm();
    expect(checkboxByName("requires_kitchen")).toBeNull();
  });
});

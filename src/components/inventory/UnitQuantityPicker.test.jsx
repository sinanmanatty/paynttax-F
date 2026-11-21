// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import UnitQuantityPicker, { clearUnitPickerCache, conversionModeOf, formatQty } from "./UnitQuantityPicker";

const mocks = vi.hoisted(() => ({ getProductUnits: vi.fn(), getUnits: vi.fn(), previewConversion: vi.fn() }));
vi.mock("../../services/creations/productUomService", () => ({ getProductUnits: mocks.getProductUnits }));
vi.mock("../../services/creations/unitService", () => ({ getUnits: mocks.getUnits }));
vi.mock("../../services/inventory/uomV3Service", () => ({ previewConversion: mocks.previewConversion }));

const configured = {
  base_unit_id: 12, default_purchase_unit_id: 15, default_sales_unit_id: null,
  data: [
    { unit_id: 15, purchase_enabled: true, sales_enabled: true, conversion_mode: "FIXED", default_conversion_factor: "50.0000" },
    { unit_id: 16, purchase_enabled: true, sales_enabled: false, conversion_mode: "VARIABLE", pack_sizes: ["48", "52"] },
  ],
};

beforeEach(() => {
  clearUnitPickerCache();
  mocks.getUnits.mockResolvedValue({ data: { data: [{ id: 12, name: "Kilogram", short_name: "Kg" },
    { id: 15, name: "Bag", short_name: "Bag" }, { id: 16, name: "Sack", short_name: "Sack" }] } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("unit picker helpers", () => {
  it("derives the mode of pre-v3 rows and trims trailing zeros", () => {
    expect(conversionModeOf({ variable_package_size: true })).toBe("VARIABLE");
    expect(conversionModeOf({})).toBe("FIXED");
    expect(formatQty("50.0000")).toBe("50");
    expect(formatQty("0.2500")).toBe("0.25");
  });
});

describe("UnitQuantityPicker", () => {
  it("keeps a product without a verified base unit base-only", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: { base_unit_id: null, data: [] } });
    const onPreview = vi.fn();
    render(<UnitQuantityPicker productId={1} unitId={null} qty="3" onPreview={onPreview} />);
    expect(await screen.findByText("Base unit")).toBeTruthy();
    await waitFor(() => expect(onPreview).toHaveBeenCalledWith({ base_qty: "3", conversion_factor: "1", legacy: true }));
    expect(mocks.previewConversion).not.toHaveBeenCalled();
  });

  it("shows the server-converted base quantity for a fixed unit", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: configured });
    mocks.previewConversion.mockResolvedValue({ data: { data: { base_qty: "100.0000", conversion_factor: "50" } } });
    render(<UnitQuantityPicker productId={2} unitId={15} qty="2" side="stock" />);
    expect(await screen.findByRole("option", { name: "Bag = 50 Kg" })).toBeTruthy();
    expect(await screen.findByText("= 100 Kg", {}, { timeout: 2000 })).toBeTruthy();
    expect(mocks.previewConversion).toHaveBeenCalledWith(2, { unit_id: 15, qty: "2", side: "stock" });
  });

  it("requires content for a variable unit before asking the server", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: configured });
    render(<UnitQuantityPicker productId={3} unitId={16} qty="1" side="purchase" />);
    expect(await screen.findByText("Enter the content in Kg")).toBeTruthy();
    expect(screen.getByLabelText("Content per unit")).toBeTruthy();
    expect(mocks.previewConversion).not.toHaveBeenCalled();
  });

  it("shows the server's validation error instead of converting locally", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: configured });
    mocks.previewConversion.mockRejectedValue({ response: { data: { detail: "Content 60 is above the maximum 55" } } });
    render(<UnitQuantityPicker productId={4} unitId={16} qty="1" content="60" side="purchase" />);
    expect(await screen.findByText("Content 60 is above the maximum 55", {}, { timeout: 2000 })).toBeTruthy();
  });

  it("pre-selects the default purchase unit once and hides units not enabled for sale", async () => {
    mocks.getProductUnits.mockResolvedValue({ data: configured });
    const onChange = vi.fn();
    const { unmount } = render(<UnitQuantityPicker productId={5} unitId={null} qty="" side="purchase" applyDefault
      onChange={onChange} />);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ unit_id: 15, package_content_qty: "" }));
    unmount();
    render(<UnitQuantityPicker productId={5} unitId={null} qty="" side="sale" />);
    await screen.findByRole("option", { name: "Kg (base)" });
    expect(screen.queryByRole("option", { name: /Sack/ })).toBeNull();
  });
});

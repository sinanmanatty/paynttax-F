// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import StockReportPage from "./StockReportPage";
import * as stockService from "../../services/inventory/StockService";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/Billing/BillingHeaderCard", () => ({ default: () => null }));
vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));
vi.mock("../../i18n", () => ({
  useLanguage: () => ({ t: (label: string) => label }),
}));

const sampleItems: stockService.StockItem[] = [
  {
    product_id: 1,
    name: "Apple",
    code: "APL-1",
    barcode: "111",
    item_type: "product",
    purchase_cost: 50,
    selling_price_exc_tax: 80,
    selling_price_inc_tax: 80,
    min_selling_rate: 0,
    max_selling_rate: 0,
    margin_percent: 0,
    margin_amount: 0,
    stock: 15,
    stock_value: 750,
    min_stock_qty: 0,
    max_stock_qty: 0,
    reorder_level: 0,
    opening_stock_qty: 0,
    opening_stock_cost: 0,
    stock_location: "Main Store",
    status: "IN STOCK",
  },
  {
    product_id: 2,
    name: "Banana",
    code: "BAN-2",
    barcode: "222",
    item_type: "product",
    purchase_cost: 20,
    selling_price_exc_tax: 40,
    selling_price_inc_tax: 40,
    min_selling_rate: 0,
    max_selling_rate: 0,
    margin_percent: 0,
    margin_amount: 0,
    stock: 0,
    stock_value: 0,
    min_stock_qty: 0,
    max_stock_qty: 0,
    reorder_level: 0,
    opening_stock_qty: 0,
    opening_stock_cost: 0,
    stock_location: "Warehouse A",
    status: "OUT OF STOCK",
  },
  {
    product_id: 3,
    name: "Cocoa",
    code: "COC-3",
    barcode: "333",
    item_type: "raw_material",
    purchase_cost: 100,
    selling_price_exc_tax: 150,
    selling_price_inc_tax: 150,
    min_selling_rate: 0,
    max_selling_rate: 0,
    margin_percent: 0,
    margin_amount: 0,
    stock: -3,
    stock_value: -300,
    min_stock_qty: 0,
    max_stock_qty: 0,
    reorder_level: 0,
    opening_stock_qty: 0,
    opening_stock_cost: 0,
    stock_location: "Main Store",
    status: "LOW STOCK",
  },
];

describe("StockReportPage single-row filters & header sorting", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(stockService, "getStockReport").mockResolvedValue({
      status: 200,
      data: { success: true, data: sampleItems },
    } as any);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("replaces legacy checkboxes/Filter By/Sort By/Sort Order/Show with one compact bar", async () => {
    render(
      <MemoryRouter>
        <StockReportPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getAllByText("Apple").length).toBeGreaterThan(0));
    expect(screen.getByLabelText("Stock Location")).toBeTruthy();
    expect(screen.getByLabelText("Item Type")).toBeTruthy();
    expect(screen.getByLabelText("Stock Status")).toBeTruthy();
    expect(screen.getByLabelText("Search")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();

    expect(screen.queryByText("Filter By")).toBeNull();
    expect(screen.queryByText("Sort By")).toBeNull();
    expect(screen.queryByText("Sort Order")).toBeNull();
    expect(screen.queryByText("Display Negative Stock Items")).toBeNull();
    expect(screen.queryByText("Display Zero Stock Items")).toBeNull();
    expect(screen.queryByText("Display Available Items")).toBeNull();
    expect(screen.queryByRole("button", { name: "Show" })).toBeNull();
  });

  it("filters via Stock Status and live Search, and sorts by clicking column headers", async () => {
    render(
      <MemoryRouter>
        <StockReportPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getAllByText("Apple").length).toBeGreaterThan(0));

    // Stock Status -> Negative Stock filters strictly to negative stock row
    fireEvent.click(screen.getByLabelText("Stock Status"));
    fireEvent.mouseDown(await screen.findByRole("option", { name: "Negative Stock" }));
    expect(screen.getAllByText("Cocoa").length).toBeGreaterThan(0);
    expect(screen.queryByText("Apple")).toBeNull();

    // Clear resets filters
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getAllByText("Apple").length).toBeGreaterThan(0);

    // Live search matches item code
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "BAN-2" } });
    expect(screen.getAllByText("Banana").length).toBeGreaterThan(0);
    expect(screen.queryByText("Apple")).toBeNull();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "" } });

    // Header sort on STOCK toggles ascending (-3 first) then descending (15 first)
    const stockBtn = screen.getByRole("button", { name: "STOCK" });
    fireEvent.click(stockBtn);
    expect(stockBtn.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
    let rows = Array.from(document.querySelectorAll("table tbody tr")).slice(1);
    expect(rows[0].textContent).toContain("Cocoa");

    fireEvent.click(stockBtn);
    expect(stockBtn.closest("th")?.getAttribute("aria-sort")).toBe("descending");
    rows = Array.from(document.querySelectorAll("table tbody tr")).slice(1);
    expect(rows[0].textContent).toContain("Apple");
  });
});

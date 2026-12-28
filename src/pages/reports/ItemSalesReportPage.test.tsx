// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const seen = vi.hoisted(() => ({ config: null as null | { data: { itemName: string }[]; footer?: unknown; filtersSlot: unknown; errorMessage?: string | null } }));
vi.mock("../../components/reports/ReportListPage", () => ({
  default: ({ config }: { config: NonNullable<typeof seen.config> }) => {
    seen.config = config;
    return <div>{config.filtersSlot as never}{config.data.map((r) => <p key={r.itemName}>{r.itemName}</p>)}{config.footer as never}{config.errorMessage}</div>;
  },
}));
vi.mock("../../components/Dashboard/AdminBranchSelector.jsx", () => ({ default: () => null }));
const getItemSalesReport = vi.hoisted(() => vi.fn());
vi.mock("../../services/reports/reportsService", async (orig) => ({ ...(await orig<object>()), getItemSalesReport }));
import ItemSalesReportPage from "./ItemSalesReportPage";

afterEach(cleanup);
const row = (itemName: string, category: string) => ({ productId: 1, itemName, category, itemCode: "-", unit: "Nos", openItem: false, bills: 1, soldQty: 1,
  returnQty: 0, netQty: 1, grossAmount: 1, discount: 0, returnAmount: 0, netSales: 1, tax: 0, total: 1, sharePercent: 50 });

describe("ItemSalesReportPage", () => {
  it("filters by category and shows order charges only beside the whole list", async () => {
    getItemSalesReport.mockResolvedValue({ rows: [row("Dosa", "Food"), row("Tea", "Drinks")], totals: { netSales: 2, tax: 0, total: 2, orderCharges: 7, collectedFees: 0 } });
    render(<ItemSalesReportPage />);
    expect(await screen.findByText("Dosa")).toBeTruthy();
    expect(screen.getByText(/not in the list/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Drinks" } });
    expect(screen.queryByText("Dosa")).toBeNull();
    expect(screen.getByText("Tea")).toBeTruthy();
    expect(screen.queryByText(/not in the list/)).toBeNull();
  });

  it("names fees collected for others apart from the order charges", async () => {
    getItemSalesReport.mockResolvedValue({ rows: [row("Dosa", "Food")], totals: { netSales: 1, tax: 0, total: 1, orderCharges: 0, collectedFees: 3.5 } });
    render(<ItemSalesReportPage />);
    expect((await screen.findByText(/not sales/)).textContent).toMatch(/3\.50$/);
    expect(screen.queryByText(/not in the list/)).toBeNull();
  });

  it("says when the report cannot load", async () => {
    getItemSalesReport.mockRejectedValue(new Error("x"));
    render(<ItemSalesReportPage />);
    await waitFor(() => expect(seen.config?.errorMessage).toBeTruthy());
  });
});

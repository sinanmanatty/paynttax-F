import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const stockReport = vi.hoisted(() => vi.fn());
vi.mock("../common/ProductSearchInput", () => ({
  default: (props: { stockUnavailable?: boolean }) => (
    <span data-testid="search">{props.stockUnavailable ? "unavailable" : "available"}</span>
  ),
  ensureSharedProducts: () => Promise.resolve([]),
  findProductByBarcode: () => undefined, findProductById: () => undefined,
}));
vi.mock("../common/useUnits", () => ({ useUnits: () => ({ units: [] }) }));
vi.mock("../common/UnitSelect", () => ({ default: () => null }));
vi.mock("../../hooks/useBarcodeScanner", () => ({ useBarcodeScanner: () => undefined }));
vi.mock("../../services/creations/taxService", () => ({ getAllTaxes: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/creations/taxComponentService", () => ({ getAllTaxComponents: () => Promise.resolve({ data: { data: [] } }) }));
vi.mock("../../services/inventory/batchService", () => ({ getBatchByBarcode: () => Promise.resolve(null) }));
vi.mock("../../services/inventory/StockService", () => ({
  getSalesStockAvailability: () => Promise.resolve({ data: { data: {} } }),
  getStockReport: stockReport,
}));

import ProductTable from "./ProductTable";

afterEach(cleanup);

describe("ProductTable location stock", () => {
  it("tells the item search when the location stock report is refused", async () => {
    stockReport.mockRejectedValue({ response: { status: 403 } });
    render(<ProductTable type="billing" salesStockLocationId={4} />);
    await waitFor(() => expect(screen.getAllByTestId("search")[0].textContent).toBe("unavailable"));
  });
  it("does not report unavailable when the report loads", async () => {
    stockReport.mockResolvedValue({ data: { data: [] } });
    render(<ProductTable type="billing" salesStockLocationId={4} />);
    await waitFor(() => expect(stockReport).toHaveBeenCalledWith(4));
    expect(screen.getAllByTestId("search")[0].textContent).toBe("available");
  });
});

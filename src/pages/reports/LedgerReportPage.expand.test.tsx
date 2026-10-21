// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LedgerReportPage, { normalizeItemDetail, resolveItemDetails } from "./LedgerReportPage";

const api = vi.hoisted(() => ({
  getAllLedgers: vi.fn(),
  getBanks: vi.fn(),
  getLedgerReport: vi.fn(),
}));

vi.mock("../../services/creations/ledgerService", () => ({
  getAllLedgers: () => api.getAllLedgers(),
}));

vi.mock("../../services/creations/bankService", () => ({
  getBanks: () => api.getBanks(),
}));

vi.mock("../../services/reports/reportsService", () => ({
  getLedgerReport: (filters: any) => api.getLedgerReport(filters),
}));

vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));

vi.mock("../../utils/exportToExcel", () => ({
  exportTableToExcel: vi.fn(),
}));

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: any) => <div data-testid="layout">{children}</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => null,
}));

vi.mock("../../components/common/mineWhiteBody", () => ({
  default: ({ children }: any) => <div>{children}</div>,
}));

vi.mock("react-hot-toast", () => ({
  default: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe("LedgerReportPage - Expandable Transaction Details", () => {
  const sampleRows = [
    {
      id: "opening-balance",
      date: "",
      voucherNo: "",
      voucherType: "",
      ledgerName: "Opening Balance",
      debit: 0,
      credit: 0,
      balance: 0,
      balanceType: "DR",
      isSummary: true,
    },
    {
      id: "accounting-SalesInvoice-1-10",
      date: "2026-03-01",
      voucherNo: "INV-001",
      voucherType: "Sales Invoice",
      ledgerName: "Acme Corp",
      debit: 1500,
      credit: 0,
      balance: 1500,
      balanceType: "DR",
      narration: "Sale of electronic parts",
      itemDetails: [
        {
          productName: "Sensor Module A",
          productCode: "SMA-01",
          qty: 2,
          unit: "Pcs",
          rate: 500,
          amount: 1000,
          discount: 0,
          tax: 180,
          total: 1180,
        },
        {
          productName: "Sensor Module B",
          productCode: "SMB-02",
          qty: 1,
          unit: "Pcs",
          rate: 320,
          amount: 320,
          discount: 0,
          tax: 0,
          total: 320,
        },
      ],
    },
    {
      id: "accounting-Purchase-2-20",
      date: "2026-03-02",
      voucherNo: "PUR-002",
      voucherType: "Purchase",
      ledgerName: "Acme Corp",
      debit: 0,
      credit: 750,
      balance: 750,
      balanceType: "DR",
      narration: "Raw materials purchase",
      // alternative snake_case key to verify resilient normalization
      item_details: [
        {
          product_name: "Raw Silicon",
          product_code: "RAW-SI",
          qty: 5,
          unit: "Kg",
          rate: 150,
          amount: 750,
          tax_amt: 0,
          total: 750,
        },
      ],
    },
    {
      id: "accounting-Journal-3-30",
      date: "2026-03-03",
      voucherNo: "JV-003",
      voucherType: "Journal",
      ledgerName: "Acme Corp",
      debit: 100,
      credit: 0,
      balance: 850,
      balanceType: "DR",
      narration: "Adjustment entry",
      itemDetails: [], // No item details
    },
    {
      id: "closing-balance",
      date: "",
      voucherNo: "",
      voucherType: "",
      ledgerName: "Closing Balance",
      debit: 850,
      credit: 0,
      balance: 850,
      balanceType: "DR",
      isSummary: true,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    api.getAllLedgers.mockResolvedValue({
      data: [
        { id: 1, ledger_name: "Acme Corp", ledger_code: "ACM01", account_group: "Sundry Debtors" },
      ],
    });
    api.getBanks.mockResolvedValue({ data: [] });
    api.getLedgerReport.mockResolvedValue(sampleRows);
  });

  afterEach(() => {
    cleanup();
  });

  it("normalizes item detail fields and aliases correctly", () => {
    const raw = {
      product_name: "Test Item",
      product_code: "TI-01",
      quantity: 3,
      uom: "Nos",
      price: 100,
      subtotal: 300,
      discount_amt: 10,
      tax_amount: 18,
      net_total: 308,
    };
    const normalized = normalizeItemDetail(raw);
    expect(normalized).toEqual({
      productName: "Test Item",
      productCode: "TI-01",
      qty: 3,
      unit: "Nos",
      rate: 100,
      amount: 300,
      discount: 10,
      tax: 18,
      total: 308,
    });
  });

  it("resolves items from itemDetails, item_details, or items keys", () => {
    expect(resolveItemDetails({ itemDetails: [{ productName: "A" }] })[0].productName).toBe("A");
    expect(resolveItemDetails({ item_details: [{ product_name: "B" }] } as any)[0].productName).toBe("B");
    expect(resolveItemDetails({ items: [{ name: "C" }] } as any)[0].productName).toBe("C");
    expect(resolveItemDetails({ itemDetails: [] })).toEqual([]);
    expect(resolveItemDetails(null)).toEqual([]);
  });

  it("does not show expand buttons when Display Item Details is unchecked", async () => {
    render(
      <MemoryRouter initialEntries={["/report/ledger-report?ledger=Acme%20Corp"]}>
        <LedgerReportPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("INV-001")).not.toBeNull();
    });

    // Checkbox is unchecked by default
    const checkbox = screen.getByLabelText("Display Item Details") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);

    // No expand buttons should be rendered
    expect(screen.queryByLabelText("Show item details")).toBeNull();
    expect(screen.queryByLabelText("Hide item details")).toBeNull();
    expect(screen.queryByText("Item Details")).toBeNull();
  });

  it("shows expand arrows for rows with item details when Display Item Details is checked", async () => {
    render(
      <MemoryRouter initialEntries={["/report/ledger-report?ledger=Acme%20Corp"]}>
        <LedgerReportPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("INV-001")).not.toBeNull();
    });

    const checkbox = screen.getByLabelText("Display Item Details");
    fireEvent.click(checkbox);

    // Rows with item details (INV-001 and PUR-002) should have expand buttons
    // Row without items (JV-003) and summary rows should NOT have expand buttons
    const expandButtons = screen.getAllByLabelText("Show item details");
    expect(expandButtons).toHaveLength(2);
  });

  it("expands row details and displays correct item information in bordered table", async () => {
    render(
      <MemoryRouter initialEntries={["/report/ledger-report?ledger=Acme%20Corp"]}>
        <LedgerReportPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("INV-001")).not.toBeNull();
    });

    const checkbox = screen.getByLabelText("Display Item Details");
    fireEvent.click(checkbox);

    const expandButtons = screen.getAllByLabelText("Show item details");
    // Click to expand INV-001 (first button)
    fireEvent.click(expandButtons[0]);

    // Table header should be visible
    expect(screen.getByText("Item Details")).not.toBeNull();
    expect(screen.getByText("Sensor Module A")).not.toBeNull();
    expect(screen.getByText("SMA-01")).not.toBeNull();
    expect(screen.getByText("Sensor Module B")).not.toBeNull();
    expect(screen.getByText("SMB-02")).not.toBeNull();

    // The first button's label should now be "Hide item details"
    expect(screen.getByLabelText("Hide item details")).not.toBeNull();
  });

  it("supports multiple transaction rows being expanded independently", async () => {
    render(
      <MemoryRouter initialEntries={["/report/ledger-report?ledger=Acme%20Corp"]}>
        <LedgerReportPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("INV-001")).not.toBeNull();
    });

    const checkbox = screen.getByLabelText("Display Item Details");
    fireEvent.click(checkbox);

    let showButtons = screen.getAllByLabelText("Show item details");
    expect(showButtons).toHaveLength(2);

    // Expand Row 1 (INV-001)
    fireEvent.click(showButtons[0]);
    expect(screen.getByText("Sensor Module A")).not.toBeNull();
    expect(screen.queryByText("Raw Silicon")).toBeNull();

    // Expand Row 2 (PUR-002)
    showButtons = screen.getAllByLabelText("Show item details");
    expect(showButtons).toHaveLength(1);
    fireEvent.click(showButtons[0]);

    // Both details should now be visible simultaneously
    expect(screen.getByText("Sensor Module A")).not.toBeNull();
    expect(screen.getByText("Raw Silicon")).not.toBeNull();

    // Collapse Row 1
    const hideButtons = screen.getAllByLabelText("Hide item details");
    expect(hideButtons).toHaveLength(2);
    fireEvent.click(hideButtons[0]);

    // Row 1 collapsed, Row 2 still expanded
    expect(screen.queryByText("Sensor Module A")).toBeNull();
    expect(screen.getByText("Raw Silicon")).not.toBeNull();
  });

  it("collapses all rows and hides controls when Display Item Details is unchecked", async () => {
    render(
      <MemoryRouter initialEntries={["/report/ledger-report?ledger=Acme%20Corp"]}>
        <LedgerReportPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("INV-001")).not.toBeNull();
    });

    const checkbox = screen.getByLabelText("Display Item Details");
    fireEvent.click(checkbox);

    // Expand Row 1
    const expandButtons = screen.getAllByLabelText("Show item details");
    fireEvent.click(expandButtons[0]);
    expect(screen.getByText("Sensor Module A")).not.toBeNull();

    // Uncheck "Display Item Details"
    fireEvent.click(checkbox);

    // Both the expand button and the expanded table are hidden
    expect(screen.queryByLabelText("Show item details")).toBeNull();
    expect(screen.queryByLabelText("Hide item details")).toBeNull();
    expect(screen.queryByText("Sensor Module A")).toBeNull();

    // Re-check: controls reappear in collapsed state
    fireEvent.click(checkbox);
    expect(screen.getAllByLabelText("Show item details")).toHaveLength(2);
    expect(screen.queryByText("Sensor Module A")).toBeNull();
  });

  it("does not invent transaction details if API does not provide them", async () => {
    api.getLedgerReport.mockResolvedValue([
      {
        id: "opening-balance",
        date: "",
        voucherNo: "",
        voucherType: "",
        ledgerName: "Opening Balance",
        debit: 0,
        credit: 0,
        balance: 0,
        balanceType: "DR",
        isSummary: true,
      },
      {
        id: "accounting-JV-99-999",
        date: "2026-03-05",
        voucherNo: "JV-999",
        voucherType: "Journal",
        ledgerName: "Acme Corp",
        debit: 200,
        credit: 0,
        balance: 200,
        balanceType: "DR",
        narration: "Manual transfer",
        // No item details at all
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/report/ledger-report?ledger=Acme%20Corp"]}>
        <LedgerReportPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("JV-999")).not.toBeNull();
    });

    const checkbox = screen.getByLabelText("Display Item Details");
    fireEvent.click(checkbox);

    // No expand button should be rendered because there are no details
    expect(screen.queryByLabelText("Show item details")).toBeNull();
    expect(screen.queryByText("Item Details")).toBeNull();
  });
});

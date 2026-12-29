// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import TransactionHistoryPage from "./TransactionHistoryPage";
import * as txService from "../../services/billing/TransactionHistoryService";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/Billing/BillingHeaderCard", () => ({ default: () => null }));
vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));
vi.mock("../../components/print/PrinterTypeDialog", () => ({ default: () => null }));
vi.mock("../../utils/printBankDetails", () => ({ usePrintableBanks: () => [] }));
vi.mock("../../i18n", () => ({
  useLanguage: () => ({ t: (label: string) => label }),
}));

const sampleRows: txService.TransactionOut[] = [
  {
    id: 88,
    doc_type: "invoice",
    doc_no: "INV-0070",
    date: "2026-11-27T00:00:00Z",
    created_at: "2026-11-27T09:00:00Z",
    customer_name: "sajjad",
    phone: "",
    trn_no: "",
    branch_name: "Main",
    currency: "INR",
    tax_mode: "exclusive",
    payment_method: "CREDIT",
    sub_total: 40,
    tax_amount: 6.48,
    discount_amount: 4,
    adjustment_amount: 0.02,
    grand_total: 42.5,
    status: "POSTED",
    narration: "",
    items: [],
  },
  {
    id: 89,
    doc_type: "invoice",
    doc_no: "INV-0071",
    date: "2026-11-27T00:00:00Z",
    created_at: "2026-11-27T10:15:00Z",
    customer_name: "sajjad",
    phone: "",
    trn_no: "",
    branch_name: "Main",
    currency: "INR",
    tax_mode: "exclusive",
    payment_method: "BANK",
    sub_total: 40,
    tax_amount: 6.48,
    discount_amount: 4,
    adjustment_amount: 0.02,
    grand_total: 42.5,
    status: "POSTED",
    narration: "",
    items: [],
  },
];

// The table's first body row is the TOTAL row; the document rows follow it.
const documentRows = () =>
  Array.from(document.querySelectorAll("table tbody tr")).filter((row) => !/^\s*TOTAL/.test(row.textContent || ""));

describe("TransactionHistoryPage filter & ordering", () => {
  beforeEach(() => {
    vi.spyOn(txService, "getTransactionHistory").mockResolvedValue({
      data: { success: true, data: sampleRows },
    } as any);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("filters by Search By column without losing filter on default date range and sorts newest first", async () => {
    render(
      <MemoryRouter>
        <TransactionHistoryPage />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getAllByText("INV-0071").length).toBeGreaterThan(0));

    // Newest ID first when date ties on the same day
    const rows = documentRows();
    expect(rows[0].textContent).toContain("INV-0071");
    expect(rows[1].textContent).toContain("INV-0070");

    // Pick Search By -> METHOD, enter BANK, click Filter
    const searchByBtn = screen.getByRole("button", { name: "Select" });
    fireEvent.click(searchByBtn);
    const methodOption = screen.getAllByText("METHOD").find((el) => el.tagName === "LI")!;
    fireEvent.click(methodOption);
    const input = screen.getByPlaceholderText("Search METHOD...");
    fireEvent.change(input, { target: { value: "BANK" } });
    fireEvent.click(screen.getByRole("button", { name: /Filter/i }));

    await waitFor(() => {
      expect(screen.getAllByText("INV-0071").length).toBeGreaterThan(0);
      expect(screen.queryByText("INV-0070")).toBeNull();
    });
  });
});

describe("TransactionHistoryPage backdated documents", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const cells = async (overrides: Partial<txService.TransactionOut>) => {
    vi.spyOn(txService, "getTransactionHistory").mockResolvedValue({
      data: { success: true, data: [{ ...sampleRows[0], ...overrides }] },
    } as any);
    render(
      <MemoryRouter>
        <TransactionHistoryPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getAllByText("INV-0070").length).toBeGreaterThan(0));
    return documentRows()[0].textContent!;
  };

  it("shows the document date, not the day it was entered, with no borrowed time", async () => {
    const row = await cells({ date: "2026-11-20T00:00:00Z", created_at: "2026-11-27T09:00:00Z" });
    expect(row).toContain("20 Nov 2026");
    expect(row).not.toContain("27 Nov 2026");
    expect(row).not.toMatch(/\d{2}:\d{2}/);
  });

  it("shows the entry time when the document was entered on its own date", async () => {
    const row = await cells({ date: "2026-11-27T00:00:00Z", created_at: "2026-11-27T09:00:00Z" });
    expect(row).toContain("27 Nov 2026");
    expect(row).toMatch(/\d{2}:\d{2}/);
  });
});

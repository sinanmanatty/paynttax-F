// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import BankReconciliationPage from "./BankReconciliationPage";
import * as voucherService from "../../services/accounting/voucherService";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));

const sampleRecon: voucherService.BankReconciliationData = {
  ledger_id: 1,
  ledger_name: "HDFC Bank",
  opening_balance: { amount: 1000, side: "Dr" },
  bank_balance_in_books: { amount: 1500, side: "Dr" },
  rows: [
    {
      id: 10,
      date: "2026-11-10",
      voucher_no: "PMT-10",
      voucher_type: "Payment",
      cheque_number: "9001",
      cheque_date: "2026-11-10",
      ledger_name: "Vendor Alpha",
      narration: "Office supplies",
      debit: 0,
      credit: 500,
      cleared_date: null,
      is_reconciled: false,
    },
    {
      id: 11,
      date: "2026-11-05",
      voucher_no: "RCT-2",
      voucher_type: "Receipt",
      cheque_number: "4402",
      cheque_date: "2026-11-05",
      ledger_name: "Customer Beta",
      narration: "Invoice settlement",
      debit: 1200,
      credit: 0,
      cleared_date: null,
      is_reconciled: false,
    },
  ],
};

describe("BankReconciliationPage compact filter bar & header sort", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(voucherService, "getBankLedgers").mockResolvedValue({
      status: 200,
      data: { success: true, data: [{ id: 1, ledger_name: "HDFC Bank" }] },
    } as any);
    vi.spyOn(voucherService, "getBankReconciliation").mockResolvedValue({
      status: 200,
      data: { success: true, data: sampleRecon },
    } as any);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("removes Search Type, Sort By, and Sort Order selects while keeping core filters in one row", async () => {
    render(
      <MemoryRouter>
        <BankReconciliationPage />
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText(/Ledger/)).toBeTruthy();
    expect(screen.getByLabelText("From")).toBeTruthy();
    expect(screen.getByLabelText("To")).toBeTruthy();
    expect(screen.getByLabelText("Search")).toBeTruthy();
    expect(screen.getByLabelText("Display Narration")).toBeTruthy();
    expect(screen.getByLabelText("Include Reconciled")).toBeTruthy();
    expect(screen.queryByText("Search Type")).toBeNull();
    expect(screen.queryByText("Sort By")).toBeNull();
    expect(screen.queryByText("Sort Order")).toBeNull();
  });

  it("filters via single Search input and sorts via clickable Date, Voucher No, Debit, Credit headers", async () => {
    render(
      <MemoryRouter>
        <BankReconciliationPage />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByLabelText(/Ledger/));
    fireEvent.mouseDown(await screen.findByRole("option", { name: "HDFC Bank" }));
    fireEvent.click(screen.getByRole("button", { name: /Show/i }));

    await waitFor(() => expect(screen.getByText("Vendor Alpha")).toBeTruthy());

    // Sort by Voucher No ascending -> PMT-10 then RCT-2
    const voucherBtn = screen.getByRole("button", { name: "Voucher No" });
    fireEvent.click(voucherBtn);
    expect(voucherBtn.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
    let bodyRows = Array.from(document.querySelectorAll("tbody tr")).slice(1);
    expect(bodyRows[0].textContent).toContain("PMT-10");

    // Toggle descending -> RCT-2 first
    fireEvent.click(voucherBtn);
    expect(voucherBtn.closest("th")?.getAttribute("aria-sort")).toBe("descending");
    bodyRows = Array.from(document.querySelectorAll("tbody tr")).slice(1);
    expect(bodyRows[0].textContent).toContain("RCT-2");

    // Sort by Date ascending -> 2026-11-05 (RCT-2) first, Voucher No loses aria-sort
    const dateBtn = screen.getByRole("button", { name: "Date" });
    fireEvent.click(dateBtn);
    expect(dateBtn.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
    expect(voucherBtn.closest("th")?.getAttribute("aria-sort")).toBeNull();
    bodyRows = Array.from(document.querySelectorAll("tbody tr")).slice(1);
    expect(bodyRows[0].textContent).toContain("2026-11-05");

    // Search by cheque/ledger across all fields
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "9001" } });
    expect(screen.getByText("Vendor Alpha")).toBeTruthy();
    expect(screen.queryByText("Customer Beta")).toBeNull();
  });
});

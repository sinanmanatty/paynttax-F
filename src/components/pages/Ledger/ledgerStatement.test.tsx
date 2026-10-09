// @vitest-environment jsdom
// LF-04 Phase 2: GL-backed Customer / Supplier Ledger Statements.
// The backend (GET /ledger-fund/{customer,supplier}/statement) owns every number: opening,
// running balance, totals, closing and DR/CR side. The UI renders them as given and never sums
// or recomputes. Only the API client is mocked; formatting and rendering run for real.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";

const api = vi.hoisted(() => ({
  getCustomerLedgerStatement: vi.fn(),
  getSupplierLedgerStatement: vi.fn(),
  getCustomerLedgerFund: vi.fn(),
  getSupplierLedgerFund: vi.fn(),
  getCustomerLedgerReport: vi.fn(),
  getSupplierLedgerReport: vi.fn(),
}));

vi.mock("../../../services/billing/ledgerService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../services/billing/ledgerService")>()),
  ...api,
}));
// page chrome (sidebar, tabs, header cards) is irrelevant to what is being proven
vi.mock("../../layout/Layout", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("../../common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../Billing/BillingHeaderCard", () => ({ default: () => null }));
vi.mock("../../Billing/SearchAndNavigateRow", () => ({ default: () => null }));

import LedgerStatementView from "./LedgerStatementView";
import LedgerFundReportPage from "./LedgerFundReportPage";
import type { GlStatement, GlStatementRow } from "../../../services/billing/ledgerService";

const WARNING =
  "Opening balance requires verification. This statement may contain overlapping historical opening entries.";

const row = (n: number, extra: Partial<GlStatementRow> = {}): GlStatementRow => ({
  sl: n, date: "2026-01-05", dateTime: "2026-01-05T10:00:00", voucherId: 100 + n, voucherNo: `V-${n}`,
  voucherType: "Sales Invoice", sourceType: "SalesInvoice", sourceId: n, documentRef: `INV-000${n}`,
  isReversal: false, voucherStatus: "posted", ledgerId: 7, particulars: "Sales Invoice",
  debit: 100, credit: 0, runningBalance: 100, balanceSide: "DR", ...extra,
});

const statement = (extra: Partial<GlStatement> = {}): GlStatement => ({
  partyId: 1, partyType: "customer", balanceConvention: "customer: debit-positive receivable",
  fromDate: null, toDate: null, openingBalance: 0, openingSide: null, totalDebit: 100, totalCredit: 0,
  closingBalance: 100, closingSide: "DR", legacyOpeningOverlap: false, rows: [row(1)], ...extra,
});

const ok = (data: GlStatement) => Promise.resolve({ data: { success: true, data } });
const fail = (status: number, detail?: string) =>
  Promise.reject({ response: { status, data: detail ? { detail } : {} } });

function mount(type: "customer" | "supplier" = "customer", partyId: number | null = 1) {
  return render(
    <MemoryRouter>
      <LedgerStatementView type={type} initialPartyId={partyId ?? undefined} initialPartyName="Party One" />
    </MemoryRouter>,
  );
}
const has = (el: HTMLElement, text: string) => expect(el.textContent ?? "").toContain(text);
const card = (name: string) => screen.getByTestId(name).textContent ?? "";

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  api.getCustomerLedgerFund.mockResolvedValue({ data: { data: [{ id: 1, name: "Party One" }, { id: 2, name: "Party Two" }] } });
  api.getSupplierLedgerFund.mockResolvedValue({ data: { data: [{ id: 1, name: "Party One" }] } });
  api.getCustomerLedgerReport.mockResolvedValue({ data: { data: [] } });
  api.getSupplierLedgerReport.mockResolvedValue({ data: { data: [] } });
});
afterEach(cleanup);

// ─── 1-4 balance conventions ────────────────────────────────────────────────

describe("balance presentation", () => {
  it("1. customer positive balance is DR", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    mount("customer");
    has(await screen.findByTestId("closing-balance"), "₹ 100.00 DR");
    has(screen.getByTestId("row-balance-0"), "100.00 DR");
  });

  it("2. supplier positive balance is CR", async () => {
    api.getSupplierLedgerStatement.mockReturnValue(ok(statement({
      partyType: "supplier", closingBalance: 100, closingSide: "CR",
      rows: [row(1, { debit: 0, credit: 100, runningBalance: 100, balanceSide: "CR", sourceType: "Purchase" })],
    })));
    mount("supplier");
    has(await screen.findByTestId("closing-balance"), "₹ 100.00 CR");
    has(screen.getByTestId("row-balance-0"), "100.00 CR");
  });

  it("3. negative balances show their actual side and the side can change row to row", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      totalDebit: 100, totalCredit: 150, closingBalance: -50, closingSide: "CR",
      rows: [row(1), row(2, { debit: 0, credit: 150, runningBalance: -50, balanceSide: "CR", sourceType: "Receipt", documentRef: null })],
    })));
    mount();
    await screen.findByTestId("closing-balance");
    has(screen.getByTestId("row-balance-0"), "100.00 DR");
    has(screen.getByTestId("row-balance-1"), "50.00 CR");
    has(screen.getByTestId("closing-balance"), "₹ 50.00 CR");
    expect(screen.getByTestId("closing-balance").textContent).not.toContain("-");
  });

  it("4. zero balance is a neutral ₹ 0.00 with no DR/CR", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      totalDebit: 100, totalCredit: 100, closingBalance: 0, closingSide: null,
      rows: [row(1), row(2, { debit: 0, credit: 100, runningBalance: 0, balanceSide: null })],
    })));
    mount();
    await screen.findByTestId("closing-balance");
    expect(card("closing-balance")).toContain("₹ 0.00");
    expect(card("closing-balance")).not.toMatch(/DR|CR/);
    expect(screen.getByTestId("row-balance-1").textContent).not.toMatch(/DR|CR/);
  });
});

// ─── 5-7 backend numbers are shown as given ─────────────────────────────────

describe("backend-owned figures", () => {
  it("5. opening balance is shown separately from the closing balance", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      fromDate: "2026-01-10", openingBalance: 40, openingSide: "DR", closingBalance: 140, closingSide: "DR",
    })));
    mount();
    await screen.findByTestId("opening-balance");
    expect(card("opening-balance")).toContain("₹ 40.00 DR");
    expect(card("closing-balance")).toContain("₹ 140.00 DR");
  });

  it("6/7. running balances and totals come from the API, never from summing the rows", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      totalDebit: 1234.5, totalCredit: 77.25, closingBalance: 1157.25, closingSide: "DR",
      rows: [row(1, { debit: 100, runningBalance: 999.99, balanceSide: "DR" })],
    })));
    mount();
    await screen.findByTestId("total-debit");
    expect(card("total-debit")).toContain("₹ 1,234.50");
    expect(card("total-credit")).toContain("₹ 77.25");
    has(screen.getByTestId("row-balance-0"), "999.99 DR");   // not 100
  });
});

// ─── 8 date parameters ──────────────────────────────────────────────────────

describe("date filters", () => {
  it("8. no dates on first load; choosing dates re-requests the server-filtered statement", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    mount();
    await screen.findByTestId("closing-balance");
    expect(api.getCustomerLedgerStatement).toHaveBeenLastCalledWith(1, undefined, undefined);

    fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-01-10" } });
    fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-01-31" } });
    await waitFor(() =>
      expect(api.getCustomerLedgerStatement).toHaveBeenLastCalledWith(1, "2026-01-10", "2026-01-31"),
    );
  });

  it("8b. a reversed range is rejected locally and never sent", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    mount();
    await screen.findByTestId("closing-balance");
    fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-02-01" } });   // valid so far
    await waitFor(() => expect(api.getCustomerLedgerStatement).toHaveBeenLastCalledWith(1, "2026-02-01", undefined));
    api.getCustomerLedgerStatement.mockClear();
    fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-01-01" } });     // now reversed
    has(await screen.findByRole("alert"), "Invalid date range");
    expect(api.getCustomerLedgerStatement).not.toHaveBeenCalled();
    expect(screen.queryByTestId("closing-balance")).toBeNull();
  });

  it("8c. the period is displayed", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({ fromDate: "2026-01-10", toDate: "2026-01-31" })));
    mount();
    has(await screen.findByTestId("statement-period"), "10 Jan 2026 – 31 Jan 2026");
  });
});

// ─── 9-11 references, manual vouchers, reversals ────────────────────────────

describe("references and entry kinds", () => {
  it("9. a document reference is shown with its voucher number", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    mount();
    const ref = await screen.findByTestId("row-ref-0");
    has(ref, "INV-0001");
    has(ref, "V-1");
    has(screen.getByTestId("row-date-0"), "05 Jan 2026");
  });

  it("10. a manual voucher shows its real voucher number when there is no document reference", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      rows: [row(1, { documentRef: null, sourceType: null, sourceId: null, voucherNo: "JV-77", voucherType: "Journal", particulars: "Journal" })],
    })));
    mount();
    const ref = await screen.findByTestId("row-ref-0");
    has(ref, "JV-77");
    expect(ref.textContent).not.toContain("null");
    expect(ref.textContent).not.toContain("INV");
  });

  it("11. a reversal and the reversed original are both identified", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      totalDebit: 100, totalCredit: 100, closingBalance: 0, closingSide: null,
      rows: [
        row(1, { voucherStatus: "reversed" }),
        row(2, { isReversal: true, debit: 0, credit: 100, runningBalance: 0, balanceSide: null, voucherStatus: "posted" }),
      ],
    })));
    mount();
    await screen.findByTestId("closing-balance");
    expect(within(screen.getByTestId("row-0")).getByText("Reversed")).toBeTruthy();
    expect(within(screen.getByTestId("row-1")).getByText("Reversal")).toBeTruthy();
    expect(within(screen.getByTestId("row-1")).queryByText("Reversed")).toBeNull();
  });
});

// ─── 12 legacy opening warning ──────────────────────────────────────────────

describe("legacy opening warning", () => {
  it("12. is prominent when legacyOpeningOverlap is true and absent otherwise", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({ legacyOpeningOverlap: true })));
    mount();
    const warning = await screen.findByTestId("legacy-opening-warning");
    expect(warning.textContent?.replace(/\s+/g, " ").trim()).toBe(WARNING);
    expect(warning.getAttribute("role")).toBe("alert");
    cleanup();

    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({ legacyOpeningOverlap: false })));
    mount();
    await screen.findByTestId("closing-balance");
    expect(screen.queryByTestId("legacy-opening-warning")).toBeNull();
  });
});

// ─── 13 empty ───────────────────────────────────────────────────────────────

describe("empty statement", () => {
  it("13. shows a message but still the opening and closing balances", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({
      rows: [], totalDebit: 0, totalCredit: 0, openingBalance: 25, openingSide: "DR", closingBalance: 25, closingSide: "DR",
    })));
    mount();
    expect(await screen.findByText("No transactions in this period.")).toBeTruthy();
    expect(card("opening-balance")).toContain("₹ 25.00 DR");
    expect(card("closing-balance")).toContain("₹ 25.00 DR");
  });
});

// ─── 14 errors: no fabricated ₹0.00 ─────────────────────────────────────────

describe("errors", () => {
  it.each([
    [400, "Invalid date range"],
    [403, "Access denied"],
    [404, "Party not found"],
    [500, "Failed to load the statement"],
  ])("14. HTTP %i is reported as '%s' with no balances or print button", async (status, message) => {
    api.getCustomerLedgerStatement.mockReturnValue(fail(status));
    mount();
    has(await screen.findByRole("alert"), message);
    expect(screen.queryByTestId("closing-balance")).toBeNull();
    expect(screen.queryByTestId("opening-balance")).toBeNull();
    expect(screen.queryByText(/₹\s*0\.00/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Print" })).toBeNull();
  });

  it("14b. a branch-restricted supplier gets the 403 message and no fallback API is called", async () => {
    api.getSupplierLedgerStatement.mockReturnValue(fail(403, "Branch Access Denied"));
    mount("supplier");
    has(await screen.findByRole("alert"), "Access denied");
    expect(api.getSupplierLedgerReport).not.toHaveBeenCalled();
    expect(api.getSupplierLedgerFund).toHaveBeenCalled();     // only the party list, never a balance source
  });

  it("14c. a failed reload does not keep showing the previous party's balances", async () => {
    api.getCustomerLedgerStatement.mockReturnValueOnce(ok(statement()));
    mount();
    await screen.findByTestId("closing-balance");
    api.getCustomerLedgerStatement.mockReturnValueOnce(fail(404));
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "2" } });
    has(await screen.findByRole("alert"), "Party not found");
    expect(screen.queryByTestId("closing-balance")).toBeNull();
  });
});

// ─── party selection ────────────────────────────────────────────────────────

describe("party selection", () => {
  it("A. no party selected: asks for one and does not call the statement API", async () => {
    mount("customer", null);
    expect(await screen.findByText("Select a customer to view the statement.")).toBeTruthy();
    expect(api.getCustomerLedgerStatement).not.toHaveBeenCalled();
  });

  it("A2. choosing a party loads its statement", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    mount("customer", null);
    await screen.findByLabelText("Customer");
    await waitFor(() => expect((screen.getByLabelText("Customer") as HTMLSelectElement).options.length).toBeGreaterThan(2));
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "2" } });
    await waitFor(() => expect(api.getCustomerLedgerStatement).toHaveBeenCalledWith(2, undefined, undefined));
  });

  it("A3. the supplier view uses the supplier endpoint and label", async () => {
    api.getSupplierLedgerStatement.mockReturnValue(ok(statement({ partyType: "supplier" })));
    mount("supplier");
    await screen.findByTestId("closing-balance");
    expect(screen.getByLabelText("Supplier")).toBeTruthy();
    expect(api.getSupplierLedgerStatement).toHaveBeenCalledWith(1, undefined, undefined);
    expect(api.getCustomerLedgerStatement).not.toHaveBeenCalled();
  });
});

// ─── 15 document activity preserved ─────────────────────────────────────────

describe("Document Activity is preserved and distinguished", () => {
  const renderPage = () =>
    render(
      <MemoryRouter initialEntries={[{ pathname: "/billing/ledger/report/customer", state: { ledgerId: 1, ledgerName: "Party One" } }]}>
        <Routes>
          <Route path="/billing/ledger/report/:type" element={<LedgerFundReportPage />} />
        </Routes>
      </MemoryRouter>,
    );

  const documents = () =>
    api.getCustomerLedgerReport.mockResolvedValue({ data: { data: [
      { id: 9, sl: 1, date: "Jan 05, 2026", transactionType: "Invoice", customerId: 1, details: "INV-0001", payments: 100, userId: "u" },
      { id: 10, sl: 2, date: "Jan 06, 2026", transactionType: "Receipt", customerId: 1, details: "RCP-0001", payments: 40, userId: "u" },
    ] } });

  it("15. GL Ledger Statement is the default; Document Activity is one click away and not labelled a GL balance", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    documents();
    renderPage();
    expect(await screen.findByTestId("closing-balance")).toBeTruthy();
    expect(api.getCustomerLedgerReport).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("tab", { name: "Document Activity" }));
    expect(await screen.findByText(/not an accounting balance/i)).toBeTruthy();
    await waitFor(() => expect(api.getCustomerLedgerReport).toHaveBeenCalledWith(1));
    expect((await screen.findAllByText("INV-0001")).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("closing-balance")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "GL Ledger Statement" }));
    expect(await screen.findByTestId("closing-balance")).toBeTruthy();
  });

  it("18. Document Activity keeps every document row but shows no aggregate footer", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    documents();
    const { container } = renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: "Document Activity" }));
    expect((await screen.findAllByText("INV-0001")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText("RCP-0001")).length).toBeGreaterThan(0);
    expect(container.querySelector("tr.bg-gray-300")).toBeNull();                 // the NormalTable total row
    expect(container.querySelector("tfoot")).toBeNull();
    // 140 would be the meaningless sum of an invoice and a receipt
    expect(container.textContent).not.toMatch(/140\.00/);
  });

  it("LF-04 regression: changing the GL party scopes Document Activity and survives tab switching", async () => {
    api.getCustomerLedgerStatement.mockImplementation((id: number) => ok(statement({ partyId: id })));
    api.getCustomerLedgerReport.mockResolvedValue({ data: { data: [
      { id: 9, sl: 1, date: "Jan 05, 2026", transactionType: "Invoice", customerId: 1, details: "INV-A", payments: 100 },
      { id: 10, sl: 2, date: "Jan 06, 2026", transactionType: "Invoice", customerId: 2, details: "INV-B", payments: 200 },
    ] } });
    renderPage();
    await screen.findByTestId("closing-balance");
    await waitFor(() => expect((screen.getByRole("combobox", { name: "Customer" }) as HTMLSelectElement).options.length).toBeGreaterThan(2));
    fireEvent.change(screen.getByRole("combobox", { name: "Customer" }), { target: { value: "2" } });
    await waitFor(() => expect(api.getCustomerLedgerStatement).toHaveBeenCalledWith(2, undefined, undefined));
    fireEvent.click(screen.getByRole("tab", { name: "Document Activity" }));
    await waitFor(() => expect(api.getCustomerLedgerReport).toHaveBeenCalledWith(2));
    expect((await screen.findAllByText("INV-B")).length).toBeGreaterThan(0);
    expect(screen.queryByText("INV-A")).toBeNull();
    expect(screen.getByText(/Showing activity for Party Two/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "GL Ledger Statement" }));
    await waitFor(() => expect((screen.getByRole("combobox", { name: "Customer" }) as HTMLSelectElement).value).toBe("2"));
    expect(api.getCustomerLedgerStatement).toHaveBeenLastCalledWith(2, undefined, undefined);
  });

  it("LF-04 regression: selecting a party without route state also scopes Document Activity", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({ partyId: 2 })));
    render(
      <MemoryRouter initialEntries={["/billing/ledger/report/customer"]}>
        <Routes>
          <Route path="/billing/ledger/report/:type" element={<LedgerFundReportPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole("combobox", { name: "Customer" });
    fireEvent.change(screen.getByRole("combobox", { name: "Customer" }), { target: { value: "2" } });
    await waitFor(() => expect(api.getCustomerLedgerStatement).toHaveBeenCalledWith(2, undefined, undefined));
    fireEvent.click(screen.getByRole("tab", { name: "Document Activity" }));
    await waitFor(() => expect(api.getCustomerLedgerReport).toHaveBeenCalledWith(2));
  });

  it("LF-04 regression: customer and supplier route transitions reset to the new route party", async () => {
    api.getCustomerLedgerStatement.mockImplementation((id: number) => ok(statement({ partyId: id })));
    api.getSupplierLedgerStatement.mockImplementation((id: number) => ok(statement({ partyId: id, partyType: "supplier" })));
    render(
      <MemoryRouter initialEntries={[{ pathname: "/billing/ledger/report/customer", state: { ledgerId: 1, ledgerName: "Party One" } }]}>
        <Link to="/billing/ledger/report/customer" state={{ ledgerId: 2, ledgerName: "Party Two" }}>Go customer two</Link>
        <Link to="/billing/ledger/report/supplier" state={{ ledgerId: 3, ledgerName: "Supplier Three" }}>Go supplier three</Link>
        <Link to="/billing/ledger/report/customer" state={{ ledgerId: 1, ledgerName: "Party One" }}>Go customer one</Link>
        <Routes>
          <Route path="/billing/ledger/report/:type" element={<LedgerFundReportPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByTestId("closing-balance");
    fireEvent.click(screen.getByRole("link", { name: "Go customer two" }));
    await waitFor(() => expect(api.getCustomerLedgerStatement).toHaveBeenCalledWith(2, undefined, undefined));
    expect((screen.getByRole("combobox", { name: "Customer" }) as HTMLSelectElement).value).toBe("2");

    fireEvent.click(screen.getByRole("link", { name: "Go supplier three" }));
    await waitFor(() => expect(api.getSupplierLedgerStatement).toHaveBeenCalledWith(3, undefined, undefined));
    expect((screen.getByRole("combobox", { name: "Supplier" }) as HTMLSelectElement).value).toBe("3");
    expect(api.getSupplierLedgerStatement).not.toHaveBeenCalledWith(2, undefined, undefined);

    fireEvent.click(screen.getByRole("link", { name: "Go customer one" }));
    await waitFor(() => expect(api.getCustomerLedgerStatement).toHaveBeenLastCalledWith(1, undefined, undefined));
    expect((screen.getByRole("combobox", { name: "Customer" }) as HTMLSelectElement).value).toBe("1");
  });

  it("19. Document Activity has no non-functional row Print action", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    documents();
    const { container } = renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: "Document Activity" }));
    await screen.findAllByText("INV-0001");
    expect(screen.queryByRole("button", { name: /print/i })).toBeNull();
    expect(container.querySelector('[aria-label="Print"], [title="Print"]')).toBeNull();
  });
});

// ─── 16 print: not offered (no verified company identity; shared form prints placeholders) ───

describe("print", () => {
  it("16. the GL statement offers no Print button and never renders placeholder company details", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({ legacyOpeningOverlap: true })));
    const { container } = mount();
    await screen.findByTestId("closing-balance");
    expect(screen.queryByRole("button", { name: /print/i })).toBeNull();
    expect(container.textContent).not.toMatch(/Company Name|Company Address|\+971|Phone:/);
  });

  it("16b. the statement figures and the legacy warning are unchanged by the missing print option", async () => {
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement({ legacyOpeningOverlap: true, closingBalance: 100, closingSide: "DR" })));
    mount();
    expect((await screen.findByTestId("legacy-opening-warning")).textContent).toBe(WARNING);
    has(screen.getByTestId("closing-balance"), "₹ 100.00 DR");
  });
});

// ─── party list refused (403) ───────────────────────────────────────────────

describe("party list access", () => {
  it.each(["customer", "supplier"] as const)("17. a 403 on the %s list shows Access Denied, not an empty selector", async (type) => {
    api.getCustomerLedgerFund.mockImplementation(() => fail(403));      // lazy: only the list actually requested rejects
    api.getSupplierLedgerFund.mockImplementation(() => fail(403));
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    api.getSupplierLedgerStatement.mockReturnValue(ok(statement()));
    mount(type);
    expect(await screen.findByTestId("access-denied")).toBeTruthy();
    has(screen.getByTestId("access-denied"), "Access Denied");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByTestId("closing-balance")).toBeNull();
    // no alternate / unguarded balance source is consulted
    expect(api.getCustomerLedgerReport).not.toHaveBeenCalled();
    expect(api.getSupplierLedgerReport).not.toHaveBeenCalled();
  });

  it("17b. any other list failure keeps the selector (with the preselected party) and the statement", async () => {
    api.getCustomerLedgerFund.mockReturnValue(fail(500));
    api.getCustomerLedgerStatement.mockReturnValue(ok(statement()));
    mount("customer");
    expect(await screen.findByTestId("closing-balance")).toBeTruthy();
    expect(screen.queryByTestId("access-denied")).toBeNull();
    expect((screen.getByLabelText("Customer") as HTMLSelectElement).value).toBe("1");
  });
});

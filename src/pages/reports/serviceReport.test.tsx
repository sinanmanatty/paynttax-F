// Service Report reads ONLY the server (tenant + branch scoped) and shows the
// persisted numbers; the legacy browser-stored invoices are never read.
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { error: (...a: unknown[]) => toastError(...a) }) }));
vi.mock("../../utils/printBankDetails", () => ({ usePrintableBanks: () => [{ id: 1, name: "B" }] }));
const getAllServiceInvoices = vi.fn();
const getServiceInvoiceById = vi.fn();
vi.mock("../../services/billing/serviceInvoiceService", () => ({
  getAllServiceInvoices: (...a: unknown[]) => getAllServiceInvoices(...a),
  getServiceInvoiceById: (...a: unknown[]) => getServiceInvoiceById(...a),
}));
const buildSnapshot = vi.fn();
vi.mock("../../utils/savedServiceInvoicePrint", () => ({
  buildSavedServiceInvoicePrintSnapshot: (...a: unknown[]) => buildSnapshot(...a),
}));
let config: any;
vi.mock("../../components/reports/ReportListPage", () => ({
  default: (p: { config: unknown }) => { config = p.config; return null; },
}));

import ServiceReportPage from "./ServiceReportPage";
import { buildServiceReportRows, taxableValueOf } from "./serviceReportRows";

const inv = (extra: Record<string, unknown> = {}) => ({
  id: 41, invoice_no: "SRV-0001", invoice_date: "2026-10-28T06:30:00Z", customer_name: "Acme", customer_id: 5,
  payment_method: "CREDIT", payment_status: "unpaid", currency: "INR", sub_total: 327.49, tax_amount: 24.94,
  discount_amount: 25, adjustment_amount: 0, grand_total: 327.43, trn_no: "29ABC", phone: "99", email: "a@x.test",
  items: [
    { product_name: "AMC", product_code: "S1", scope_of_service: "Annual visit", qty: 2, rate: 100, tax_pct: 5, tax_amt: 8.31, total: 174.57 },
    { product_name: "Labour", product_code: "S2", scope_of_service: null, qty: 1, rate: 50, tax_pct: 0, tax_amt: 0, total: 43.87 },
    { product_name: "Third", qty: 1, rate: 1, tax_pct: 0, tax_amt: 0, total: 1 },
  ],
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("paynttax.serviceInvoices", JSON.stringify([{ id: 9, invoice_no: "LEGACY", customer_name: "Other Tenant" }]));
  [toastError, getAllServiceInvoices, getServiceInvoiceById, buildSnapshot].forEach((m) => m.mockReset());
  config = undefined;
});
afterEach(cleanup);

describe("Service Report rows", () => {
  it("shows server number, date, customer, services, payment status, taxable value, tax and total", () => {
    const [row] = buildServiceReportRows([inv() as never]);
    expect(row).toMatchObject({
      id: 41, invoiceNo: "SRV-0001", customerName: "Acme", services: "AMC, Labour +1 more", payMode: "CREDIT",
      paymentStatus: "Unpaid", taxableValue: 302.49, taxAmount: 24.94, netAmount: 327.43,
    });
    expect(row.invoiceDate).toMatch(/^\d{2}-\d{2}-2026$/);
    expect((row as any).details[0]).toMatchObject({ itemName: "AMC", scope: "Annual visit", qty: 2 });
    expect((row as any).details[1].scope).toBe("-");
    expect((row as any).info.map((i: any) => i.label)).toEqual(expect.arrayContaining(["Payment Status", "Discount", "Taxable Value"]));
  });

  it("taxable value = grand total - tax - adjustment (after the invoice discount)", () => {
    expect(taxableValueOf({ grand_total: 302.49, tax_amount: 22.0054, adjustment_amount: 0 })).toBe(280.48);
    expect(taxableValueOf({ grand_total: 110, tax_amount: 10, adjustment_amount: 5 })).toBe(95);
  });

  it("maps every payment status", () => {
    const statuses = ["paid", "partial", "unpaid", "unknown", "weird"].map(
      (s) => buildServiceReportRows([inv({ payment_status: s }) as never])[0].paymentStatus,
    );
    expect(statuses).toEqual(["Paid", "Partially Paid", "Unpaid", "Unknown", "Unknown"]);
  });
});

describe("Service Report page", () => {
  it("loads from the server for the chosen dates and never reads the legacy browser store", async () => {
    getAllServiceInvoices.mockResolvedValue([inv()]);
    render(<MemoryRouter><ServiceReportPage /></MemoryRouter>);
    await act(async () => {});
    expect(getAllServiceInvoices).toHaveBeenCalledTimes(1);
    expect(config.data.map((r: any) => r.invoiceNo)).toEqual(["SRV-0001"]);          // not "LEGACY"
    expect(config.loading).toBe(false);

    getAllServiceInvoices.mockResolvedValue([]);
    await act(async () => { config.onFilterChange({ fromDate: "2026-10-01", toDate: "2026-10-31" }); });
    expect(getAllServiceInvoices).toHaveBeenLastCalledWith({ from_date: "2026-10-01", to_date: "2026-10-31" });
    expect(config.data).toEqual([]);
    expect(localStorage.getItem("paynttax.serviceInvoices")).toContain("LEGACY");    // kept, untouched
  });

  it("shows a load error instead of stale or invented rows", async () => {
    getAllServiceInvoices.mockRejectedValue({ response: { data: { detail: "Permission denied" } } });
    render(<MemoryRouter><ServiceReportPage /></MemoryRouter>);
    await act(async () => {});
    expect(config.data).toEqual([]);
    expect(config.errorMessage).toBe("Permission denied");
  });

  it("a slow older request cannot overwrite a newer one", async () => {
    let releaseOld!: (v: unknown) => void;
    getAllServiceInvoices.mockReturnValueOnce(new Promise((r) => { releaseOld = r; }));
    render(<MemoryRouter><ServiceReportPage /></MemoryRouter>);
    getAllServiceInvoices.mockResolvedValueOnce([inv({ invoice_no: "SRV-0002" })]);
    await act(async () => { config.onFilterChange({ fromDate: "2026-10-28", toDate: "2026-10-28" }); });
    await act(async () => { releaseOld([inv({ invoice_no: "SRV-OLD" })]); });
    expect(config.data.map((r: any) => r.invoiceNo)).toEqual(["SRV-0002"]);
  });

  it("print re-reads the saved invoice from the server", async () => {
    getAllServiceInvoices.mockResolvedValue([inv()]);
    getServiceInvoiceById.mockResolvedValue({ data: { data: inv() } });
    buildSnapshot.mockResolvedValue({ invoiceNo: "SRV-0001" });
    render(<MemoryRouter><ServiceReportPage /></MemoryRouter>);
    await act(async () => {});
    const snapshot = await config.buildPrintData(config.data[0]);
    expect(getServiceInvoiceById).toHaveBeenCalledWith(41);
    expect(buildSnapshot).toHaveBeenCalledWith(expect.objectContaining({ id: 41 }), [{ id: 1, name: "B" }]);
    expect(snapshot).toEqual({ invoiceNo: "SRV-0001" });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const getAllInvoices = vi.fn();
const getNextInvoiceNo = vi.fn();
vi.mock("../../../services/billing/invoiceService", () => ({
  getAllInvoices: (...a: any[]) => getAllInvoices(...a),
  getNextInvoiceNo: (...a: any[]) => getNextInvoiceNo(...a),
}));
vi.mock("../../../utils/localDate", () => ({ todayLocalDate: () => "2026-12-15" }));

import { usePosInvoiceLists } from "./usePosInvoiceLists";

beforeEach(() => {
  getAllInvoices.mockReset();
  getNextInvoiceNo.mockReset();
  getNextInvoiceNo.mockResolvedValue({ data: { data: { invoice_no: "INV-0009" } } });
});

describe("usePosInvoiceLists", () => {
  it("keeps all recent invoices and today's sorted by id", async () => {
    getAllInvoices.mockResolvedValue({ data: { data: [
      { id: 3, invoice_no: "C", invoice_date: "2026-12-15T10:00:00" },
      { id: 1, invoice_no: "A", invoice_date: "2026-12-14T10:00:00" },
      { id: 2, invoice_no: "B", invoice_date: "2026-12-15T09:00:00" },
    ] } });
    const { result } = renderHook(() => usePosInvoiceLists());
    await waitFor(() => expect(result.current.allRecentInvoices).toHaveLength(3));
    expect(result.current.posInvoices.map((i: any) => i.id)).toEqual([2, 3]);
    expect(getAllInvoices).toHaveBeenCalledWith({ limit: 200 });
  });

  it("falls back to empty lists when the request fails", async () => {
    getAllInvoices.mockRejectedValue(new Error("down"));
    const { result } = renderHook(() => usePosInvoiceLists());
    await waitFor(() => expect(getAllInvoices).toHaveBeenCalled());
    expect(result.current.posInvoices).toEqual([]);
    expect(result.current.allRecentInvoices).toEqual([]);
  });

  it("treats a non-array payload as empty", async () => {
    getAllInvoices.mockResolvedValue({ data: { data: { nope: true } } });
    const { result } = renderHook(() => usePosInvoiceLists());
    await waitFor(() => expect(getAllInvoices).toHaveBeenCalled());
    expect(result.current.allRecentInvoices).toEqual([]);
  });

  it("loads the next invoice number on mount", async () => {
    getAllInvoices.mockResolvedValue({ data: { data: [] } });
    const { result } = renderHook(() => usePosInvoiceLists());
    await waitFor(() => expect(result.current.nextInvoiceNo).toBe("INV-0009"));
  });

  it("accepts a numeric invoice number and ignores objects", async () => {
    getAllInvoices.mockResolvedValue({ data: { data: [] } });
    getNextInvoiceNo.mockResolvedValue({ data: { data: { invoice_no: 12 } } });
    const { result } = renderHook(() => usePosInvoiceLists());
    await waitFor(() => expect(result.current.nextInvoiceNo).toBe("12"));
    getNextInvoiceNo.mockResolvedValue({ data: { data: { invoice_no: { a: 1 } } } });
    await act(async () => { result.current.refreshNextInvoiceNo(); });
    expect(result.current.nextInvoiceNo).toBe("12");
  });

  it("keeps the old number when the refresh fails", async () => {
    getAllInvoices.mockResolvedValue({ data: { data: [] } });
    const { result } = renderHook(() => usePosInvoiceLists());
    await waitFor(() => expect(result.current.nextInvoiceNo).toBe("INV-0009"));
    getNextInvoiceNo.mockRejectedValue(new Error("x"));
    await act(async () => { result.current.refreshNextInvoiceNo(); });
    expect(result.current.nextInvoiceNo).toBe("INV-0009");
  });
});

import { useCallback, useEffect, useState } from "react";
import {
  getAllInvoices,
  getNextInvoiceNo,
  type InvoiceOut,
} from "../../../services/billing/invoiceService";
import { todayLocalDate } from "../../../utils/localDate";

/**
 * Read-only invoice lists for the POS sidebar: recent invoices (search),
 * today's invoices ascending by id (Previous/Next), and the live next
 * invoice number.
 */
export function usePosInvoiceLists() {
  const [posInvoices, setPosInvoices] = useState<InvoiceOut[]>([]);
  const [allRecentInvoices, setAllRecentInvoices] = useState<InvoiceOut[]>([]);
  const [nextInvoiceNo, setNextInvoiceNo] = useState<string>("");

  // Cache of saved POS invoices for Previous/Next browsing + the sidebar
  // search box. Read-only GET, fetched once — Prev/Next/search all work
  // off this local list rather than round-tripping per click.
  useEffect(() => {
    // Backend caps limit at MAX_LIST_LIMIT=200 (get_all_invoices_handler,
    // Query(..., le=200)) -- 500 fails validation with 422.
    getAllInvoices({ limit: 200 })
      .then((res) => {
        const raw = res?.data?.data;
        const list = Array.isArray(raw) ? raw : [];
        setAllRecentInvoices(list);
        // Previous/Next steps through today's invoices -- an older
        // invoice_date sits outside a cashier's current till session.
        const today = todayLocalDate();
        const todays = list.filter(
          (inv: InvoiceOut) => (inv.invoice_date || "").slice(0, 10) === today,
        );
        setPosInvoices(todays.sort((a, b) => a.id - b.id));
      })
      .catch(() => {
        setAllRecentInvoices([]);
        setPosInvoices([]);
      });
  }, []);

  // Live "next invoice no" for the sidebar header when not browsing a
  // saved invoice — same read-only endpoint POSPaymentPage itself calls
  // when the payment drawer opens.
  const refreshNextInvoiceNo = useCallback(() => {
    getNextInvoiceNo()
      .then((res) => {
        // Backend shape is {success, data: {invoice_no}} (see
        // get_next_invoice_no_handler) -- res.data.data.invoice_no should
        // always be a string/number. Guard against anything else (a
        // shape drift, a proxy returning the raw envelope, etc.) so a
        // stray object can never render as the literal text
        // "[object Object]" in the sidebar.
        const nextNo = res?.data?.data?.invoice_no ?? res?.data?.invoice_no;
        if (typeof nextNo === "string" || typeof nextNo === "number") {
          setNextInvoiceNo(String(nextNo));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshNextInvoiceNo();
  }, [refreshNextInvoiceNo]);

  return { posInvoices, allRecentInvoices, nextInvoiceNo, refreshNextInvoiceNo };
}

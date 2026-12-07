import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import toast from "react-hot-toast";

import PrinterTypeDialog from "../print/PrinterTypeDialog";
import { usePrintModal } from "../../context/PrintModalContext";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { fetchCompanyProfile } from "../../utils/printCompanyProfile";
import {
  buildSavedReturnPrintSnapshotWithParty,
  RETURN_PRINT_TYPE,
  returnPartyName,
  type ReturnKind,
  type SavedReturn,
} from "../../utils/savedReturnPrint";
import { printableDate } from "../../utils/savedInvoicePrint";
import { getAllSalesReturns, getSalesReturnById } from "../../services/billing/salesReturnService";
import { getAllPurchaseReturns, getPurchaseReturnById } from "../../services/inventory/purchaseReturnService";
import { getPurchaseById } from "../../services/inventory/purchaseService";
import { formatMoney } from "../../utils/currency";

const thClass = "border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-gray-500";
const tdClass = "border border-slate-200 px-3 py-2 text-xs text-[#102c57]";

/**
 * Saved Sales / Purchase Return list (every status, cancelled included) with
 * a Print action. Read-only: reprinting never creates, posts or cancels a
 * transaction - it renders the saved record through the existing
 * PrintRenderer pipeline (PrinterTypeDialog decides the print mode, honouring
 * the askPrinterType setting).
 */
export default function ReturnHistory({ kind, refreshKey = 0 }: { kind: ReturnKind; refreshKey?: number }) {
  const { openPrintForm } = usePrintModal();
  const [rows, setRows] = useState<SavedReturn[]>([]);
  const [printRow, setPrintRow] = useState<SavedReturn | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await (kind === "sales" ? getAllSalesReturns() : getAllPurchaseReturns());
      setRows(getResponseList<SavedReturn>(res));
    } catch {
      setRows([]);
    }
  }, [kind]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handlePrint = async (printMode: PrintMode) => {
    const row = printRow;
    setPrintRow(null);
    if (!row) return;
    try {
      let saved = row;
      // The list normally carries the lines; fall back to the tenant-scoped
      // detail endpoint (GET) when it does not.
      if (!Array.isArray(row.items) || row.items.length === 0) {
        const detail = await (kind === "sales" ? getSalesReturnById(row.id) : getPurchaseReturnById(row.id));
        saved = getResponseObject<SavedReturn>(detail, row);
      }
      // Never print a return without its saved lines - an itemless document
      // would misrepresent what was returned.
      if (!Array.isArray(saved.items) || saved.items.length === 0) {
        toast.error(`Could not load the item lines for ${row.return_no}. Nothing was printed.`);
        return;
      }
      // Purchase returns store no currency: use the original purchase's saved
      // currency (tenant-scoped GET /purchase/{id}). Any failure or a missing
      // value leaves it unset, so the snapshot falls back to the tenant
      // currency exactly like the Purchase Return report.
      if (kind === "purchase" && !saved.currency && saved.purchase_id) {
        try {
          const purchase = getResponseObject<{ currency?: string | null }>(
            await getPurchaseById(saved.purchase_id),
            {},
          );
          if (purchase.currency) saved = { ...saved, currency: purchase.currency };
        } catch {
          /* purchase unavailable: tenant-currency fallback */
        }
      }
      const profile = await fetchCompanyProfile();
      openPrintForm(RETURN_PRINT_TYPE[kind], {
        ...(await buildSavedReturnPrintSnapshotWithParty(kind, saved, profile)),
        _printMode: printMode,
      });
    } catch {
      toast.error("Failed to prepare print");
    }
  };

  const title = kind === "sales" ? "Sales Return History" : "Purchase Return History";

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-bold uppercase text-[#102c57]">{title}</h3>
      <div className="overflow-x-auto">
        <table className="rt-cards w-full min-w-[640px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-slate-100">
              <th className={thClass}>Return No</th>
              <th className={thClass}>Date</th>
              <th className={thClass}>{kind === "sales" ? "Customer" : "Supplier"}</th>
              <th className={`${thClass} text-right`}>Total</th>
              <th className={thClass}>Status</th>
              <th className={thClass}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className={tdClass} colSpan={6}>
                  No saved returns
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td className={tdClass}>{row.return_no}</td>
                  <td className={tdClass}>{printableDate(row.return_date)}</td>
                  <td className={tdClass}>{returnPartyName(kind, row) || "-"}</td>
                  <td className={`${tdClass} text-right`}>
                    {(row.currency ? `${row.currency} ` : "") + formatMoney(Number(row.grand_total || 0))}
                  </td>
                  <td className={`${tdClass} uppercase`}>{row.status}</td>
                  <td className={tdClass}>
                    <button
                      type="button"
                      aria-label={`Print ${row.return_no}`}
                      title="Print"
                      onClick={() => setPrintRow(row)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-[#0b74c4] hover:bg-slate-50"
                    >
                      <Printer size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PrinterTypeDialog open={Boolean(printRow)} onClose={() => setPrintRow(null)} onSelect={handlePrint} />
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import toast from "react-hot-toast";

import PrinterTypeDialog from "../print/PrinterTypeDialog";
import { usePrintModal } from "../../context/PrintModalContext";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { getResponseList } from "../../utils/apiResponse";
import { fetchCompanyProfile } from "../../utils/printCompanyProfile";
import {
  buildSavedNotePrintSnapshot,
  NOTE_PRINT_TYPE,
  type LinkedReturn,
  type NoteKind,
  type SavedNote,
} from "../../utils/noteReprint";
import { printableDate } from "../../utils/savedInvoicePrint";
import { getAllCreditNotes } from "../../services/billing/creditNoteService";
import { getAllSalesReturns } from "../../services/billing/salesReturnService";
import { getAllDebitNotes } from "../../services/inventory/debitNoteService";
import { getAllPurchaseReturns } from "../../services/inventory/purchaseReturnService";
import { formatMoney } from "../../utils/currency";

const thClass = "border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-gray-500";
const tdClass = "border border-slate-200 px-3 py-2 text-xs text-[#102c57]";

/**
 * Saved Credit / Debit Note list with a Print action. Read-only: reprinting
 * never creates, posts or cancels anything - it only renders the saved record
 * through the existing PrintRenderer pipeline (PrinterTypeDialog decides the
 * print mode exactly like every other report row print).
 */
export default function NoteVoucherHistory({
  kind,
  refreshKey = 0,
}: {
  kind: NoteKind;
  refreshKey?: number;
}) {
  const { openPrintForm } = usePrintModal();
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [returns, setReturns] = useState<LinkedReturn[]>([]);
  const [printNote, setPrintNote] = useState<SavedNote | null>(null);

  const load = useCallback(async () => {
    try {
      const [noteRes, returnRes] = await Promise.all([
        kind === "credit" ? getAllCreditNotes() : getAllDebitNotes(),
        (kind === "credit" ? getAllSalesReturns() : getAllPurchaseReturns()).catch(() => null),
      ]);
      setNotes(getResponseList<SavedNote>(noteRes));
      setReturns(returnRes ? getResponseList<LinkedReturn>(returnRes) : []);
    } catch {
      setNotes([]);
      setReturns([]);
    }
  }, [kind]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handlePrint = async (printMode: PrintMode) => {
    const note = printNote;
    setPrintNote(null);
    if (!note) return;
    try {
      const profile = await fetchCompanyProfile();
      const linked =
        note.source_id != null ? returns.find((r) => r.id === note.source_id) ?? null : null;
      openPrintForm(NOTE_PRINT_TYPE[kind], {
        ...buildSavedNotePrintSnapshot(kind, note, profile, linked),
        _printMode: printMode,
      });
    } catch {
      toast.error("Failed to prepare print");
    }
  };

  const title = kind === "credit" ? "Credit Note History" : "Debit Note History";

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-bold uppercase text-[#102c57]">{title}</h3>
      <div className="overflow-x-auto">
        <table className="rt-cards w-full min-w-[640px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-slate-100">
              <th className={thClass}>Voucher No</th>
              <th className={thClass}>Date</th>
              <th className={thClass}>Reference</th>
              <th className={`${thClass} text-right`}>Amount</th>
              <th className={thClass}>Status</th>
              <th className={thClass}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {notes.length === 0 ? (
              <tr>
                <td className={tdClass} colSpan={6}>
                  No saved notes
                </td>
              </tr>
            ) : (
              notes.map((note) => (
                <tr key={note.id}>
                  <td className={tdClass}>{note.voucher_no}</td>
                  <td className={tdClass}>{printableDate(note.voucher_date)}</td>
                  <td className={tdClass}>{note.ref_inv_no || "-"}</td>
                  <td className={`${tdClass} text-right`}>
                    {(note.currency ? `${note.currency} ` : "") + formatMoney(Number(note.grand_total || 0))}
                  </td>
                  <td className={`${tdClass} uppercase`}>{note.status}</td>
                  <td className={tdClass}>
                    <button
                      type="button"
                      aria-label={`Print ${note.voucher_no}`}
                      title="Print"
                      onClick={() => setPrintNote(note)}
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

      <PrinterTypeDialog
        open={Boolean(printNote)}
        onClose={() => setPrintNote(null)}
        onSelect={handlePrint}
      />
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import toast from "react-hot-toast";

import PrinterTypeDialog from "../print/PrinterTypeDialog";
import { usePrintModal } from "../../context/PrintModalContext";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { fetchCompanyProfile } from "../../utils/printCompanyProfile";
import {
  buildSavedDocumentPrintSnapshotWithParty,
  DOCUMENT_CONFIG,
  documentDate,
  documentNumber,
  documentPartyName,
  type DocumentKind,
  type SavedDocument,
} from "../../utils/savedDocumentPrint";
import { getAllSalesOrders, getSalesOrderById } from "../../services/billing/salesOrderService";
import { getAllQuotations, getQuotationById } from "../../services/billing/quotationService";
import { getAllDeliveryNotes, getDeliveryNoteById } from "../../services/billing/deliveryNoteService";
import { getAllProformas, getProformaById } from "../../services/billing/proformaInvoiceService";
import { getAllPurchaseOrders, getPurchaseOrderById } from "../../services/inventory/purchaseOrderService";
import { formatMoney } from "../../utils/currency";
import { documentStatusLabel, documentStatusTone } from "../../utils/documentBillingStatus";

const thClass = "border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-gray-500";
const tdClass = "border border-slate-200 px-3 py-2 text-xs text-[#102c57]";

const LOADERS: Record<DocumentKind, { list: () => Promise<any>; detail: (id: number) => Promise<any> }> = {
  sales_order: { list: () => getAllSalesOrders(), detail: (id) => getSalesOrderById(id) },
  purchase_order: { list: () => getAllPurchaseOrders(), detail: (id) => getPurchaseOrderById(id) },
  quotation: { list: () => getAllQuotations(), detail: (id) => getQuotationById(id) },
  delivery_note: { list: () => getAllDeliveryNotes(), detail: (id) => getDeliveryNoteById(id) },
  proforma_invoice: { list: () => getAllProformas(), detail: (id) => getProformaById(id) },
};

/**
 * Saved Sales Order / Purchase Order / Quotation / Delivery Note / Proforma
 * list (every status, cancelled included) with a Print action. Read-only:
 * reprinting never creates, posts or cancels anything - it renders the saved
 * record through the existing PrintRenderer pipeline (PrinterTypeDialog
 * decides the print mode, honouring askPrinterType).
 */
export default function DocumentHistory({ kind, refreshKey = 0 }: { kind: DocumentKind; refreshKey?: number }) {
  const { openPrintForm } = usePrintModal();
  const cfg = DOCUMENT_CONFIG[kind];
  const [rows, setRows] = useState<SavedDocument[]>([]);
  const [printRow, setPrintRow] = useState<SavedDocument | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(getResponseList<SavedDocument>(await LOADERS[kind].list()));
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
      if (!Array.isArray(row.items) || row.items.length === 0) {
        saved = getResponseObject<SavedDocument>(await LOADERS[kind].detail(row.id), row);
      }
      if (!Array.isArray(saved.items) || saved.items.length === 0) {
        toast.error(`Could not load the item lines for ${documentNumber(kind, row)}. Nothing was printed.`);
        return;
      }
      const profile = await fetchCompanyProfile();
      openPrintForm(kind, { ...(await buildSavedDocumentPrintSnapshotWithParty(kind, saved, profile)), _printMode: printMode });
    } catch {
      toast.error("Failed to prepare print");
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-bold uppercase text-[#102c57]">{cfg.title} History</h3>
      <div className="overflow-x-auto">
        <table className="rt-cards w-full min-w-[640px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-slate-100">
              <th className={thClass}>{cfg.numberLabel}</th>
              <th className={thClass}>Date</th>
              <th className={thClass}>{cfg.party === "supplier" ? "Supplier" : "Customer"}</th>
              <th className={`${thClass} text-right`}>Total</th>
              <th className={thClass}>Status</th>
              <th className={thClass}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className={tdClass} colSpan={6}>
                  No saved documents
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const no = documentNumber(kind, row);
                return (
                  <tr key={row.id}>
                    <td className={tdClass}>{no}</td>
                    <td className={tdClass}>{documentDate(kind, row)}</td>
                    <td className={tdClass}>{documentPartyName(kind, row) || "-"}</td>
                    <td className={`${tdClass} text-right`}>
                      {(row.currency ? `${row.currency} ` : "") + formatMoney(Number(row.grand_total || 0))}
                    </td>
                    <td className={`${tdClass} font-medium ${documentStatusTone(row)}`}>{documentStatusLabel(row)}</td>
                    <td className={tdClass}>
                      <button
                        type="button"
                        aria-label={`Print ${no}`}
                        title="Print"
                        onClick={() => setPrintRow(row)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-[#0b74c4] hover:bg-slate-50"
                      >
                        <Printer size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PrinterTypeDialog open={Boolean(printRow)} onClose={() => setPrintRow(null)} onSelect={handlePrint} />
    </div>
  );
}

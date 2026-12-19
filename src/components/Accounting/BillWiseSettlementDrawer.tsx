import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import RightDrawer from "../common/RightDrawer";
import SearchableSelect from "../common/SearchableSelect";
import ReceiptForm from "../pages/Ledger/ReceiptForm";
import { getAllCustomers, getCustomerById } from "../../services/creations/customerService";
import { getAllSuppliers, getSupplierById } from "../../services/creations/supplierService";
import {
  getPaymentsBySupplier,
  getReceiptsByCustomer,
} from "../../services/billing/ledgerService";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { printableDate } from "../../utils/savedInvoicePrint";
import { currencyMark, formatMoney } from "../../utils/currency";

type PartyOption = {
  id: number;
  name: string;
  balance: number;
  rawBalance: number | null;
};

type Props = {
  open: boolean;
  mode: "customer" | "supplier";
  onClose: () => void;
  onSettled?: () => void;
};

export default function BillWiseSettlementDrawer({
  open,
  mode,
  onClose,
  onSettled,
}: Props) {
  const isCustomer = mode === "customer";
  const [parties, setParties] = useState<{ id: number; name: string }[]>([]);
  const [loadingParties, setLoadingParties] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedParty, setSelectedParty] = useState<PartyOption | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [recentSettlements, setRecentSettlements] = useState<any[]>([]);

  const loadParties = useCallback(async () => {
    setLoadingParties(true);
    try {
      const res = isCustomer ? await getAllCustomers() : await getAllSuppliers();
      const rows = getResponseList<any>(res);
      const active = rows
        .filter((row) => String(row.status || "Active").toLowerCase() === "active")
        .map((row) => ({
          id: Number(row.id),
          name: String(row.ledger_name || row.name || `${isCustomer ? "Customer" : "Supplier"} #${row.id}`),
        }));
      setParties(active);
    } catch {
      toast.error(`Failed to load ${isCustomer ? "customers" : "suppliers"}`);
      setParties([]);
    } finally {
      setLoadingParties(false);
    }
  }, [isCustomer]);

  const loadSelectedParty = useCallback(
    async (id: number) => {
      setLoadingDetail(true);
      try {
        const [detailRes, historyRes] = await Promise.all([
          isCustomer ? getCustomerById(id) : getSupplierById(id),
          (isCustomer ? getReceiptsByCustomer(id) : getPaymentsBySupplier(id)).catch(() => null),
        ]);
        const detail =
          detailRes?.data?.data ??
          (detailRes?.data && typeof detailRes.data === "object" && !("id" in detailRes)
            ? detailRes.data
            : null) ??
          getResponseObject<any>(detailRes, null);
        const raw = detail?.current_ledger_balance ?? null;
        // Customer GL balance is Dr - Cr (positive = receivable); Supplier GL
        // balance is also Dr - Cr (negative = payable Cr), so payable is -raw.
        const dueBalance =
          raw == null
            ? 0
            : isCustomer
              ? Math.max(0, Number(raw))
              : Math.max(0, -Number(raw));
        setSelectedParty({
          id,
          name: String(detail?.ledger_name || detail?.name || parties.find((p) => p.id === id)?.name || ""),
          balance: dueBalance,
          rawBalance: raw == null ? null : Number(raw),
        });
        setRecentSettlements(historyRes ? getResponseList<any>(historyRes).slice(0, 5) : []);
      } catch {
        toast.error(`Failed to load ${isCustomer ? "customer" : "supplier"} details`);
        setSelectedParty(null);
        setRecentSettlements([]);
      } finally {
        setLoadingDetail(false);
      }
    },
    [isCustomer, parties],
  );

  useEffect(() => {
    if (!open) return;
    loadParties();
  }, [open, loadParties]);

  useEffect(() => {
    if (!open) {
      setSelectedId(null);
      setSelectedParty(null);
      setRecentSettlements([]);
    }
  }, [open]);

  const handleSelectParty = (value: number | string) => {
    const id = Number(value);
    if (!Number.isFinite(id)) return;
    setSelectedId(id);
    loadSelectedParty(id);
  };

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      title={isCustomer ? "Settle Customer Invoice (Bill-wise)" : "Settle Supplier Bill (Bill-wise)"}
      showFooter={false}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-[#102c57]">
          {isCustomer
            ? "Record a bill-wise Receipt linked to an open Sales Invoice. Linked invoices update their paid status automatically."
            : "Record a bill-wise Payment linked to an open Purchase Bill. Linked bills update their paid status automatically."}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
            {isCustomer ? "Select Customer" : "Select Supplier"}
          </label>
          {loadingParties ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Loading {isCustomer ? "customers" : "suppliers"}...
            </div>
          ) : (
            <SearchableSelect
              options={parties.map((party) => ({ value: party.id, label: party.name }))}
              value={selectedId}
              placeholder={`Search ${isCustomer ? "customer" : "supplier"}...`}
              onChange={(value) => handleSelectParty(value)}
            />
          )}
        </div>

        {loadingDetail && (
          <div className="rounded-md border border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
            Loading pending {isCustomer ? "invoices" : "bills"}...
          </div>
        )}

        {!loadingDetail && selectedParty && (
          <>
            {selectedParty.rawBalance != null && (
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="font-medium text-slate-600">Current Ledger Balance</span>
                <span className="font-bold text-[#102c57]">
                  {currencyMark()} {formatMoney(Math.abs(selectedParty.rawBalance))}{" "}
                  {selectedParty.rawBalance > 0 ? "Dr" : selectedParty.rawBalance < 0 ? "Cr" : ""}
                </span>
              </div>
            )}

            <div className="rounded-lg border border-slate-200 bg-white">
              <ReceiptForm
                key={selectedParty.id}
                type={mode}
                data={selectedParty}
                onSuccess={() => {
                  loadSelectedParty(selectedParty.id);
                  onSettled?.();
                }}
              />
            </div>

            {recentSettlements.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <h4 className="mb-2 text-xs font-bold uppercase text-[#102c57]">
                  Recent {isCustomer ? "Receipts" : "Payments"}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-left text-slate-600">
                        <th className="border border-slate-200 px-2 py-1.5">No.</th>
                        <th className="border border-slate-200 px-2 py-1.5">Date</th>
                        <th className="border border-slate-200 px-2 py-1.5">Mode</th>
                        <th className="border border-slate-200 px-2 py-1.5 text-right">Amount</th>
                        <th className="border border-slate-200 px-2 py-1.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentSettlements.map((row) => (
                        <tr key={row.id}>
                          <td className="border border-slate-200 px-2 py-1.5 font-medium text-[#102c57]">
                            {isCustomer ? row.receipt_no : row.payment_no}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-slate-600">
                            {printableDate(row.payment_date)}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-slate-600">
                            {row.payment_type || "-"}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-right font-semibold text-[#102c57]">
                            {formatMoney(Number(row.amount || 0))}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                String(row.status || "").toLowerCase() === "cancelled"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-green-100 text-green-700"
                              }`}
                            >
                              {row.status || "Completed"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </RightDrawer>
  );
}

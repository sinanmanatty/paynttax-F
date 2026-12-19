// components/reports/ledger/LedgerReportPage.tsx

import Layout from "../../layout/Layout";

import Breadcrumb from "../../common/Breadcrumb";
import ModuleTabs from "../../common/ModuleTabs";

import BillingHeaderCard from "../../Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../Billing/SearchAndNavigateRow";

import NormalTable from "../../Billing/NormalTable";

import { useTableFilter } from "../../hooks/useTableFilter";

import { ledgerReportColumns } from "./ledgerReportColumns";
import LedgerStatementView from "./LedgerStatementView";

import {
  getCustomerLedgerReport,
  getSupplierLedgerReport,
} from "../../../services/billing/ledgerService";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useParams } from "react-router-dom";

export default function LedgerReportPage() {
  const { type } = useParams();
  const location = useLocation();
  const state = location.state as
    | { ledgerId?: number; ledgerName?: string }
    | null;

  const isCustomer = type === "customer";
  const ledgerId = state?.ledgerId;
  // A report route may be reused by React Router without remounting this page.
  // Keep the selected party for tab switching, but never carry it to a different route.
  const routeScope = `${type}:${ledgerId ?? "all"}`;
  const [selection, setSelection] = useState<{
    routeScope: string;
    partyId?: number;
    partyName?: string;
  }>(() => ({ routeScope, partyId: ledgerId, partyName: state?.ledgerName }));
  const selectedPartyId = selection.routeScope === routeScope ? selection.partyId : ledgerId;
  const selectedPartyName = selection.routeScope === routeScope ? selection.partyName : state?.ledgerName;

  // LF-04: the GL Ledger Statement is the accounting report; Document Activity is the older
  // document-based list and is never an authoritative balance.
  const [tab, setTab] = useState<"gl" | "document">("gl");

  // ✅ REPORT DATA
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // ✅ TABLE FILTER
  const { filteredData, applyFilter } = useTableFilter(reportData);

  useEffect(() => {
    if (tab !== "document") return;
    let live = true;
    const loadReport = async () => {
      setLoading(true);

      try {
        const response = isCustomer
          ? await getCustomerLedgerReport(selectedPartyId)
          : await getSupplierLedgerReport(selectedPartyId);

        if (!live) return;
        const rows = response.data?.data ?? [];
        const scopedRows = selectedPartyId
          ? rows.filter((row: any) =>
              isCustomer
                ? Number(row.customerId ?? row.customer_id) === Number(selectedPartyId)
                : Number(row.supplierId ?? row.supplier_id) === Number(selectedPartyId),
            )
          : rows;

        const deduped = scopedRows.map((row: any, idx: number) => ({
          ...row,
          id: `${row.transactionType || "tx"}-${row.id ?? "na"}-${row.sl ?? idx}`,
        }));

        setReportData(deduped);
      } catch {
        if (!live) return;
        setReportData([]);
        toast.error("Failed to load ledger report");
      } finally {
        if (live) setLoading(false);
      }
    };

    void loadReport();
    return () => { live = false; };
  }, [isCustomer, selectedPartyId, tab]);

  // ✅ FILTER OPTIONS
  const filterColumns = ledgerReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label,
    }));

  // ✅ TITLE
  const title = isCustomer
    ? "Customer Ledger"
    : "Supplier Ledger";
  const pageTitle = selectedPartyId && selectedPartyName ? `${title} - ${selectedPartyName}` : title;

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb
          type="ledger_fund"
          parent={{
            label: "Ledger Fund",
            path: "/billing/ledger",
          }}
          label={pageTitle}
        />

        <ModuleTabs type="billing" />

        <div className="bg-white space-y-2 rounded-xl shadow">
          {/* HEADER */}
          <BillingHeaderCard type="ledger_fund" title={pageTitle} />

          {/* TABS */}
          <div role="tablist" className="flex gap-2 border-b border-gray-200 px-4">
            {([
              ["gl", "GL Ledger Statement"],
              ["document", "Document Activity"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                  tab === key ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "gl" ? (
            <LedgerStatementView
              key={routeScope}
              type={isCustomer ? "customer" : "supplier"}
              initialPartyId={selectedPartyId}
              initialPartyName={selectedPartyName}
              onPartyChange={(partyId, partyName) => setSelection({ routeScope, partyId, partyName })}
            />
          ) : (
            <>
              <p className="mx-4 mt-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                Document activity lists invoices, receipts, returns and notes as documents. It is not an accounting
                balance: it ignores opening balances, cash settlement and manual vouchers, so no total is shown. Use
                the GL Ledger Statement for balances. {selectedPartyId
                  ? `Showing activity for ${selectedPartyName ?? `${isCustomer ? "customer" : "supplier"} #${selectedPartyId}`}.`
                  : `Showing activity for all ${isCustomer ? "customers" : "suppliers"} (no party selected).`}
              </p>

            {/* SEARCH */}
            <SearchAndNavigateRow
              columns={filterColumns}
              showDate
              onFilter={(filters) =>
                applyFilter({
                  ...filters,

                  // ✅ DATE FIELD
                  dateKey: "date",
                })
              }
            />

            {/* TABLE */}
            <div className="p-4 pt-0">
              {loading ? (
                <div className="flex min-h-[calc(100vh-335px)] items-center justify-center rounded-lg border border-gray-300 bg-white text-sm text-slate-500">
                  Loading ledger report...
                </div>
              ) : (
                <NormalTable
                  columns={ledgerReportColumns}
                  data={filteredData}
                  showActions={false}
                />
              )}
            </div>

            </>
          )}
        </div>
      </div>
    </Layout>
  );
}

// components/reports/ledger/LedgerReportPage.tsx

import Layout from "../../layout/Layout";

import Breadcrumb from "../../common/Breadcrumb";
import ModuleTabs from "../../common/ModuleTabs";

import BillingHeaderCard from "../../Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../Billing/SearchAndNavigateRow";

import NormalTable from "../../Billing/NormalTable";

import { useTableFilter } from "../../hooks/useTableFilter";

import { ledgerReportColumns } from "./ledgerReportColumns";

import {
  getCustomerLedgerReport,
  getSupplierLedgerReport,
} from "../../../services/billing/Ledgerservice ";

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

  // ✅ REPORT DATA
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // ✅ TABLE FILTER
  const { filteredData, applyFilter } = useTableFilter(reportData);

  useEffect(() => {
    const loadReport = async () => {
      setLoading(true);

      try {
        const response = isCustomer
          ? await getCustomerLedgerReport(ledgerId)
          : await getSupplierLedgerReport(ledgerId);

        const rows = response.data?.data ?? [];
        const scopedRows = ledgerId
          ? rows.filter((row: any) =>
              isCustomer
                ? Number(row.customerId ?? row.customer_id) === Number(ledgerId)
                : Number(row.supplierId ?? row.supplier_id) === Number(ledgerId),
            )
          : rows;

        setReportData(scopedRows);
      } catch {
        setReportData([]);
        toast.error("Failed to load ledger report");
      } finally {
        setLoading(false);
      }
    };

    void loadReport();
  }, [isCustomer, ledgerId]);

  // ✅ FILTER OPTIONS
  const filterColumns = ledgerReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label,
    }));

  // ✅ TITLE
  const title = isCustomer
    ? "Customer Ledger Report"
    : "Supplier Ledger Report";
  const pageTitle = state?.ledgerName ? `${title} - ${state.ledgerName}` : title;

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
                showTotal
                expandable
                totalKeys={["payments"]}
                actions={{
                  print: true,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}

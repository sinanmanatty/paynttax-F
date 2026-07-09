// components/reports/ledger/LedgerReportPage.tsx — BACKEND ONLY
// This page previously used ONLY mock data. It is now wired to:
//   GET /ledger/customer/report   (getCustomerLedgerReport)
//   GET /ledger/supplier/report   (getSupplierLedgerReport)

import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";

import Layout from "../../layout/Layout";
import Breadcrumb from "../../common/Breadcrumb";
import ModuleTabs from "../../common/ModuleTabs";
import BillingHeaderCard from "../../Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../Billing/SearchAndNavigateRow";
import NormalTable from "../../Billing/NormalTable";

import { useTableFilter } from "../../hooks/useTableFilter";

import {
  getCustomerLedgerReport,
  getSupplierLedgerReport,
} from "../../../services/billing/Ledgerservice ";

import { ledgerReportColumns } from "./ledgerReportColumns";

export default function LedgerReportPage() {
  const { type } = useParams();
  const isCustomer = type === "customer";

  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ─── FETCH FROM BACKEND ─────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const fetchReport = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = isCustomer
          ? await getCustomerLedgerReport()
          : await getSupplierLedgerReport();

        if (cancelled) return;

        if (response.data.success) {
          setReportData(response.data.data);
        } else {
          setReportData([]);
          setError(response.data.detail || "Failed to load report");
        }
      } catch (err: any) {
        if (cancelled) return;
        setReportData([]);
        setError(
          err.response?.data?.detail ||
            err.message ||
            "Error loading report"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchReport();
    return () => {
      cancelled = true;
    };
  }, [isCustomer]);

  // ─── FILTER ─────────────────────────────────────────────────────────────
  const { filteredData, applyFilter } = useTableFilter(reportData);

  const filterColumns = ledgerReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label }));

  const title = isCustomer
    ? "Customer Ledger Report"
    : "Supplier Ledger Report";

  // ─── RENDER ─────────────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb
          type="ledger_fund"
          parent={{ label: "Ledger Fund", path: "/billing/ledger" }}
          label={title}
        />

        <ModuleTabs type="billing" />

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-red-700">⚠ {error}</p>
          </div>
        )}

        <div className="bg-white space-y-2 rounded-xl shadow">
          <BillingHeaderCard type="ledger_fund" title={title} />

          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({ ...filters, dateKey: "date" })
            }
          />

          <div className="p-4 pt-0">
            <NormalTable
              columns={ledgerReportColumns}
              data={filteredData}
              loading={loading}
              showTotal
              expandable
              totalKeys={["payments"]}
              actions={{ print: true }}
            />
          </div>
        </div>
      </div>
    </Layout>
  );
}
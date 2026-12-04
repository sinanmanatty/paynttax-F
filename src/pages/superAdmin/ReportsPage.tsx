import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { reportColumns } from "../../components/superAdmin/reportColumns";

import { getAdminReport } from "../../services/adminService";
import { usePrintModal } from "../../context/PrintModalContext";
import { formatCurrencyTotals } from "../../utils/currencyTotals";
import SubscriptionReportsPanel from "../../components/subscription/SubscriptionReportsPanel";

export default function ReportsPage() {
  const [reportRows, setReportRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"companies" | "payments" | "renewals">("companies");

  const { filteredData, applyFilter } = useTableFilter(reportRows);
  const { openPrintForm } = usePrintModal();

  useEffect(() => {
    let mounted = true;

    const loadReport = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await getAdminReport();
        const rows = Array.isArray(response?.data) ? response.data : [];

        if (mounted) setReportRows(rows);
      } catch (err: any) {
        if (mounted) {
          setReportRows([]);
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Failed to load report data",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadReport();

    return () => {
      mounted = false;
    };
  }, []);

  // Route through the shared pipeline (ReportPrintForm) instead of a bare
  // window.print() so Print Settings apply consistently.
  const handlePrint = (rows: any[] = filteredData) => {
    const numericKeys = ["users", "branches"];
    openPrintForm("report", {
      title: "Super Admin Report",
      columns: reportColumns.map((column) => ({
        key: String(column.key),
        label: String(column.label),
        align: numericKeys.includes(String(column.key)) ? "right" : "left",
        format: numericKeys.includes(String(column.key)) ? "number" : "text",
      })),
      // Same text as the table: per-currency revenue with its code.
      rows: rows.map((row) => ({
        ...row,
        revenue: formatCurrencyTotals(row.revenue_by_currency),
      })),
    });
  };

  const filterColumns = reportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <>
      <div className="print:hidden">
        <Layout>
          <div className="flex min-h-[calc(100dvh-72px)] flex-col gap-3">
            {/* BREADCRUMB */}
            <Breadcrumb type="SA_report" />

            <div className="flex gap-1 border-b border-slate-200">
              {([
                ["companies", "Companies report"],
                ["payments", "Plan payments"],
                ["renewals", "Renewals & trials"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`border-b-2 px-3 py-2 text-sm font-semibold ${
                    tab === key ? "border-[#0146AD] text-[#0146AD]" : "border-transparent text-slate-500 hover:text-[#102c57]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "payments" || tab === "renewals" ? (
              <MineWhiteBody>
                <SubscriptionReportsPanel mode={tab} />
              </MineWhiteBody>
            ) : (
            <MineWhiteBody fillHeight>
              {/* HEADER */}
              <BillingHeaderCard type="SA_report" onPrintClick={() => handlePrint(filteredData)} />

              {/* FILTER */}
              <SearchAndNavigateRow
                columns={filterColumns}
                onFilter={(filters) => applyFilter(filters)}
              />

              {/* TABLE */}
              <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
                {loading ? (
                  <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                    Loading report data...
                  </div>
                ) : error ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center text-sm text-red-600">
                    {error}
                  </div>
                ) : (
                  <NormalTable
                    cardsBelowDesktop
                    columns={reportColumns}
                    data={filteredData}
                    pagination={true}
                    fillHeight

                    actions={{
                      print: true,
                      edit: false,
                      delete: false,
                    }}
                    onActionClick={(type, row) => {
                      if (type === "print") handlePrint([row]);
                    }}
                  />
                )}
              </div>
            </MineWhiteBody>
            )}
          </div>
        </Layout>
      </div>
    </>
  );
}

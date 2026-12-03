import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { superAdminReportColumns } from "../../components/administrator/reportColumns";
import { getAllAdmins } from "../../services/adminService";
import { getAllSuperAdmins } from "../../services/superAdminService";
import { exportTableToExcel } from "../../utils/exportToExcel";
import { usePrintModal } from "../../context/PrintModalContext";
import { PlatformAuditPanel } from "./PlatformAuditPage";
import SubscriptionReportsPanel from "../../components/subscription/SubscriptionReportsPanel";
import LoadErrorNotice from "../../components/common/LoadErrorNotice";
import { apiErrorMessage } from "../../utils/apiError";

type SuperAdminRecord = {
  id: number;
  full_name?: string | null;
  username?: string | null;
  country?: string | null;
  admins?: number | null;
  status?: string | null;
};

type AdminRecord = {
  id: number;
  company_name?: string | null;
  created_by_super_admin?: string | null;
  allowed_users?: number | string | null;
  tax_number?: string | null;
};

type AdministratorReportRow = {
  id: number;
  country: string;
  superUser: string;
  companies: number;
  admins: number;
  users: number;
  revenue: string;
  vat: string;
  status: string;
};

const unwrapList = <T,>(response: any): T[] => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const normalizeKey = (value?: string | null) =>
  String(value || "").trim().toLowerCase();

const toNumber = (value: number | string | null | undefined) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function A_reportPage() {
  const [reportRows, setReportRows] = useState<AdministratorReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Bumped by Retry to load the report again.
  const [loadAttempt, setLoadAttempt] = useState(0);
  // A link may open a tab directly, e.g. Settings -> Platform audit ({ state: { tab: "audit" } }).
  const requestedTab = (useLocation().state as { tab?: string } | null)?.tab;
  const [tab, setTab] = useState<"sellers" | "payments" | "renewals" | "audit">(
    requestedTab === "payments" || requestedTab === "renewals" || requestedTab === "audit"
      ? requestedTab
      : "sellers",
  );

  const { filteredData, applyFilter } = useTableFilter(reportRows);
  const { openPrintForm } = usePrintModal();

  // Route through the shared pipeline (ReportPrintForm) instead of a bare
  // window.print() so Print Settings apply consistently.
  const handlePrint = (rows: AdministratorReportRow[] = filteredData) => {
    const numericKeys = ["companies", "admins", "users"];
    openPrintForm("report", {
      title: "Super Admin Report",
      columns: superAdminReportColumns.map((col: any) => ({
        key: col.key,
        label: col.label,
        align: numericKeys.includes(col.key) ? "right" : "left",
        format: numericKeys.includes(col.key) ? "number" : "text",
      })),
      rows,
    });
  };

  useEffect(() => {
    let mounted = true;

    const loadReport = async () => {
      setLoading(true);
      setError("");

      try {
        const [superAdminResponse, adminResponse] = await Promise.all([
          getAllSuperAdmins(),
          getAllAdmins(),
        ]);

        const superAdmins = unwrapList<SuperAdminRecord>(superAdminResponse);
        const admins = unwrapList<AdminRecord>(adminResponse);
        const adminsBySuperAdmin = admins.reduce<Record<string, AdminRecord[]>>(
          (groups, admin) => {
            const key = normalizeKey(admin.created_by_super_admin);

            if (!key) return groups;

            groups[key] = groups[key] || [];
            groups[key].push(admin);

            return groups;
          },
          {},
        );

        const rows = superAdmins.map((superAdmin) => {
          const linkedAdmins =
            adminsBySuperAdmin[normalizeKey(superAdmin.username)] || [];
          const companies = new Set(
            linkedAdmins
              .map((admin) => admin.company_name?.trim())
              .filter(Boolean),
          );
          const vatRegisteredCount = linkedAdmins.filter((admin) =>
            admin.tax_number?.trim(),
          ).length;

          return {
            id: superAdmin.id,
            country: superAdmin.country || "-",
            superUser: superAdmin.full_name || superAdmin.username || "-",
            companies: companies.size || linkedAdmins.length,
            admins: toNumber(superAdmin.admins) || linkedAdmins.length,
            users: linkedAdmins.reduce(
              (total, admin) => total + toNumber(admin.allowed_users),
              0,
            ),
            revenue: "-",
            vat: vatRegisteredCount ? `${vatRegisteredCount} registered` : "-",
            status: superAdmin.status || "-",
          };
        });

        if (mounted) {
          setReportRows(rows);
        }
      } catch (err: any) {
        if (mounted) {
          setReportRows([]);
          setError(apiErrorMessage(err, "Failed to load report data"));
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadReport();

    return () => {
      mounted = false;
    };
  }, [loadAttempt]);

  const filterColumns = useMemo(
    () =>
      superAdminReportColumns
        .filter((col) => col.key && col.label)
        .map((col) => ({
          key: col.key as string,
          label: col.label as string,
        })),
    [],
  );

  const handleExport = () => {
    exportTableToExcel(filterColumns, filteredData, "SuperAdmin_Report");
  };

  return (
    <>
      <div className="print:hidden">
        <Layout>
          <div className="flex min-h-[calc(100dvh-72px)] flex-col gap-3">
            <Breadcrumb type="A_report" />

            <div className="flex gap-1 border-b border-slate-200">
              {([
                ["sellers", "Seller report"],
                ["payments", "Plan payments"],
                ["renewals", "Renewals & trials"],
                ["audit", "Platform audit"],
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

            {tab === "audit" ? (
              <MineWhiteBody>
                <PlatformAuditPanel />
              </MineWhiteBody>
            ) : tab === "payments" || tab === "renewals" ? (
              <MineWhiteBody>
                <SubscriptionReportsPanel mode={tab} />
              </MineWhiteBody>
            ) : (
            <MineWhiteBody fillHeight>
              <BillingHeaderCard
                type="A_report"
                onPrintClick={() => handlePrint(filteredData)}
                onAction={(action) => {
                  if (action === "export") handleExport();
                }}
              />

              <SearchAndNavigateRow
                columns={filterColumns}
                onFilter={(filters) => applyFilter(filters)}
              />

              <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
                {loading ? (
                  <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                    Loading report data...
                  </div>
                ) : error ? (
                  // min-h-80: keeps the table's place, so the search row does not stretch.
                  <div className="min-h-80">
                    <LoadErrorNotice
                      message={error}
                      onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
                    />
                  </div>
                ) : (
                  <NormalTable
                    cardsBelowDesktop
                    columns={superAdminReportColumns}
                    data={filteredData}
                    emptyMessage={
                      reportRows.length === 0
                        ? "No sellers yet."
                        : "No sellers match the search."
                    }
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

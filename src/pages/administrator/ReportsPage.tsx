import { useEffect, useMemo, useState } from "react";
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
  const [printRows, setPrintRows] = useState<AdministratorReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { filteredData, applyFilter } = useTableFilter(reportRows);

  const handlePrint = (rows: AdministratorReportRow[] = filteredData) => {
    setPrintRows(rows);
    setTimeout(() => window.print(), 0);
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
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Failed to load report data",
          );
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
  }, []);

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
  const printedAt = new Date().toLocaleString();

  const handleExport = () => {
    exportTableToExcel(filterColumns, filteredData, "SuperAdmin_Report");
  };

  return (
    <>
      <div className="print:hidden">
        <Layout>
          <div className="space-y-3">
            <Breadcrumb type="A_report" />

            <MineWhiteBody>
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

              <div className="p-4">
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
                    columns={superAdminReportColumns}
                    data={filteredData}
                    pagination={true}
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
          </div>
        </Layout>
      </div>

      <div className="hidden bg-white p-8 text-black print:block">
        <div className="border border-black p-5">
          <div className="mb-5 flex items-start justify-between border-b border-black pb-3">
            <div>
              <h1 className="text-xl font-bold">PAYNTTAX</h1>
              <p className="text-sm font-semibold text-slate-700">
                Administrator Report
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p>Printed: {printedAt}</p>
              <p>Total Records: {printRows.length}</p>
            </div>
          </div>

          <table className="w-full border-collapse border border-black text-xs">
            <thead>
              <tr>
                {superAdminReportColumns.map((column) => (
                  <th
                    key={String(column.key)}
                    className="border border-black bg-slate-100 px-2 py-2 text-left font-semibold"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {printRows.map((row) => (
                <tr key={row.id}>
                  {superAdminReportColumns.map((column) => (
                    <td
                      key={String(column.key)}
                      className="border border-black px-2 py-2"
                    >
                      {row[column.key as keyof AdministratorReportRow] ?? "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

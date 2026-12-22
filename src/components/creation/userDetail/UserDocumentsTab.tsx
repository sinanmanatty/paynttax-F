import { useCallback, useEffect, useRef, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../reports/ReportListPage";
import { salesColumnsFor, salesReportColumns } from "../../columns/salesReportColumns";
import { salesReturnReportColumns } from "../../columns/salesReturnReportColumns";
import { purchaseReportColumns } from "../../columns/purchaseReportColumns";
import { purchaseReturnReportColumns } from "../../columns/purchaseReturnReportColumns.tsx";
import {
  getPurchaseReport,
  getPurchaseReturnReport,
  getReportErrorMessage,
  getSalesReport,
  getSalesReturnReport,
  type ReportDateFilter,
} from "../../../services/reports/reportsService";
import { normalizeSalesRows } from "../../../pages/reports/SalesReportPage";
import { normalizeSalesReturnRows } from "../../../pages/reports/SalesReturnReportPage";
import { tenantToday } from "../../../utils/timezoneFormat";

export type UserDocumentKind = "sales" | "salesReturn" | "purchase" | "purchaseReturn";

type KindConfig = {
  label: string;
  breadcrumbType: string;
  columns: any[];
  dateKey: string;
  fetch: (filters: ReportDateFilter, userId: number) => Promise<any[]>;
  normalize?: (rows: any[]) => any[];
};

// "all" scope: the admin looks across every branch; the report endpoints still enforce tenant isolation.
export const USER_DOCUMENT_KINDS: Record<UserDocumentKind, KindConfig> = {
  sales: {
    label: "Sales",
    breadcrumbType: "sales_report",
    columns: salesReportColumns,
    dateKey: "invoiceDate",
    fetch: (f, userId) => getSalesReport(f, "all", userId),
    normalize: normalizeSalesRows,
  },
  salesReturn: {
    label: "Sales Returns",
    breadcrumbType: "sales_return_report",
    columns: salesReturnReportColumns,
    dateKey: "salesReturnDate",
    fetch: (f, userId) => getSalesReturnReport(f, "all", userId),
    normalize: normalizeSalesReturnRows,
  },
  purchase: {
    label: "Purchases",
    breadcrumbType: "purchase_report",
    columns: purchaseReportColumns,
    dateKey: "purchaseDate",
    fetch: (f, userId) => getPurchaseReport(f, "all", userId),
  },
  purchaseReturn: {
    label: "Purchase Returns",
    breadcrumbType: "purchase_return_report",
    columns: purchaseReturnReportColumns,
    dateKey: "purchaseReturnDate",
    fetch: (f, userId) => getPurchaseReturnReport(f, "all", userId),
  },
};

/**
 * One document type created by one user, shown with the same report table the ERP uses everywhere
 * (date filter, search, expandable line details, print). Read-only: no edit / return actions here.
 */
export default function UserDocumentsTab({
  kind,
  userId,
  userName,
}: {
  kind: UserDocumentKind;
  userId: number;
  userName: string;
}) {
  const cfg = USER_DOCUMENT_KINDS[kind];
  const today = tenantToday();
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestId = useRef(0);
  const applied = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);

  const load = useCallback(
    (filters?: { fromDate?: string; toDate?: string } | null) => {
      applied.current = filters ?? null;
      const current = ++requestId.current;
      setErrorMessage(null);
      setData([]);
      setLoading(true);
      cfg
        .fetch({ from_date: filters?.fromDate || undefined, to_date: filters?.toDate || undefined }, userId)
        .then((rows) => {
          if (current !== requestId.current) return;
          const list = Array.isArray(rows) ? rows : [];
          setData(cfg.normalize ? cfg.normalize(list) : list);
        })
        .catch((error) => {
          if (current !== requestId.current) return;
          setData([]);
          setErrorMessage(getReportErrorMessage(error, `Failed to load ${cfg.label.toLowerCase()}`));
        })
        .finally(() => {
          if (current === requestId.current) setLoading(false);
        });
    },
    [cfg, userId],
  );

  useEffect(() => {
    load(applied.current);
  }, [load]);

  const moneyKeys = kind === "sales"
    ? ["netValue", "additionalCharges", "taxAmount", "netAmount"]
    : ["netValue", "taxAmount", "netAmount"];

  const config: ReportPageConfig = {
    embedded: true,
    breadcrumbType: cfg.breadcrumbType,
    title: `${cfg.label} - ${userName}`,
    subtitle: `Created by ${userName}`,
    subtitleSingle: `Created by ${userName}`,
    columns: kind === "sales" ? salesColumnsFor(data) : cfg.columns,
    data,
    dateKey: cfg.dateKey,
    dateColumnKey: cfg.dateKey,
    amountKeys: moneyKeys,
    totalKeys: moneyKeys,
    initialFilters,
    serverDateFilter: true,
    onFilterChange: load,
    loading,
    loadingMessage: `Loading ${cfg.label.toLowerCase()}...`,
    errorMessage,
    emptyMessage: `No ${cfg.label.toLowerCase()} by this user in the selected dates.`,
    expandable: true,
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}

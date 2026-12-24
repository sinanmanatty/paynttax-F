import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import ReportStatusBadge from "../../components/reports/ReportStatusBadge";
import type { Column } from "../../components/Billing/NormalTable";
import { getRefireLog } from "../../services/creations/kotMasterService";
import { getReportErrorMessage } from "../../services/reports/reportsService";
import { getResponseList } from "../../utils/apiResponse";
import { formatMoney } from "../../utils/currency";
import type { KotRefire } from "../../utils/kotRefire";
import { formatDateTimeInTenantTz, tenantDayKey, tenantToday } from "../../utils/timezoneFormat";

export type RefireRow = {
  id: number;
  refireNo: string;
  day: string;
  when: string;
  kotId: number;
  kotNo: string;
  dish: string;
  qty: string;
  reason: string;
  note: string;
  approvedBy: string;
  /** Food cost booked as wastage; "-" for a dish that is not stock-tracked. */
  cost: string;
  status: string;
  undone: boolean;
};

export function toRefireRow(r: KotRefire): RefireRow {
  const undone = r.status === "cancelled";
  return {
    id: r.id,
    refireNo: r.refire_no,
    day: tenantDayKey(r.created_at),
    when: formatDateTimeInTenantTz(r.created_at),
    kotId: r.kot_id,
    kotNo: r.kot_no,
    dish: r.product_name,
    qty: r.unit && r.unit !== "Nos" ? `${r.qty} ${r.unit}` : String(r.qty),
    reason: r.reason,
    note: undone ? `Undone by ${r.cancelled_by || "manager"}: ${r.cancel_reason || "-"}` : r.note || "-",
    approvedBy: r.approved_by || "-",
    cost: r.cost == null ? "-" : formatMoney(r.cost),
    status: undone ? "cancelled" : r.status,
    undone,
  };
}

const columns: Column<RefireRow>[] = [
  { key: "refireNo", label: "Refire No" },
  { key: "when", label: "Date & Time" },
  {
    key: "kotNo",
    label: "Original KOT",
    render: (row) => <Link to={`/kot/${row.kotId}`} className="font-semibold text-[#087bc1] hover:underline">{row.kotNo}</Link>,
  },
  { key: "dish", label: "Dish" },
  { key: "qty", label: "Qty", align: "right" },
  { key: "reason", label: "Reason" },
  { key: "note", label: "Note" },
  { key: "approvedBy", label: "Approved By" },
  { key: "cost", label: "Food Cost", align: "right" },
  { key: "status", label: "Status", render: (row) => <ReportStatusBadge value={row.status} /> },
];

/** Every dish cooked again: who approved it, when, why, for which KOT and what it cost. */
export default function RefireReportPage() {
  const [data, setData] = useState<RefireRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ fromDate?: string; toDate?: string }>(() => ({ fromDate: tenantToday(), toDate: tenantToday() }));

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErrorMessage(null);
    getRefireLog({
      ...(filters.fromDate ? { from_date: filters.fromDate } : {}),
      ...(filters.toDate ? { to_date: filters.toDate } : {}),
    })
      .then((response) => {
        if (alive) setData(getResponseList<KotRefire>(response).map(toRefireRow));
      })
      .catch((error) => {
        if (!alive) return;
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load the refire report"));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [filters.fromDate, filters.toDate]);

  const config: ReportPageConfig = {
    breadcrumbType: "refire_report",
    title: "Refire Report",
    subtitle: "Dishes cooked again at the restaurant's cost",
    columns,
    data,
    dateKey: "day",
    serverDateFilter: true,
    initialFilters: filters,
    onFilterChange: (next) => setFilters({ fromDate: next?.fromDate, toDate: next?.toDate }),
    totalKeys: ["cost"],
    excludeFromTotals: (row) => row.undone,
    loading,
    loadingMessage: "Loading refire report...",
    errorMessage,
    emptyMessage: "No dish was refired in these days.",
  };

  return <ReportListPage config={config} />;
}

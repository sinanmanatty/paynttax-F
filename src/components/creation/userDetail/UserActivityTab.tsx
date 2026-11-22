import { useCallback, useEffect, useRef, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../reports/ReportListPage";
import type { Column } from "../../Billing/NormalTable";
import { getUserActivity } from "../../../services/creations/userService";
import { getReportErrorMessage } from "../../../services/reports/reportsService";
import { formatDateInTenantTz, formatTimeInTenantTz, tenantDayKey, tenantToday } from "../../../utils/timezoneFormat";

type ChangedField = { label: string; from: unknown; to: unknown };

type ApiItem = {
  id: number;
  createdAt: string;
  action: string;
  module: string;
  entityNo: string;
  description: string;
  status: string;
  failureReason: string | null;
  branch: string;
  ipAddress: string;
  changedFields: ChangedField[];
};

export type ActivityRow = {
  id: number;
  day: string;
  date: string;
  time: string;
  action: string;
  module: string;
  entityNo: string;
  description: string;
  status: string;
  failureReason: string | null;
  branch: string;
  ipAddress: string;
  changedFields: ChangedField[];
};

const PAGE = 500;
const MAX_ROWS = 5000;

const ACTION_STYLE: Record<string, string> = {
  login: "bg-green-100 text-green-700",
  logout: "bg-slate-100 text-slate-600",
  create: "bg-blue-100 text-blue-700",
  update: "bg-amber-100 text-amber-700",
  delete: "bg-red-100 text-red-700",
  cancel: "bg-red-100 text-red-700",
  post: "bg-indigo-100 text-indigo-700",
};

export function toActivityRow(item: ApiItem): ActivityRow {
  return {
    id: item.id,
    day: tenantDayKey(item.createdAt),
    date: formatDateInTenantTz(item.createdAt),
    time: formatTimeInTenantTz(item.createdAt),
    action: item.action,
    module: item.module === "-" ? "" : item.module,
    entityNo: item.entityNo === "-" ? "" : item.entityNo,
    description: item.description === "-" ? "" : item.description,
    status: item.status,
    failureReason: item.failureReason,
    branch: item.branch === "-" ? "" : item.branch,
    ipAddress: item.ipAddress === "-" ? "" : item.ipAddress,
    changedFields: item.changedFields || [],
  };
}

const columns: Column<ActivityRow>[] = [
  { key: "date", label: "Date" },
  { key: "time", label: "Time" },
  {
    key: "action",
    label: "Action",
    render: (row) => (
      <span className={`rounded px-2 py-0.5 text-xs font-semibold uppercase ${ACTION_STYLE[row.action] ?? "bg-slate-100 text-slate-700"}`}>
        {row.action}
      </span>
    ),
  },
  { key: "module", label: "Module" },
  { key: "entityNo", label: "Document No" },
  { key: "description", label: "Description" },
  { key: "branch", label: "Branch" },
  { key: "ipAddress", label: "IP Address" },
  {
    key: "status",
    label: "Status",
    render: (row) => (
      <span className={row.status === "FAILED" ? "rounded bg-red-100 px-2 py-0.5 text-xs text-red-600" : "rounded bg-green-100 px-2 py-0.5 text-xs text-green-700"}>
        {row.status === "FAILED" ? "Failed" : "Success"}
      </span>
    ),
  },
];

function renderDetails(row: ActivityRow) {
  if (!row.changedFields.length && !row.failureReason) {
    return <div className="p-3 text-sm text-slate-500">No field changes recorded for this action.</div>;
  }
  return (
    <div className="space-y-1 p-3 text-sm text-slate-700">
      {row.failureReason && <div className="text-red-600">Reason: {row.failureReason}</div>}
      {row.changedFields.length > 0 && (
        <table className="w-full max-w-xl text-left text-xs">
          <thead>
            <tr className="text-slate-500">
              <th className="py-1 pr-4 font-semibold">Field</th>
              <th className="py-1 pr-4 font-semibold">From</th>
              <th className="py-1 font-semibold">To</th>
            </tr>
          </thead>
          <tbody>
            {row.changedFields.map((c, i) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="py-1 pr-4 font-medium">{c.label}</td>
                <td className="py-1 pr-4">{String(c.from ?? "-")}</td>
                <td className="py-1">{String(c.to ?? "-")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function UserActivityTab({ userId, userName }: { userId: number; userName: string }) {
  const today = tenantToday();
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(
    async (filters?: { fromDate?: string; toDate?: string } | null) => {
      const current = ++requestId.current;
      setLoading(true);
      setErrorMessage(null);
      setTruncated(false);
      try {
        const rows: ActivityRow[] = [];
        let total = 0;
        do {
          const res = await getUserActivity(userId, {
            from_date: filters?.fromDate || undefined,
            to_date: filters?.toDate || undefined,
            limit: PAGE,
            offset: rows.length,
          });
          const payload = res.data?.data ?? res.data;
          total = payload.total ?? 0;
          rows.push(...(payload.items as ApiItem[]).map(toActivityRow));
          if (!payload.items.length) break;
        } while (rows.length < total && rows.length < MAX_ROWS);
        if (current !== requestId.current) return;
        setData(rows);
        setTruncated(total > rows.length);
      } catch (error) {
        if (current !== requestId.current) return;
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load activity"));
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    },
    [userId],
  );

  const applied = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  useEffect(() => {
    void load(applied.current);
  }, [load]);

  const config: ReportPageConfig = {
    embedded: true,
    breadcrumbType: "user_activity_report",
    title: `Activity - ${userName}`,
    subtitle: "Everything this user did",
    subtitleSingle: "Selected activity",
    columns,
    data,
    dateKey: "day",
    dateColumnKey: "date",
    initialFilters,
    serverDateFilter: true,
    onFilterChange: (filters) => {
      applied.current = filters ?? null;
      void load(filters);
    },
    loading,
    loadingMessage: "Loading activity...",
    errorMessage,
    emptyMessage: "No activity recorded for this user in the selected dates.",
    expandable: true,
    renderExpanded: renderDetails,
    actions: { print: false },
    footer: truncated ? (
      <div className="text-xs text-amber-700">Showing the first {MAX_ROWS} records. Narrow the dates to see the rest.</div>
    ) : undefined,
  };

  return <ReportListPage config={config} />;
}

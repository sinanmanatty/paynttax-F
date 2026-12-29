import type { Column } from "../Billing/NormalTable";
import type { Counter } from "../../types/creationTable";

const time = (value?: string | null) => {
  if (!value) return "";
  const stamp = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;   // server times are UTC
  return new Date(stamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export const counterColumns: Column<Counter>[] = [
  {
    key: "name",
    label: "COUNTER NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center text-xs font-semibold text-blue-700">
          {row.code || "-"}
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  { key: "code", label: "CODE" },
  { key: "branch_name", label: "BRANCH", render: (row) => <span>{row.branch_name || "-"}</span> },
  {
    key: "open_shift",
    label: "NOW",
    render: (row) =>
      row.open_shift ? (
        <span className="text-green-700">Open: {row.open_shift.opened_by} since {time(row.open_shift.opened_at)}</span>
      ) : row.is_active === false ? (
        <span className="text-gray-400">Switched off</span>
      ) : (
        <span className="text-gray-500">Closed</span>
      ),
  },
  { key: "display_order", label: "DISPLAY ORDER" },
  {
    key: "createdDate",
    label: "CREATED DATE",
    render: (row) => <span>{row.createdDate ? new Date(row.createdDate).toLocaleDateString() : ""}</span>,
  },
];

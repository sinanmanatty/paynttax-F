import { useLanguage } from "../../i18n";

type Props = {
  value?: string | null;
  styles?: Record<string, string>;
};

const defaultStyles: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  billed: "bg-slate-100 text-slate-700 ring-slate-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
  cleared: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  matured: "bg-blue-50 text-blue-700 ring-blue-200",
  merged: "bg-slate-100 text-slate-700 ring-slate-200",
  new: "bg-sky-50 text-sky-700 ring-sky-200",
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  pdc: "bg-purple-50 text-purple-700 ring-purple-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  preparing: "bg-sky-50 text-sky-700 ring-sky-200",
  ready: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  served: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

function formatStatus(value: string) {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export default function ReportStatusBadge({ value, styles = {} }: Props) {
  const { t } = useLanguage();
  const status = value || "-";
  const statusKey = normalize(status);
  const style =
    styles[statusKey] ||
    defaultStyles[statusKey] ||
    "bg-slate-50 text-slate-700 ring-slate-200";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${style}`}
    >
      {t(formatStatus(status))}
    </span>
  );
}

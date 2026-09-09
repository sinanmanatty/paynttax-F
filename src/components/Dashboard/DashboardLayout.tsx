// components/Dashboard/DashboardLayout.tsx
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../i18n";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Clock3,
  CreditCard,
  FileText,
  PackageSearch,
  Receipt,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useAuthStore } from "../../store/authStore";
import Layout from "../layout/Layout";
import DashboardActions from "./DashboardActions";
import DashboardOverview from "./DashboardOverview";
import DashboardTable from "./DashboardTable";
import StatsCards from "./StatsCards";
import { type DashboardRoleConfig } from "../../config/dashboardConfig";
import { hasPermission } from "../../utils/permissionAliases";
import {
  getAdminDashboard,
  getDashboardTrend,
  getUserDashboard,
  type AdminDashboardData,
  type DashboardTrendPoint,
  type DashboardTrendRange,
  type UserDashboardData,
} from "../../services/dashboardService";

type Props = {
  config: DashboardRoleConfig;
  onAction?: (action: string) => void;
  hideChart?: boolean;
  hideActions?: boolean;
  variant?: "admin" | "user";
};

const toneClasses: Record<string, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-100",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  red: "bg-red-50 text-red-700 ring-red-100",
};

const severityClasses: Record<string, string> = {
  High: "bg-red-50 text-red-700",
  Medium: "bg-amber-50 text-amber-700",
  Low: "bg-slate-100 text-slate-600",
};

const trendRangeOptions: { value: DashboardTrendRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

const trendRangeDescriptions: Record<DashboardTrendRange, string> = {
  today: "Hourly totals for today, excluding cancelled documents.",
  week: "Daily totals for the last 7 days, excluding cancelled documents.",
  month: "Daily totals for the last 30 days, excluding cancelled documents.",
  year: "Monthly totals for the last 12 months, excluding cancelled documents.",
};

function money(value: number | undefined) {
  return (value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function compactMoney(value: number | undefined) {
  const amount = value ?? 0;
  if (amount >= 1000000) return `${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(0)}K`;
  return String(amount);
}

export default function DashboardLayout({
  config,
  onAction,
  hideChart = false,
  hideActions = false,
  variant = "admin",
}: Props) {
  const permissions = useAuthStore((state) => state.permissions);

  const permissionMap: Record<string, string> = {
    POS: "POS",
    Billing: "BILLING",
    Purchase: "PURCHASE",
    "Sales Return": "SALES_RETURN",
    "Purchase Return": "PURCHASE_RETURN",
    Users: "USERS",
    "Create Admin": "CREATE_ADMIN",
    "Create Company": "CREATE_COMPANY",
  };

  const filteredActions = permissions?.includes("ALL")
    ? config.actions
    : config.actions.filter((item: any) => {
        if (typeof item === "string") return true;
        const permission = permissionMap[item.title];
        return hasPermission(permissions, permission);
      });

  if (config.tableType !== "transaction") {
    return (
      <Layout>
        <div className="space-y-4">
          {!hideActions && (
            <DashboardActions actions={filteredActions} onClick={(action) => onAction?.(action)} />
          )}
          <StatsCards stats={config.stats} />
          <DashboardOverview title={config.overviewTitle} items={config.overviewItems} />
          <DashboardTable type={config.tableType} />
        </div>
      </Layout>
    );
  }

  if (variant === "user") {
    return (
      <Layout>
        <UserOperationsDashboard
          hideActions={hideActions}
          actions={filteredActions}
          onAction={onAction}
        />
      </Layout>
    );
  }

  return (
    <Layout>
      <AdminOperationsDashboard
        hideActions={hideActions}
        hideChart={hideChart}
        actions={filteredActions}
        onAction={onAction}
      />
    </Layout>
  );
}

function UserOperationsDashboard({
  hideActions,
  actions,
  onAction,
}: {
  hideActions: boolean;
  actions: any[];
  onAction?: (action: string) => void;
}) {
  const { t } = useLanguage();
  const permissions = useAuthStore((state) => state.permissions) ?? [];
  const canUse = (perm: string) => hasPermission(permissions, perm);
  const attentionRef = useRef<HTMLElement | null>(null);
  const [data, setData] = useState<UserDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    getUserDashboard()
      .then((res) => {
        if (!mounted) return;
        setData(res.data.data);
      })
      .catch(() => {
        if (!mounted) return;
        setError("Couldn't load your dashboard. Pull-to-refresh or check your connection.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const kpis = data
    ? [
        {
          label: "My Sales Today",
          value: money(data.kpis.mySales),
          helper: `${data.kpis.myBillCount} bill${data.kpis.myBillCount === 1 ? "" : "s"} created`,
          icon: Receipt,
          tone: "blue",
        },
        {
          label: "Open Invoices",
          value: String(data.kpis.openInvoiceCount),
          helper: "created by you",
          icon: Clock3,
          tone: data.kpis.openInvoiceCount > 0 ? "amber" : "green",
        },
        {
          label: "Pending Amount",
          value: money(data.kpis.pendingAmount),
          helper: "still owed on your invoices",
          icon: Clock3,
          tone: data.kpis.pendingAmount > 0 ? "amber" : "green",
        },
        {
          label: "Collected Today",
          value: money(data.kpis.collectedToday),
          helper: "received against your invoices",
          icon: Banknote,
          tone: "green",
        },
        {
          label: "Customers Today",
          value: String(data.kpis.customerCount),
          helper: "from your invoices",
          icon: Users,
          tone: "green",
        },
        {
          label: "Average Bill",
          value: money(data.kpis.averageBill),
          helper: "your invoices today",
          icon: ShoppingCart,
          tone: "blue",
        },
        {
          label: "Paid Today",
          value: String(data.kpis.paidInvoiceCount),
          helper: "your paid invoices",
          icon: CreditCard,
          tone: "green",
        },
        {
          label: "Alerts",
          value: String(data.alerts.length),
          helper: "items needing attention",
          icon: AlertTriangle,
          tone: data.alerts.length > 0 ? "red" : "green",
        },
      ]
    : [];

  const performanceSummary = data
    ? [
        {
          label: "This Week",
          value: money(data.periodSummary.weekSales),
          helper: "your 7-day sales",
          icon: CalendarDays,
          tone: "blue",
        },
        {
          label: "This Month",
          value: money(data.periodSummary.monthSales),
          helper: "your 30-day sales",
          icon: TrendingUp,
          tone: "green",
        },
        {
          label: "Top Customer",
          value: data.periodSummary.topCustomer.name,
          helper: `${data.periodSummary.topCustomer.billCount} bill${data.periodSummary.topCustomer.billCount === 1 ? "" : "s"} - ${money(data.periodSummary.topCustomer.amount)}`,
          icon: Users,
          tone: "amber",
        },
      ]
    : [];

  // Only show tiles for documents this user actually has permission to
  // create — otherwise a cashier with just POS/Billing access sees a wall
  // of "0"s for Quotations/Sales Orders/Sales Returns they can't open.
  const workSummary = data
    ? [
        { label: "Bills Created", value: data.kpis.myBillCount, icon: Receipt, color: "bg-blue-500", show: true },
        { label: "Quotations", value: data.kpis.quotationCount, icon: FileText, color: "bg-cyan-500", show: canUse("QUOTATION") },
        { label: "Sales Orders", value: data.kpis.salesOrderCount, icon: ShoppingCart, color: "bg-emerald-500", show: canUse("SALES_ORDER") },
        { label: "Sales Returns", value: data.kpis.salesReturnCount, icon: RotateCcw, color: "bg-amber-500", show: canUse("SALES_RETURN") },
      ].filter((item) => item.show)
    : [];

  const invoiceStatus = data
    ? [
        { label: "Draft", value: data.invoiceStatus.draft, color: "bg-slate-500", status: "draft" },
        { label: "Posted", value: data.invoiceStatus.posted, color: "bg-blue-500", status: "posted" },
        { label: "Paid Today", value: data.invoiceStatus.paidToday, color: "bg-emerald-500", status: "paid", date: "today" as const },
        { label: "Open", value: data.invoiceStatus.open, color: "bg-amber-500", status: "open" },
      ]
    : [];

  // Dashboard KPI cards are informational only — no cross-page navigation
  // from the dashboard (previously "Open Invoices" / "Pending Amount" /
  // "Paid Today" jumped to /billing/transaction-report; removed per
  // request). "Alerts" is kept — it scrolls within the same dashboard
  // page, it doesn't navigate away.
  const getKpiAction = (label: string) => {
    if (label === "Alerts") {
      return () => attentionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return undefined;
  };

  return (
    <div className="min-h-[calc(100vh-96px)] bg-slate-50 px-1 py-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">{t("My Dashboard")}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Your daily billing work, personal activity, and permitted shortcuts.
          </p>
        </div>

        {!hideActions && (
          <div className="flex flex-wrap gap-2">
            {actions.map((item: any) => {
              const title = typeof item === "string" ? item : item.title;
              const Icon = typeof item === "string" ? null : item.icon;
              // POS is the primary action for a Restaurant/Cafe tenant --
              // staff live in Kitchen/POS all shift, so it gets a bigger,
              // distinctly-colored button instead of blending into the
              // same-size Billing/Purchase/etc pill row.
              const isPos = title === "POS";
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() => onAction?.(title)}
                  className={
                    isPos
                      ? "inline-flex h-12 items-center gap-2 rounded-md bg-emerald-600 px-5 text-base font-bold text-white shadow-md hover:bg-emerald-700"
                      : "inline-flex h-9 items-center gap-2 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white shadow-sm hover:bg-[#003f98]"
                  }
                >
                  {Icon && <Icon size={isPos ? 20 : 15} />}
                  {title}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-3 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        {loading &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-26 animate-pulse rounded-md border border-slate-200 bg-white p-4 shadow-sm" />
          ))}
        {!loading &&
          kpis.map((item) => {
            const Icon = item.icon;
            const onClick = getKpiAction(item.label);
            const CardTag = onClick ? "button" : "section";
            return (
              <CardTag
                key={item.label}
                type={onClick ? "button" : undefined}
                onClick={onClick}
                className={`w-full rounded-md border border-slate-200 bg-white p-4 text-left shadow-sm ${
                  onClick ? "cursor-pointer transition hover:border-blue-200 hover:shadow-md" : ""
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-400">{t(item.label)}</p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">{item.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.helper}</p>
                  </div>
                  <span className={`rounded-md p-2 ring-1 ${toneClasses[item.tone]}`}>
                    <Icon size={18} />
                  </span>
                </div>
              </CardTag>
            );
          })}
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        {loading &&
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-29 animate-pulse rounded-md border border-slate-200 bg-white p-4 shadow-sm" />
          ))}
        {!loading &&
          performanceSummary.map((item) => {
            const Icon = item.icon;
            return (
              <section key={item.label} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase text-slate-400">{t(item.label)}</p>
                    <p className="mt-2 truncate text-xl font-bold text-slate-950">{item.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.helper}</p>
                  </div>
                  <span className={`shrink-0 rounded-md p-2 ring-1 ${toneClasses[item.tone]}`}>
                    <Icon size={18} />
                  </span>
                </div>
              </section>
            );
          })}
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[0.9fr_0.7fr_1.1fr]">
        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">{t("My Work Summary")}</h2>
          <p className="mt-1 text-xs text-slate-500">Documents you handled today.</p>

          {loading ? (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-21.5 animate-pulse rounded-md border border-slate-100" />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {workSummary.map((item) => {
                const Icon = item.icon;
                return (
                <div key={item.label} className="rounded-md border border-slate-100 bg-slate-50 p-3">
                  <div className="mb-4 flex items-center justify-between">
                    <div className={`h-1.5 w-12 rounded-full ${item.color}`} />
                    <Icon size={17} className="text-slate-400" />
                  </div>
                  <p className="text-2xl font-bold text-slate-950">{item.value}</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{t(item.label)}</p>
                </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">{t("Invoice Status")}</h2>
          <p className="mt-1 text-xs text-slate-500">Your invoices that still need progress.</p>

          {loading ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-md border border-slate-100" />
              ))}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {invoiceStatus.map((item) => (
                <div
                  key={item.label}
                  className="flex w-full items-center justify-between rounded-md border border-slate-100 px-3 py-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                    <span className="text-sm font-semibold text-slate-600">{t(item.label)}</span>
                  </div>
                  <span className="text-base font-bold text-slate-950">{item.value}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">{t("My Recent Activity")}</h2>
          {loading ? (
            <div className="mt-3 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-md border border-slate-100" />
              ))}
            </div>
          ) : data && data.recentActivity.length > 0 ? (
            <div className="mt-3 overflow-hidden rounded-md border border-slate-200">
              <table className="w-full text-sm">
                <tbody>
                  {data.recentActivity.map((item, idx) => (
                    <tr key={`${item.time}-${item.title}-${idx}`} className="border-b border-slate-100 last:border-b-0">
                      <td className="w-28 px-3 py-3 text-xs font-semibold text-slate-400">{item.time}</td>
                      <td className="px-3 py-3 font-medium text-slate-800">{item.title}</td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-950">{money(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 rounded-md border border-slate-100 px-3 py-4 text-center text-sm text-slate-400">
              No personal activity yet today.
            </p>
          )}
        </section>
      </div>

      <section ref={attentionRef} className="mt-3 rounded-md border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle size={18} className="text-amber-600" />
          <h2 className="text-base font-semibold text-slate-950">{t("Attention")}</h2>
        </div>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-md border border-slate-100" />
            ))}
          </div>
        ) : data && data.alerts.length > 0 ? (
          <div className="grid gap-2 md:grid-cols-2">
            {data.alerts.map((item) => (
              <div key={item.title} className="flex items-center justify-between gap-3 rounded-md border border-slate-100 px-3 py-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.detail}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${severityClasses[item.severity] ?? "bg-slate-100 text-slate-600"}`}>
                  {item.severity}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md border border-slate-100 px-3 py-4 text-center text-sm text-slate-400">
            Nothing needs your attention right now.
          </p>
        )}
      </section>
    </div>
  );
}

function AdminOperationsDashboard({
  hideActions,
  hideChart,
  actions,
  onAction,
}: {
  hideActions: boolean;
  hideChart: boolean;
  actions: any[];
  onAction?: (action: string) => void;
}) {
  const { t } = useLanguage();
  const attentionRef = useRef<HTMLElement | null>(null);
  const chartColors = {
    grid: "#E2E8F0",
    axisTick: "#64748B",
    axisTickMuted: "#94A3B8",
    tooltipBg: "#FFFFFF",
    tooltipBorder: "#E2E8F0",
    tooltipText: "#0F172A",
    legendText: "#334155",
    gaugeTrack: "#F1F5F9",
    barLabel: "#475569",
  };

  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trendRange, setTrendRange] = useState<DashboardTrendRange>("week");
  const [trendData, setTrendData] = useState<DashboardTrendPoint[] | null>(null);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    getAdminDashboard()
      .then((res) => {
        if (!mounted) return;
        setData(res.data.data);
        // Seed the trend chart from the initial full-dashboard fetch (which
        // is always "week") so switching ranges later doesn't need a refetch
        // of everything just to show the first chart.
        setTrendData(res.data.data.salesTrend);
      })
      .catch(() => {
        if (!mounted) return;
        setError("Couldn't load dashboard data. Pull-to-refresh or check your connection.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Re-fetch only the trend chart when the range changes. Skips the very
  // first run — the initial "week" data already arrived with the main
  // dashboard fetch above, so this effect only fires on actual user changes.
  const trendMounted = useRef(false);
  useEffect(() => {
    if (!trendMounted.current) {
      trendMounted.current = true;
      return;
    }

    let mounted = true;
    setTrendLoading(true);
    setTrendError(null);

    getDashboardTrend(trendRange)
      .then((res) => {
        if (!mounted) return;
        setTrendData(res.data.data.trend);
      })
      .catch(() => {
        if (!mounted) return;
        setTrendError("Couldn't load this range. Try again.");
      })
      .finally(() => {
        if (mounted) setTrendLoading(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trendRange]);

  const kpis = data
    ? [
        {
          label: "Today Sales",
          value: money(data.kpis.todaySales),
          helper: `${data.kpis.todayBillCount} bill${data.kpis.todayBillCount === 1 ? "" : "s"}`,
          icon: Receipt,
          tone: "blue",
        },
        {
          label: "Collection",
          value: money(data.kpis.todayCollection),
          helper: "Cash + Bank today",
          icon: Banknote,
          tone: "green",
        },
        {
          label: "Pending Dues",
          value: money(data.kpis.pendingDues),
          helper: `${data.kpis.pendingInvoiceCount} open invoice${data.kpis.pendingInvoiceCount === 1 ? "" : "s"}`,
          icon: Clock3,
          tone: "amber",
        },
        {
          label: "Low Stock",
          value: String(data.kpis.lowStockCount),
          helper: "needs reorder",
          icon: PackageSearch,
          tone: data.kpis.lowStockCount > 0 ? "red" : "green",
        },
      ]
    : [];

  const collections = data
    ? [
        { label: "Cash", value: money(data.cashFlow.cash), icon: Banknote },
        { label: "Bank", value: money(data.cashFlow.bank), icon: CreditCard },
        { label: "UPI/Card", value: money(data.cashFlow.upiCard), icon: ShoppingCart },
      ]
    : [];

  const workQueue = data
    ? [
        { label: "Pending Invoices", value: String(data.kpis.pendingInvoiceCount), color: "bg-amber-500" },
        { label: "Low Stock Items", value: String(data.kpis.lowStockCount), color: "bg-red-500" },
        { label: "Today Payments", value: money(data.cashFlow.payments), color: "bg-blue-500" },
        { label: "Alerts", value: String(data.alerts.length), color: "bg-slate-500", action: () => attentionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) },
      ]
    : [];

  // Dashboard KPI cards are informational only — no cross-page navigation
  // from the dashboard (previously "Pending Dues" jumped to
  // /billing/transaction-report; removed per request).
  const getAdminKpiAction = (_label: string) => {
    return undefined;
  };

  // "Collection" (todayCollection) and "Receipts" (cashFlow.receipts) are the
  // same underlying figure from the backend — showing both as separate bars
  // produced two identical bars. Kept to 3 distinct, non-redundant values.
  const movementChart = data
    ? [
        { name: "Sales", amount: data.kpis.todaySales, fill: "#0146AD" },
        { name: "Receipts", amount: data.cashFlow.receipts, fill: "#059669" },
        { name: "Payments", amount: data.cashFlow.payments, fill: "#EF4444" },
      ]
    : [];

  // Collection Rate — how much of today's billed sales has actually been
  // collected as cash today. Not clamped in the label (can exceed 100% when
  // receipts include payments against older invoices), but clamped for the
  // gauge's visual fill so the arc never overdraws.
  const collectionRatePct = data && data.kpis.todaySales > 0
    ? Math.round((data.cashFlow.receipts / data.kpis.todaySales) * 100)
    : 0;
  const collectionGaugeData = [
    { name: "rate", value: Math.min(100, Math.max(0, collectionRatePct)), fill: "#0146AD" },
  ];

  const collectionTotal = data
    ? Math.max(1, data.cashFlow.cash + data.cashFlow.bank + data.cashFlow.upiCard)
    : 1;

  const collectionSplit = data
    ? [
        { label: "Cash", value: data.cashFlow.cash, color: "bg-emerald-500" },
        { label: "Bank", value: data.cashFlow.bank, color: "bg-blue-500" },
        { label: "UPI/Card", value: data.cashFlow.upiCard, color: "bg-violet-500" },
      ]
    : [];

  return (
    <div className="min-h-[calc(100vh-96px)] bg-slate-50 px-1 py-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-950">{t("Operations Dashboard")}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Today&apos;s billing, stock, and cash flow, live from your data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!hideActions && (
            <div className="flex flex-wrap gap-2">
              {actions.slice(0, 5).map((item: any) => {
                const title = typeof item === "string" ? item : item.title;
                const Icon = typeof item === "string" ? null : item.icon;
                const isPos = title === "POS";
                return (
                  <button
                    key={title}
                    type="button"
                    onClick={() => onAction?.(title)}
                    className={
                      isPos
                        ? "inline-flex h-12 items-center gap-2 rounded-md bg-emerald-600 px-5 text-base font-bold text-white shadow-md hover:bg-emerald-700"
                        : "inline-flex h-9 items-center gap-2 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white shadow-sm hover:bg-[#003f98]"
                    }
                  >
                    {Icon && <Icon size={isPos ? 20 : 15} />}
                    {title}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {loading &&
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-26 animate-pulse rounded-md border border-slate-200 bg-white p-4 shadow-sm" />
          ))}
        {!loading &&
          kpis.map((item) => {
            const Icon = item.icon;
            const onClick = getAdminKpiAction(item.label);
            const CardTag = onClick ? "button" : "section";
            return (
              <CardTag
                key={item.label}
                type={onClick ? "button" : undefined}
                onClick={onClick}
                className={`w-full rounded-md border border-slate-200 bg-white p-4 text-left shadow-sm ${
                  onClick ? "cursor-pointer transition hover:border-blue-200 hover:shadow-md" : ""
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-400">{t(item.label)}</p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">{item.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.helper}</p>
                  </div>
                  <span className={`rounded-md p-2 ring-1 ${toneClasses[item.tone]}`}>
                    <Icon size={18} />
                  </span>
                </div>
              </CardTag>
            );
          })}
      </div>

      {!hideChart && (
        <div className="mt-3">
          <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-950">{t("Sales vs Purchase")}</h2>
                <p className="text-xs text-slate-500">{trendRangeDescriptions[trendRange]}</p>
              </div>

              <div className="flex gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
                {trendRangeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTrendRange(option.value)}
                    className={`rounded px-3 py-1 text-xs font-semibold transition-colors ${
                      trendRange === option.value
                        ? "bg-[#0146AD] text-white shadow-sm"
                        : "text-slate-500 hover:bg-white hover:text-slate-700"
                    }`}
                  >
                    {t(option.label)}
                  </button>
                ))}
              </div>
            </div>

            {trendError && (
              <p className="mb-3 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                {trendError}
              </p>
            )}

            {loading || trendLoading ? (
              <div className="h-65 animate-pulse rounded-md border border-slate-100 bg-slate-50" />
            ) : trendData && trendData.length > 0 ? (
              <div className="h-65">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0146AD" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0146AD" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="purchaseGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: chartColors.axisTick, fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={compactMoney} tick={{ fill: chartColors.axisTickMuted, fontSize: 12 }} />
                    <Tooltip
                      formatter={(value: any) => money(Number(value))}
                      contentStyle={{
                        borderRadius: 8,
                        background: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        color: chartColors.tooltipText,
                        boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
                      }}
                      labelStyle={{ color: chartColors.tooltipText }}
                      itemStyle={{ color: chartColors.tooltipText }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: chartColors.legendText }} />
                    <Area type="monotone" dataKey="sales" name="Sales" stroke="#0146AD" strokeWidth={2} fill="url(#salesGradient)" />
                    <Area type="monotone" dataKey="purchase" name="Purchase" stroke="#F59E0B" strokeWidth={2} fill="url(#purchaseGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="flex h-65 items-center justify-center rounded-md border border-slate-100 text-sm text-slate-400">
                No sales or purchase activity in this period.
              </p>
            )}
          </section>
        </div>
      )}

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.6fr_0.7fr]">
        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-950">{t("Business Movement")}</h2>
              <p className="text-xs text-slate-500">Today&apos;s sales billed vs. cash received and paid out.</p>
            </div>
            {data && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {data.kpis.todayBillCount} bill{data.kpis.todayBillCount === 1 ? "" : "s"} today
              </span>
            )}
          </div>

          {loading ? (
            <div className="h-[300px] animate-pulse rounded-md border border-slate-100 bg-slate-50" />
          ) : !data ? (
            <p className="flex h-[300px] items-center justify-center rounded-md border border-slate-100 text-sm text-slate-400">
              {error || t("Couldn't load dashboard data.")}
            </p>
          ) : (
            <div>
              <div className="h-62.5">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={movementChart} margin={{ top: 24, right: 8, left: -18, bottom: 0 }} barCategoryGap="40%">
                    <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: chartColors.axisTick, fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={compactMoney} tick={{ fill: chartColors.axisTickMuted, fontSize: 12 }} />
                    <Tooltip
                      cursor={{ fill: "#F8FAFC" }}
                      formatter={(value: any) => money(Number(value))}
                      contentStyle={{
                        borderRadius: 8,
                        background: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        color: chartColors.tooltipText,
                        boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
                      }}
                      labelStyle={{ color: chartColors.tooltipText }}
                      itemStyle={{ color: chartColors.tooltipText }}
                    />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={64}>
                      <LabelList
                        dataKey="amount"
                        position="top"
                        formatter={(value: unknown) => money(Number(value))}
                        style={{ fill: chartColors.barLabel, fontSize: 11, fontWeight: 600 }}
                      />
                      {movementChart.map((item) => (
                        <Cell key={item.name} fill={item.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex w-full items-center justify-between rounded-md border border-amber-100 bg-amber-50 px-4 py-3 text-left">
                <div>
                  <p className="text-xs font-semibold uppercase text-amber-700">{t("Pending Dues")}</p>
                  <p className="text-xs text-amber-700/80">Kept separate so today&apos;s movement stays readable.</p>
                </div>
                <p className="text-lg font-bold text-amber-700">{money(data.kpis.pendingDues)}</p>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">{t("Collection Mix")}</h2>
          <p className="mt-1 text-xs text-slate-500">How today&apos;s collection is split.</p>

          {loading ? (
            <div className="mt-4 h-35 animate-pulse rounded-md bg-slate-50" />
          ) : (
            <div className="relative mt-1 h-35">
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  data={collectionGaugeData}
                  innerRadius="72%"
                  outerRadius="100%"
                  startAngle={90}
                  endAngle={-270}
                  barSize={12}
                >
                  <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                  <RadialBar background={{ fill: chartColors.gaugeTrack }} dataKey="value" cornerRadius={8} />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-2xl font-bold text-slate-950">{collectionRatePct}%</p>
                <p className="text-[11px] font-medium text-slate-400">Collected vs Billed</p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="mt-5 space-y-5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-md bg-slate-50" />
              ))}
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {collectionSplit.map((item) => {
                const percent = Math.round((item.value / collectionTotal) * 100);
                return (
                  <div key={item.label}>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-slate-700">{t(item.label)}</span>
                      <span className="text-sm font-bold text-slate-950">{money(item.value)}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${item.color}`} style={{ width: `${percent}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{percent}% of today&apos;s collection</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">{t("Cash Flow")}</h2>
              <p className="text-xs text-slate-500">Collection and outgoing movement for today.</p>
            </div>
            {data && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  data.cashFlow.net >= 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                Net {data.cashFlow.net >= 0 ? "+" : ""}
                {money(data.cashFlow.net)}
              </span>
            )}
          </div>

          {loading ? (
            <div className="grid gap-3 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-md border border-slate-100 bg-slate-50" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {collections.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-md border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="text-xs font-semibold uppercase">{t(item.label)}</span>
                      <Icon size={16} />
                    </div>
                    <p className="mt-3 text-lg font-bold text-slate-950">{item.value}</p>
                  </div>
                );
              })}
            </div>
          )}

          {data && (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <MovementCard icon={ArrowUpRight} title={t("Receipts")} value={money(data.cashFlow.receipts)} tone="text-emerald-700" />
              <MovementCard icon={ArrowDownRight} title={t("Payments")} value={money(data.cashFlow.payments)} tone="text-red-700" />
            </div>
          )}
        </section>

        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-950">{t("Work Queue")}</h2>
            <p className="text-xs text-slate-500">Items that need attention before closing the day.</p>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-21.5 animate-pulse rounded-md border border-slate-100" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {workQueue.map((item) => {
                const QueueTag = item.action ? "button" : "div";
                return (
                <QueueTag
                  key={item.label}
                  type={item.action ? "button" : undefined}
                  onClick={item.action}
                  className={`rounded-md border border-slate-100 p-3 text-left ${
                    item.action ? "cursor-pointer transition hover:border-blue-200 hover:bg-blue-50" : ""
                  }`}
                >
                  <div className={`mb-3 h-1.5 w-12 rounded-full ${item.color}`} />
                  <p className="text-2xl font-bold text-slate-950">{item.value}</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{t(item.label)}</p>
                </QueueTag>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[0.85fr_1.15fr]">
        <section ref={attentionRef} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-600" />
            <h2 className="text-base font-semibold text-slate-950">{t("Attention")}</h2>
          </div>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-md border border-slate-100" />
              ))}
            </div>
          ) : data && data.alerts.length > 0 ? (
            <div className="space-y-2">
              {data.alerts.map((item) => (
                <div key={item.title} className="flex items-center justify-between gap-3 rounded-md border border-slate-100 px-3 py-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.detail}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${severityClasses[item.severity] ?? "bg-slate-100 text-slate-600"}`}>
                    {item.severity}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-md border border-slate-100 px-3 py-4 text-center text-sm text-slate-400">
              Nothing needs your attention right now.
            </p>
          )}
        </section>

        <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">{t("Recent Activity")}</h2>
          {loading ? (
            <div className="mt-3 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-md border border-slate-100" />
              ))}
            </div>
          ) : data && data.recentActivity.length > 0 ? (
            <div className="mt-3 overflow-hidden rounded-md border border-slate-200">
              <table className="w-full text-sm">
                <tbody>
                  {data.recentActivity.map((item, idx) => (
                    <tr key={`${item.time}-${item.title}-${idx}`} className="border-b border-slate-100 last:border-b-0">
                      <td className="w-28 px-3 py-3 text-xs font-semibold text-slate-400">{item.time}</td>
                      <td className="px-3 py-3 font-medium text-slate-800">{item.title}</td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-950">{money(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 rounded-md border border-slate-100 px-3 py-4 text-center text-sm text-slate-400">
              No activity yet today.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function MovementCard({
  icon: Icon,
  title,
  value,
  tone,
}: {
  icon: typeof ArrowUpRight;
  title: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border border-slate-100 px-3 py-3">
      <div>
        <p className="text-xs font-semibold uppercase text-slate-400">{title}</p>
        <p className="mt-1 text-lg font-bold text-slate-950">{value}</p>
      </div>
      <Icon size={20} className={tone} />
    </div>
  );
}

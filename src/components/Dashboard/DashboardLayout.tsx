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
  type TooltipValueType,
} from "recharts";

import { useAuthStore } from "../../store/authStore";
import Layout from "../layout/Layout";
// @ts-expect-error Existing JavaScript selector has no TypeScript declaration.
import AdminBranchSelector from "./AdminBranchSelector.jsx";
// @ts-expect-error Existing JavaScript branch store has no TypeScript declaration.
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore.js";
import DashboardActions from "./DashboardActions";
import DashboardOverview from "./DashboardOverview";
import DashboardTable from "./DashboardTable";
import StatsCards from "./StatsCards";
import DashboardShortcutsRow from "./DashboardShortcutsRow";
import AdminFinancialPosition from "./AdminFinancialPosition";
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
import {
  getPurchaseReturnReport,
  getSalesReturnReport,
} from "../../services/reports/reportsService";
import { numberLocale } from "../../utils/currency";
import { moneyDigits, roundNearest } from "../../utils/money";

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
  return (value ?? 0).toLocaleString(numberLocale(), moneyDigits());
}

function compactMoney(value: number | undefined) {
  const amount = value ?? 0;
  if (amount >= 1000000) return `${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `${Number((amount / 1000).toFixed(1))}K`;
  return String(amount);
}

function getRangeDateBounds(range: DashboardTrendRange) {
  const now = new Date();
  const format = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const toDate = format(now);

  if (range === "today") {
    return { fromDate: toDate, toDate };
  }
  if (range === "week") {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    return { fromDate: format(d), toDate };
  }
  if (range === "month") {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    return { fromDate: format(d), toDate };
  }
  // year: 365 days ago
  const d = new Date(now);
  d.setFullYear(d.getFullYear() - 1);
  return { fromDate: format(d), toDate };
}

interface EnrichedTrendPoint extends DashboardTrendPoint {
  grossPurchase?: number;
  purchaseReturn?: number;
  netPurchase?: number;
  grossSales?: number;
  salesReturn?: number;
  netSales?: number;
}

interface DashboardReturnRow {
  purchaseReturnDate?: string;
  salesReturnDate?: string;
  netAmount?: number | string;
  netValue?: number | string;
  createdTime?: string;
}

function mergePointsWithReturns(
  points: DashboardTrendPoint[],
  returns: DashboardReturnRow[],
  range: DashboardTrendRange,
  type: "purchase" | "sales"
): EnrichedTrendPoint[] {
  const returnTotalsByBucket: Record<string, number> = {};

  for (const r of returns) {
    const rawDate = type === "purchase" ? r.purchaseReturnDate : r.salesReturnDate;
    const amount = Number(r.netAmount ?? r.netValue ?? 0);
    if (!rawDate || isNaN(amount) || amount <= 0) continue;

    if (range === "year") {
      const bucket = String(rawDate).slice(0, 7);
      returnTotalsByBucket[bucket] = (returnTotalsByBucket[bucket] || 0) + amount;
    } else if (range === "today") {
      let bucket = "today";
      if (r.createdTime && r.createdTime !== "-") {
        const match = String(r.createdTime).match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (match) {
          let hour = parseInt(match[1], 10);
          const isPm = match[3].toUpperCase() === "PM";
          if (isPm && hour < 12) hour += 12;
          if (!isPm && hour === 12) hour = 0;
          bucket = `hour-${hour}`;
        }
      }
      returnTotalsByBucket[bucket] = (returnTotalsByBucket[bucket] || 0) + amount;
    } else {
      const bucket = String(rawDate).slice(0, 10);
      returnTotalsByBucket[bucket] = (returnTotalsByBucket[bucket] || 0) + amount;
    }
  }

  const hasHourlyBuckets = Object.keys(returnTotalsByBucket).some((k) => k.startsWith("hour-"));
  const fallbackTodayTotal = returnTotalsByBucket["today"] || 0;

  return points.map((p, idx) => {
    let returnAmount = 0;
    if (range === "year") {
      const bucket = (p.date || "").slice(0, 7);
      returnAmount = returnTotalsByBucket[bucket] || 0;
    } else if (range === "today") {
      if (hasHourlyBuckets) {
        const hour = new Date(p.date).getUTCHours();
        returnAmount = returnTotalsByBucket[`hour-${hour}`] || 0;
      } else if (idx === points.length - 1) {
        returnAmount = fallbackTodayTotal;
      }
    } else {
      const bucket = (p.date || "").slice(0, 10);
      returnAmount = returnTotalsByBucket[bucket] || 0;
    }

    if (type === "purchase") {
      const gross = Number(p.purchase || 0);
      const returns = roundNearest(returnAmount);
      const net = Math.max(0, roundNearest(gross - returns));
      return {
        ...p,
        grossPurchase: gross,
        purchaseReturn: returns,
        netPurchase: net,
      };
    } else {
      const gross = Number(p.sales || 0);
      const returns = roundNearest(returnAmount);
      const net = Math.max(0, roundNearest(gross - returns));
      return {
        ...p,
        grossSales: gross,
        salesReturn: returns,
        netSales: net,
      };
    }
  });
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
    Sales: "BILLING",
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
    : config.actions.filter((item) => {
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
  onAction,
}: {
  hideActions: boolean;
  actions: DashboardRoleConfig["actions"];
  onAction?: (action: string) => void;
}) {
  const { t } = useLanguage();
  const permissions = useAuthStore((state) => state.permissions) ?? [];
  const canUse = (perm: string) => hasPermission(permissions, perm);
  // Cards follow the user's job: a purchase clerk or an accountant who bills nothing sees their own work, not a
  // row of sales figures that are always 0.
  const sells = ["POS", "BILLING", "SERVICE_INVOICE", "QUOTATION", "SALES_ORDER", "SALES_RETURN"].some(canUse);
  const buys = ["PURCHASE", "PURCHASE_RETURN", "PURCHASE_ORDER"].some(canUse);
  const handlesMoney = ["RECEIPT", "PAYMENT"].some(canUse);
  const attentionRef = useRef<HTMLElement | null>(null);
  const [data, setData] = useState<UserDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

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

  const work = data?.work;
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const workCards = work
    ? [
        ...(buys
          ? [
              {
                label: "My Purchases Today",
                value: money(work.purchaseTotal),
                helper: `${plural(work.purchaseCount, "purchase")} saved by you`,
                icon: ShoppingCart,
                tone: "blue",
              },
              {
                label: "Purchase Returns Today",
                value: money(work.purchaseReturnTotal),
                helper: `${plural(work.purchaseReturnCount, "return")} saved by you`,
                icon: RotateCcw,
                tone: work.purchaseReturnCount > 0 ? "amber" : "green",
              },
            ]
          : []),
        ...(handlesMoney
          ? [
              {
                label: "Receipts Today",
                value: money(work.receiptTotal),
                helper: `${plural(work.receiptCount, "receipt")} entered by you`,
                icon: Banknote,
                tone: "green",
              },
              {
                label: "Payments Today",
                value: money(work.paymentTotal),
                helper: `${plural(work.paymentCount, "payment")} entered by you`,
                icon: CreditCard,
                tone: "blue",
              },
            ]
          : []),
      ]
    : [];

  const salesCards = data && (sells || (!buys && !handlesMoney))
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
      ]
    : [];

  const kpis = data
    ? [
        ...salesCards,
        ...workCards,
        {
          label: "Alerts",
          value: String(data.alerts.length),
          helper: "items needing attention",
          icon: AlertTriangle,
          tone: data.alerts.length > 0 ? "red" : "green",
        },
      ]
    : [];

  const performanceSummary = data && salesCards.length > 0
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
        { label: "Bills Created", value: data.kpis.myBillCount, icon: Receipt, color: "bg-blue-500", show: salesCards.length > 0 },
        { label: "Purchases", value: work?.purchaseCount ?? 0, icon: ShoppingCart, color: "bg-indigo-500", show: buys && Boolean(work) },
        { label: "Purchase Returns", value: work?.purchaseReturnCount ?? 0, icon: RotateCcw, color: "bg-orange-500", show: canUse("PURCHASE_RETURN") && Boolean(work) },
        { label: "Receipts", value: work?.receiptCount ?? 0, icon: Banknote, color: "bg-emerald-500", show: canUse("RECEIPT") && Boolean(work) },
        { label: "Payments", value: work?.paymentCount ?? 0, icon: CreditCard, color: "bg-sky-500", show: canUse("PAYMENT") && Boolean(work) },
        { label: "Quotations", value: data.kpis.quotationCount, icon: FileText, color: "bg-cyan-500", show: canUse("QUOTATION") },
        { label: "Sales Orders", value: data.kpis.salesOrderCount, icon: ShoppingCart, color: "bg-emerald-500", show: canUse("SALES_ORDER") },
        { label: "Sales Returns", value: data.kpis.salesReturnCount, icon: RotateCcw, color: "bg-amber-500", show: canUse("SALES_RETURN") },
      ].filter((item) => item.show)
    : [];

  // Someone who bills nothing has no invoices to follow (loading: keep the panel so the page does not jump).
  const showInvoiceStatus = loading || salesCards.length > 0;
  const invoiceStatus = data
    ? [
        { label: "Draft", value: data.invoiceStatus.draft, color: "bg-slate-500", status: "draft" },
        { label: "Posted", value: data.invoiceStatus.posted, color: "bg-blue-500", status: "posted" },
        { label: "Paid Today", value: data.invoiceStatus.paidToday, color: "bg-emerald-500", status: "paid", date: "today" as const },
        { label: "Open", value: data.invoiceStatus.open, color: "bg-amber-500", status: "open" },
      ]
    : [];

  return (
    <div className="min-h-[calc(100vh-96px)] bg-slate-50 px-1 py-2">
      {!hideActions && (
        <DashboardShortcutsRow onAction={onAction} />
      )}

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
            const isClickable = item.label === "Alerts";
            const CardTag = isClickable ? "button" : "section";
            return (
              <CardTag
                key={item.label}
                type={isClickable ? "button" : undefined}
                onClick={
                  isClickable
                    ? () =>
                        attentionRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        })
                    : undefined
                }
                className={`w-full rounded-md border border-slate-200 bg-white p-4 text-left shadow-sm ${
                  isClickable ? "cursor-pointer transition hover:border-blue-200 hover:shadow-md" : ""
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

      <div className={`mt-3 grid gap-3 ${showInvoiceStatus ? "xl:grid-cols-[0.9fr_0.7fr_1.1fr]" : "xl:grid-cols-2"}`}>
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

        {showInvoiceStatus && (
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
        )}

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
  onAction,
}: {
  hideActions: boolean;
  hideChart: boolean;
  actions: DashboardRoleConfig["actions"];
  onAction?: (action: string) => void;
}) {
  const { t } = useLanguage();
  const tenantId = useAuthStore((state) => state.userId);
  const selectedScope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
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

  const [dashboardResult, setDashboardResult] = useState<{
    scope: number | "all" | null;
    data: AdminDashboardData;
  } | null>(null);
  const data = dashboardResult && dashboardResult.scope === selectedScope ? dashboardResult.data : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const trendCache = useRef<Record<string, DashboardTrendPoint[]>>({});

  const [purchaseRange, setPurchaseRange] = useState<DashboardTrendRange>("week");
  const [salesRange, setSalesRange] = useState<DashboardTrendRange>("week");

  const [purchaseTrendResult, setPurchaseTrendResult] = useState<{
    scope: number | "all" | null; range: DashboardTrendRange; data: EnrichedTrendPoint[];
  } | null>(null);
  const [salesTrendResult, setSalesTrendResult] = useState<{
    scope: number | "all" | null; range: DashboardTrendRange; data: EnrichedTrendPoint[];
  } | null>(null);
  const purchaseTrendData = purchaseTrendResult && purchaseTrendResult.scope === selectedScope && purchaseTrendResult.range === purchaseRange
    ? purchaseTrendResult.data : null;
  const salesTrendData = salesTrendResult && salesTrendResult.scope === selectedScope && salesTrendResult.range === salesRange
    ? salesTrendResult.data : null;

  const [purchaseTrendLoading, setPurchaseTrendLoading] = useState(false);
  const [salesTrendLoading, setSalesTrendLoading] = useState(false);

  const [purchaseTrendError, setPurchaseTrendError] = useState<string | null>(null);
  const [salesTrendError, setSalesTrendError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    setDashboardResult(null);
    trendCache.current = {};

    getAdminDashboard(selectedScope)
      .then((res) => {
        if (!mounted) return;
        setDashboardResult({ scope: selectedScope, data: res.data.data });
        if (res.data.data.salesTrend) {
          trendCache.current[`${selectedScope}:week`] = res.data.data.salesTrend;
          const { fromDate, toDate } = getRangeDateBounds("week");
          getPurchaseReturnReport({ from_date: fromDate, to_date: toDate }, selectedScope)
            .catch(() => [])
            .then((rows) => {
              if (mounted) {
                setPurchaseTrendResult({ scope: selectedScope, range: "week", data:
                  mergePointsWithReturns(
                    res.data.data.salesTrend,
                    Array.isArray(rows) ? rows : [],
                    "week",
                    "purchase"
                  )
                });
              }
            });

          getSalesReturnReport({ from_date: fromDate, to_date: toDate }, selectedScope)
            .catch(() => [])
            .then((rows) => {
              if (mounted) {
                setSalesTrendResult({ scope: selectedScope, range: "week", data:
                  mergePointsWithReturns(
                    res.data.data.salesTrend,
                    Array.isArray(rows) ? rows : [],
                    "week",
                    "sales"
                  )
                });
              }
            });
        }
      })
      .catch(() => {
        if (!mounted) return;
        setDashboardResult(null);
        setError("Couldn't load dashboard data. Pull-to-refresh or check your connection.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [selectedScope]);

  const purchaseRangeMounted = useRef(false);
  useEffect(() => {
    if (!purchaseRangeMounted.current) {
      purchaseRangeMounted.current = true;
      return;
    }

    let mounted = true;
    setPurchaseTrendLoading(true);
    setPurchaseTrendError(null);

    const load = async () => {
      try {
        const cacheKey = `${selectedScope}:${purchaseRange}`;
        let points = trendCache.current[cacheKey];
        if (!points) {
          const res = await getDashboardTrend(purchaseRange, selectedScope);
          points = res.data.data.trend || [];
          trendCache.current[cacheKey] = points;
        }
        const { fromDate, toDate } = getRangeDateBounds(purchaseRange);
        let returnRows: DashboardReturnRow[] = [];
        try {
          returnRows = await getPurchaseReturnReport({ from_date: fromDate, to_date: toDate }, selectedScope);
        } catch {
          returnRows = [];
        }
        if (mounted) {
          setPurchaseTrendResult({ scope: selectedScope, range: purchaseRange, data:
            mergePointsWithReturns(
              points,
              Array.isArray(returnRows) ? returnRows : [],
              purchaseRange,
              "purchase"
            )
          });
        }
      } catch {
        if (mounted) {
          setPurchaseTrendError("Couldn't load purchase trend. Try again.");
        }
      } finally {
        if (mounted) {
          setPurchaseTrendLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [purchaseRange, selectedScope]);

  const salesRangeMounted = useRef(false);
  useEffect(() => {
    if (!salesRangeMounted.current) {
      salesRangeMounted.current = true;
      return;
    }

    let mounted = true;
    setSalesTrendLoading(true);
    setSalesTrendError(null);

    const load = async () => {
      try {
        const cacheKey = `${selectedScope}:${salesRange}`;
        let points = trendCache.current[cacheKey];
        if (!points) {
          const res = await getDashboardTrend(salesRange, selectedScope);
          points = res.data.data.trend || [];
          trendCache.current[cacheKey] = points;
        }
        const { fromDate, toDate } = getRangeDateBounds(salesRange);
        let returnRows: DashboardReturnRow[] = [];
        try {
          returnRows = await getSalesReturnReport({ from_date: fromDate, to_date: toDate }, selectedScope);
        } catch {
          returnRows = [];
        }
        if (mounted) {
          setSalesTrendResult({ scope: selectedScope, range: salesRange, data:
            mergePointsWithReturns(
              points,
              Array.isArray(returnRows) ? returnRows : [],
              salesRange,
              "sales"
            )
          });
        }
      } catch {
        if (mounted) {
          setSalesTrendError("Couldn't load sales trend. Try again.");
        }
      } finally {
        if (mounted) {
          setSalesTrendLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [salesRange, selectedScope]);

  const purchaseTotals = (purchaseTrendData || []).reduce(
    (acc, p) => ({
      gross: acc.gross + (p.grossPurchase || 0),
      returns: acc.returns + (p.purchaseReturn || 0),
      net: acc.net + (p.netPurchase || 0),
    }),
    { gross: 0, returns: 0, net: 0 }
  );

  const salesTotals = (salesTrendData || []).reduce(
    (acc, p) => ({
      gross: acc.gross + (p.grossSales || 0),
      returns: acc.returns + (p.salesReturn || 0),
      net: acc.net + (p.netSales || 0),
    }),
    { gross: 0, returns: 0, net: 0 }
  );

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
          helper: "Cash + Bank today, less refunds",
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
          value: data.kpis.lowStockCount == null ? "Unavailable" : String(data.kpis.lowStockCount),
          helper: data.kpis.lowStockCount == null
            ? "branch warehouses not set up"
            : "needs reorder",
          icon: PackageSearch,
          tone: data.kpis.lowStockCount == null ? "amber" : data.kpis.lowStockCount > 0 ? "red" : "green",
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
        { label: "Low Stock Items", value: data.kpis.lowStockCount == null ? "Unavailable" : String(data.kpis.lowStockCount), color: "bg-red-500" },
        { label: "Today Payments", value: money(data.cashFlow.payments), color: "bg-blue-500" },
        { label: "Alerts", value: String(data.alerts.length), color: "bg-slate-500", action: () => attentionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) },
      ]
    : [];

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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 max-md:mb-2">
        <div className="max-md:hidden">
          <h1 className="text-xl font-semibold text-slate-950">{t("Branch scope")}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {selectedScope === "all"
              ? "All branches combined."
              : "Sales, purchases, collections, dues, KOT and low stock for the selected branch."}
            {data?.scope?.unavailableMetrics?.includes("lowStockCount")
              ? " Low stock is unavailable for this branch until its warehouses can be determined."
              : ""}
          </p>
        </div>

        <AdminBranchSelector phoneBar />
      </div>
      {!hideActions && <DashboardShortcutsRow onAction={onAction} />}

      {error && (
        <div className="mb-3 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {loading &&
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-26 animate-pulse rounded-lg border border-slate-200 bg-white p-5 shadow-sm" />
          ))}
        {!loading &&
          kpis.map((item) => {
            const Icon = item.icon;
            const onClick = undefined;
            const CardTag = onClick ? "button" : "section";
            return (
              <CardTag
                key={item.label}
                type={onClick ? "button" : undefined}
                onClick={onClick}
                className={`w-full rounded-lg border border-slate-200 bg-white p-5 text-left shadow-sm ${
                  onClick ? "cursor-pointer transition hover:border-blue-200 hover:shadow-md" : ""
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t(item.label)}</p>
                    <p className="mt-3 text-[28px] font-bold leading-none tracking-tight text-slate-950">{item.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.helper}</p>
                  </div>
                  <span className={`rounded-lg p-2.5 ring-1 ${toneClasses[item.tone]}`}>
                    <Icon size={20} />
                  </span>
                </div>
              </CardTag>
            );
          })}
      </div>

      {!hideChart && (
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {/* Chart 2: Sales Overview */}
          <section className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-950">{t("Sales Overview")}</h2>
                  <p className="text-xs text-slate-500">{trendRangeDescriptions[salesRange]}</p>
                </div>

                <div className="flex gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
                  {trendRangeOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSalesRange(option.value)}
                      className={`rounded px-3 py-1 text-xs font-semibold transition-colors ${
                        salesRange === option.value
                          ? "bg-[#0146AD] text-white shadow-sm"
                          : "text-slate-500 hover:bg-white hover:text-slate-700"
                      }`}
                    >
                      {t(option.label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sales Summary Metrics */}
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  Gross: {money(salesTotals.gross)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-50 px-2.5 py-1 font-medium text-orange-700">
                  <span className="h-2 w-2 rounded-full bg-[#EA580C]" />
                  Returns: {money(salesTotals.returns)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
                  Net: {money(salesTotals.net)}
                </span>
              </div>
            </div>

            {salesTrendError && (
              <p className="mb-3 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                {salesTrendError}
              </p>
            )}

            {loading || salesTrendLoading ? (
              <div className="h-[216px] animate-pulse rounded-md border border-slate-100 bg-slate-50" />
            ) : salesTrendData && salesTrendData.length > 0 && (salesTotals.gross !== 0 || salesTotals.returns !== 0) ? (
              <div className="h-[216px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesTrendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="grossSalesGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="salesReturnGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EA580C" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#EA580C" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: chartColors.axisTick, fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={compactMoney} tick={{ fill: chartColors.axisTickMuted, fontSize: 12 }} />
                    <Tooltip
                      formatter={(
                        value: TooltipValueType | undefined,
                        name: string | number | undefined
                      ) => [money(Number(value)), name]}
                      contentStyle={{
                        borderRadius: 8,
                        background: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        color: chartColors.tooltipText,
                        boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
                      }}
                      labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                      itemStyle={{ color: chartColors.tooltipText }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: chartColors.legendText }} />
                    <Area
                      type="monotone"
                      dataKey="grossSales"
                      name="Gross Sales"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="url(#grossSalesGradient)"
                    />
                    <Area
                      type="monotone"
                      dataKey="salesReturn"
                      name="Sales Returns"
                      stroke="#EA580C"
                      strokeWidth={2}
                      fill="url(#salesReturnGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : salesTrendError ? null : (
              <p className="flex h-[216px] items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/60 text-sm text-slate-400">
                No sales activity in this period.
              </p>
            )}
          </section>
          {/* Chart 1: Purchase Overview */}
          <section className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-950">{t("Purchase Overview")}</h2>
                  <p className="text-xs text-slate-500">{trendRangeDescriptions[purchaseRange]}</p>
                </div>

                <div className="flex gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
                  {trendRangeOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setPurchaseRange(option.value)}
                      className={`rounded px-3 py-1 text-xs font-semibold transition-colors ${
                        purchaseRange === option.value
                          ? "bg-[#0146AD] text-white shadow-sm"
                          : "text-slate-500 hover:bg-white hover:text-slate-700"
                      }`}
                    >
                      {t(option.label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Purchase Summary Metrics */}
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                  Gross: {money(purchaseTotals.gross)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
                  <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
                  Returns: {money(purchaseTotals.returns)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
                  Net: {money(purchaseTotals.net)}
                </span>
              </div>
            </div>

            {purchaseTrendError && (
              <p className="mb-3 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                {purchaseTrendError}
              </p>
            )}

            {loading || purchaseTrendLoading ? (
              <div className="h-[216px] animate-pulse rounded-md border border-slate-100 bg-slate-50" />
            ) : purchaseTrendData && purchaseTrendData.length > 0 && (purchaseTotals.gross !== 0 || purchaseTotals.returns !== 0) ? (
              <div className="h-[216px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={purchaseTrendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="grossPurchaseGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="purchaseReturnGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#E11D48" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#E11D48" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: chartColors.axisTick, fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={compactMoney} tick={{ fill: chartColors.axisTickMuted, fontSize: 12 }} />
                    <Tooltip
                      formatter={(
                        value: TooltipValueType | undefined,
                        name: string | number | undefined
                      ) => [money(Number(value)), name]}
                      contentStyle={{
                        borderRadius: 8,
                        background: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        color: chartColors.tooltipText,
                        boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
                      }}
                      labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                      itemStyle={{ color: chartColors.tooltipText }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: chartColors.legendText }} />
                    <Area
                      type="monotone"
                      dataKey="grossPurchase"
                      name="Gross Purchases"
                      stroke="#2563EB"
                      strokeWidth={2}
                      fill="url(#grossPurchaseGradient)"
                    />
                    <Area
                      type="monotone"
                      dataKey="purchaseReturn"
                      name="Purchase Returns"
                      stroke="#E11D48"
                      strokeWidth={2}
                      fill="url(#purchaseReturnGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : purchaseTrendError ? null : (
              <p className="flex h-[216px] items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/60 text-sm text-slate-400">
                No purchase activity in this period.
              </p>
            )}
          </section>

        </div>
      )}

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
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
            <div className="h-[190px] animate-pulse rounded-md border border-slate-100 bg-slate-50" />
          ) : !data ? (
            <p className="flex h-[190px] items-center justify-center rounded-md border border-slate-100 text-sm text-slate-400">
              {error || t("Couldn't load dashboard data.")}
            </p>
          ) : (
            <div>
              <div className="h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={movementChart} margin={{ top: 24, right: 8, left: -18, bottom: 0 }} barCategoryGap="40%">
                    <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: chartColors.axisTick, fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={compactMoney} tick={{ fill: chartColors.axisTickMuted, fontSize: 12 }} />
                    <Tooltip
                      cursor={{ fill: "#F8FAFC" }}
                      formatter={(value: TooltipValueType | undefined) => money(Number(value))}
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

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">{t("Collection Mix")}</h2>
          <p className="mt-1 text-xs text-slate-500">How today&apos;s collection is split.</p>

          {loading ? (
            <div className="mt-4 h-28 animate-pulse rounded-md bg-slate-50" />
          ) : (
            <div className="relative mt-1 h-28">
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
                <p className="text-xl font-bold text-slate-950">{collectionRatePct}%</p>
                <p className="text-[11px] font-medium text-slate-400">Collected vs Billed</p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="mt-4 space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-md bg-slate-50" />
              ))}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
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

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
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
                    <p className="mt-3 text-xl font-bold tracking-tight text-slate-950">{item.value}</p>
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

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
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

      <div className="mt-3 grid gap-3 lg:grid-cols-[0.9fr_1.1fr]">
        <section ref={attentionRef} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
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

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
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

      <AdminFinancialPosition />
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

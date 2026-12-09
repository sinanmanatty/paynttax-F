import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarClock,
  CircleDollarSign,
  ClipboardList,
  Globe2,
  Settings,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import { getAllAdmins } from "../../services/adminService";
import {
  getAllSuperAdmins,
  getSuperAdminReport,
} from "../../services/superAdminService";
import { useLanguage } from "../../i18n";
import {
  formatCurrencyTotals,
  mergeCurrencyTotals,
  type CurrencyTotals,
} from "../../utils/currencyTotals";

type AdminRecord = {
  id: number;
  admin_name?: string | null;
  company_name?: string | null;
  country?: string | null;
  allowed_users?: number | string | null;
  allowed_branches?: number | string | null;
  status?: string | null;
  expiry?: string | null;
};

type SuperAdminRecord = {
  id: number;
  full_name?: string | null;
  username?: string | null;
  country?: string | null;
  status?: string | null;
};

type CountryReportRow = {
  country: string;
  superUser: string;
  companies: number;
  admins: number;
  users: number;
  // Posted and paid invoices only, per currency. `revenue` is null when the
  // country bills in more than one currency.
  revenue: number | null;
  currency?: string | null;
  revenue_by_currency?: CurrencyTotals;
  status: string;
};

const unwrapList = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const toNumber = (value: number | string | null | undefined) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const daysUntil = (dateStr?: string | null) => {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

const quickActions = [
  {
    label: "Add Super Admin",
    icon: UserPlus,
    path: "/superAdmin",
    badgeKey: null,
  },
  {
    label: "Review Requests",
    icon: ClipboardList,
    path: "/adminRequests",
    badgeKey: "pending" as const,
  },
  {
    label: "Export Report",
    icon: BarChart3,
    path: "/A_reports",
    badgeKey: null,
  },
  {
    label: "Settings",
    icon: Settings,
    path: "/A_SettingsPage",
    badgeKey: null,
  },
];

export function AdministratorDashboard() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [superAdmins, setSuperAdmins] = useState<SuperAdminRecord[]>([]);
  const [countryReport, setCountryReport] = useState<CountryReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // P2-F01: which of the three sources failed. Their figures show "Not available"
  // instead of 0 / 0.00, which read like real numbers.
  const [failed, setFailed] = useState<{ admins: boolean; superAdmins: boolean; report: boolean }>({
    admins: false,
    superAdmins: false,
    report: false,
  });

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        // Each source loads on its own: one failure no longer blanks the others.
        const [adminsResult, superAdminsResult, reportResult] =
          await Promise.allSettled([
            getAllAdmins(),
            getAllSuperAdmins(),
            getSuperAdminReport(),
          ]);

        if (mounted) {
          const ok = (result: PromiseSettledResult<unknown>) => result.status === "fulfilled";
          const valueOf = (result: PromiseSettledResult<unknown>) =>
            result.status === "fulfilled" ? unwrapList(result.value) : [];
          setAdmins(valueOf(adminsResult));
          setSuperAdmins(valueOf(superAdminsResult));
          setCountryReport(valueOf(reportResult));
          setFailed({
            admins: !ok(adminsResult),
            superAdmins: !ok(superAdminsResult),
            report: !ok(reportResult),
          });
          const missing = [
            !ok(adminsResult) && "companies",
            !ok(superAdminsResult) && "super admins",
            !ok(reportResult) && "country report",
          ].filter(Boolean);
          setError(
            missing.length
              ? `Could not load ${missing.join(", ")}. Those figures are not shown; the rest is current.`
              : "",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  const activeCompanies = admins.filter(
    (row) => row.status === "Active",
  ).length;
  const issueCompanies = admins.filter(
    (row) => row.status === "Suspended" || row.status === "Rejected",
  ).length;
  // Per currency: amounts in different currencies are never added together.
  const totalRevenue = mergeCurrencyTotals(
    countryReport.map((row) => row.revenue_by_currency),
  );
  // Bars compare countries only when everything is in one currency.
  const singleCurrency = Object.keys(totalRevenue).length <= 1;
  const countryAmount = (row: CountryReportRow) =>
    Object.values(row.revenue_by_currency ?? {}).reduce(
      (sum, amount) => sum + toNumber(amount),
      0,
    );
  const maxRevenue = Math.max(...countryReport.map(countryAmount), 1);

  // ADMIN ACCOUNTS EXPIRING WITHIN 30 DAYS — SOONEST FIRST
  const expiringSoon = admins
    .map((row) => ({ ...row, daysLeft: daysUntil(row.expiry) }))
    .filter((row) => row.daysLeft !== null && row.daysLeft <= 30)
    .sort((a, b) => (a.daysLeft as number) - (b.daysLeft as number))
    .slice(0, 5);

  // MOST RECENTLY CREATED COMPANIES
  const recentCompanies = [...admins].sort((a, b) => b.id - a.id).slice(0, 6);

  // ADMINS AWAITING APPROVAL
  const allPendingRequests = admins.filter((row) => row.status === "Requested");
  const pendingRequests = allPendingRequests.slice(0, 5);

  const NOT_AVAILABLE = "Not available";
  const cards = [
    {
      label: "Total Companies",
      value: failed.admins ? NOT_AVAILABLE : String(admins.length),
      helper: failed.superAdmins
        ? "super admins could not be loaded"
        : `${superAdmins.length} super admins managed`,
      icon: Building2,
      tone: "bg-blue-50 text-blue-700 ring-blue-100",
    },
    {
      label: "Active Companies",
      value: failed.admins ? NOT_AVAILABLE : String(activeCompanies),
      helper: "healthy accounts",
      icon: ShieldCheck,
      tone: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    },
    {
      label: "Suspended / Rejected",
      value: failed.admins ? NOT_AVAILABLE : String(issueCompanies),
      helper: "needs attention",
      icon: AlertTriangle,
      tone: "bg-red-50 text-red-700 ring-red-100",
    },
    {
      label: "Total Revenue",
      value: failed.report ? NOT_AVAILABLE : formatCurrencyTotals(totalRevenue),
      helper: "posted and paid invoices, all-time",
      icon: CircleDollarSign,
      tone: "bg-amber-50 text-amber-700 ring-amber-100",
    },
  ];

  return (
    <Layout>
      <div className="min-h-[calc(100vh-96px)] bg-slate-50 p-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-950">
              {t("Administrator Dashboard")}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t("Companies, super admins, requests, and country performance.")}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-md border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            {t("Loading dashboard data...")}
          </div>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {cards.map((card) => {
                const Icon = card.icon;

                return (
                  <section
                    key={card.label}
                    className="rounded-md border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase text-slate-400">
                          {t(card.label)}
                        </p>
                        <p className="mt-2 break-words text-2xl font-bold text-slate-950">
                          {card.value}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {t(card.helper)}
                        </p>
                      </div>
                      <span className={`rounded-md p-2 ring-1 ${card.tone}`}>
                        <Icon size={18} />
                      </span>
                    </div>
                  </section>
                );
              })}
            </div>

            <div className="mt-3 grid gap-3 xl:grid-cols-[1.1fr_0.9fr]">
              <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950">
                      {t("Country Performance")}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {t("Companies and revenue by country")}
                    </p>
                  </div>
                  <Globe2 size={18} className="text-[#0146AD]" />
                </div>

                <div className="space-y-4">
                  {failed.report ? (
                    <p className="text-xs text-red-600">{t("Country performance could not be loaded")}</p>
                  ) : countryReport.length === 0 ? (
                    <p className="text-xs text-slate-400">{t("No data yet")}</p>
                  ) : (
                    countryReport.map((item) => {
                      const width = Math.round(
                        (countryAmount(item) / maxRevenue) * 100,
                      );

                      return (
                        <div key={item.country}>
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <div>
                              <span className="font-semibold text-slate-800">
                                {t(item.country)}
                              </span>
                              <span className="ml-2 text-xs text-slate-500">
                                {item.companies} {t("companies")}
                              </span>
                            </div>
                            <span className="text-right font-semibold text-slate-700">
                              {formatCurrencyTotals(item.revenue_by_currency)}
                            </span>
                          </div>
                          {singleCurrency && (
                            <div className="h-2 rounded-full bg-slate-100">
                              <div
                                className="h-2 rounded-full bg-[#0146AD]"
                                style={{ width: `${width}%` }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950">
                      {t("Expiring Soon")}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {t("Admin accounts needing follow-up (30d)")}
                    </p>
                  </div>
                  <CalendarClock size={18} className="text-amber-600" />
                </div>

                <div className="space-y-3">
                  {expiringSoon.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {t("Nothing due for renewal")}
                    </p>
                  ) : (
                    expiringSoon.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-3"
                      >
                        <div>
                          <p className="font-semibold text-slate-800">
                            {item.company_name || "-"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.admin_name || "-"} · {item.expiry || "-"}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            (item.daysLeft as number) <= 7
                              ? "bg-red-50 text-red-700"
                              : (item.daysLeft as number) <= 15
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.daysLeft}d
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            <div className="mt-3 grid gap-3 xl:grid-cols-[1.6fr_0.7fr]">
              <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-4">
                  <h2 className="text-base font-semibold text-slate-950">
                    {t("Recent Companies")}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t("Latest company/admin subscription view")}
                  </p>
                </div>

                <div className="hidden w-full min-w-0 xl:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#0146AD] text-left text-white">
                        {[
                          "Company",
                          "Admin",
                          "Country",
                          "Users",
                          "Branches",
                          "Expiry",
                          "Status",
                        ].map((heading) => (
                          <th key={heading} className="px-3 py-3 font-semibold">
                            {t(heading)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {recentCompanies.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-3 py-6 text-center text-slate-400"
                          >
                            {t("No companies yet")}
                          </td>
                        </tr>
                      ) : (
                        recentCompanies.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-slate-100"
                          >
                            <td className="px-3 py-3 font-semibold text-slate-800">
                              {row.company_name || "-"}
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {row.admin_name || "-"}
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {row.country || "-"}
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {toNumber(row.allowed_users)}
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {toNumber(row.allowed_branches)}
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {row.expiry || "-"}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                  row.status === "Active"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : row.status === "Requested"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-red-50 text-red-700"
                                }`}
                              >
                                {t(row.status || "-")}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card list -- md:hidden, mirrors the table above
                    row for row. Real <table>/<tr>/<td> kept (not divs) for
                    tabular semantics, same pattern as DashboardTable.tsx.
                    Status becomes a top-right badge on the card instead of a
                    table column, matching
                    DashboardTable.tsx's mobile status treatment. */}
                <table className="block w-full min-w-0 xl:hidden">
                  <thead className="hidden">
                    <tr>
                      {[
                        "Company",
                        "Admin",
                        "Country",
                        "Users",
                        "Branches",
                        "Expiry",
                        "Status",
                      ].map((heading) => (
                        <th key={heading}>{t(heading)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="grid grid-cols-1 gap-3 min-[960px]:grid-cols-2">
                    {recentCompanies.length === 0 ? (
                      <tr>
                        <td className="py-6 text-center text-xs text-slate-400">
                          {t("No companies yet")}
                        </td>
                      </tr>
                    ) : (
                      recentCompanies.map((row) => (
                        <tr
                          key={row.id}
                          className="relative grid min-w-0 grid-cols-1 gap-x-5 rounded-xl border border-slate-200 bg-white p-4 pr-24 shadow-sm transition-shadow hover:shadow-md min-[360px]:grid-cols-2"
                        >
                          <td
                            className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-xs font-semibold ${
                              row.status === "Active"
                                ? "bg-emerald-50 text-emerald-700"
                                : row.status === "Requested"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-red-50 text-red-700"
                            }`}
                          >
                            {t(row.status || "-")}
                          </td>

                          <td className="col-span-full border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">
                            {row.company_name || "-"}
                          </td>

                          <td
                            data-label={t("Admin")}
                            className="min-w-0 py-2 text-sm text-slate-700 before:block before:text-xs before:font-medium before:text-slate-400 before:content-[attr(data-label)]"
                          >
                            {row.admin_name || "-"}
                          </td>

                          <td
                            data-label={t("Country")}
                            className="min-w-0 py-2 text-sm text-slate-700 before:block before:text-xs before:font-medium before:text-slate-400 before:content-[attr(data-label)]"
                          >
                            {row.country || "-"}
                          </td>

                          <td
                            data-label={t("Users")}
                            className="min-w-0 rounded-lg bg-blue-50/60 p-2 text-center text-sm font-semibold text-slate-800 before:block before:text-[11px] before:font-semibold before:uppercase before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {toNumber(row.allowed_users)}
                          </td>

                          <td
                            data-label={t("Branches")}
                            className="min-w-0 rounded-lg bg-blue-50/60 p-2 text-center text-sm font-semibold text-slate-800 before:block before:text-[11px] before:font-semibold before:uppercase before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {toNumber(row.allowed_branches)}
                          </td>

                          <td
                            data-label={t("Expiry")}
                            className="col-span-full min-w-0 border-t border-slate-100 pt-3 text-sm text-slate-700 before:me-2 before:text-xs before:font-medium before:text-slate-400 before:content-[attr(data-label)]"
                          >
                            {row.expiry || "-"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>

              <div className="space-y-3">
                <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                  <h2 className="text-base font-semibold text-slate-950">
                    {t("Pending Requests")}
                  </h2>
                  <div className="mt-3 space-y-3">
                    {pendingRequests.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        {t("No requests waiting")}
                      </p>
                    ) : (
                      pendingRequests.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-md bg-slate-50 p-3"
                        >
                          <p className="font-semibold text-slate-800">
                            {item.company_name || "-"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.admin_name || "-"} · {t("Awaiting approval")}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                  <h2 className="text-base font-semibold text-slate-950">
                    {t("Quick Actions")}
                  </h2>
                  <div className="mt-3 grid gap-2">
                    {quickActions.map((action) => {
                      const Icon = action.icon;
                      const badgeCount =
                        action.badgeKey === "pending"
                          ? allPendingRequests.length
                          : 0;

                      return (
                        <button
                          key={action.label}
                          type="button"
                          onClick={() => navigate(action.path)}
                          className="flex h-10 items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
                        >
                          <span className="flex items-center gap-2">
                            <Icon size={16} />
                            {t(action.label)}
                          </span>
                          {badgeCount > 0 && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                              {badgeCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

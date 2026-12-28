import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  GitBranch,
  Globe2,
  ShieldCheck,
  Settings,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import { getAllAdmins } from "../../services/adminService";
import { useLanguage } from "../../i18n";

const quickActions = [
  { label: "Create Admin", path: "/companies", icon: UserPlus, state: { openCreate: true } },
  { label: "View Reports", path: "/reports", icon: FileText },
  { label: "Settings", path: "/SA_SettingsPage", icon: Settings },
];

type AdminRecord = {
  id: number;
  admin_name?: string | null;
  company_name?: string | null;
  email?: string | null;
  country?: string | null;
  allowed_users?: number | string | null;
  allowed_branches?: number | string | null;
  status?: string | null;
  expiry?: string | null;
  created_at?: string | null;
};

const unwrapList = (response: any): AdminRecord[] => {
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

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString();
};

const isThisMonth = (dateStr?: string | null) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  );
};

export function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadAdmins = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await getAllAdmins();
        if (mounted) setAdmins(unwrapList(response));
      } catch (err: any) {
        if (mounted) {
          setAdmins([]);
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Failed to load dashboard data",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadAdmins();

    return () => {
      mounted = false;
    };
  }, []);

  const activeAdmins = admins.filter((item) => item.status === "Active").length;
  const pendingAdmins = admins.filter(
    (item) => item.status === "Requested",
  ).length;
  const issueAdmins = admins.filter(
    (item) => item.status === "Suspended" || item.status === "Rejected",
  ).length;
  const totalUsers = admins.reduce(
    (sum, item) => sum + toNumber(item.allowed_users),
    0,
  );
  const totalBranches = admins.reduce(
    (sum, item) => sum + toNumber(item.allowed_branches),
    0,
  );
  const newThisMonth = admins.filter((item) =>
    isThisMonth(item.created_at),
  ).length;

  // ADMINS GROUPED BY COUNTRY
  const byCountry = admins.reduce<Record<string, number>>((acc, item) => {
    const key = item.country || "Unknown";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const countryBreakdown = Object.entries(byCountry).sort(
    (a, b) => b[1] - a[1],
  );
  const countryTotal = admins.length || 1;

  // ADMINS EXPIRING WITHIN 30 DAYS — SOONEST FIRST
  const renewalQueue = admins
    .map((item) => ({ ...item, daysLeft: daysUntil(item.expiry) }))
    .filter((item) => item.daysLeft !== null && item.daysLeft <= 30)
    .sort((a, b) => (a.daysLeft as number) - (b.daysLeft as number))
    .slice(0, 5);

  // MOST RECENTLY CREATED ADMINS
  const recentAdmins = [...admins].sort((a, b) => b.id - a.id).slice(0, 6);

  const cards = [
    {
      label: "Total Admins",
      value: String(admins.length),
      helper: "companies created",
      icon: Building2,
      tone: "bg-blue-50 text-blue-700 ring-blue-100",
    },
    {
      label: "Active Admins",
      value: String(activeAdmins),
      helper: "currently enabled",
      icon: ShieldCheck,
      tone: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    },
    {
      label: "Pending Requests",
      value: String(pendingAdmins),
      helper: "awaiting approval",
      icon: ClipboardList,
      tone: "bg-violet-50 text-violet-700 ring-violet-100",
    },
    {
      label: "Suspended / Rejected",
      value: String(issueAdmins),
      helper: "needs follow-up",
      icon: AlertTriangle,
      tone: "bg-red-50 text-red-700 ring-red-100",
    },
    {
      label: "Total Users",
      value: String(totalUsers),
      helper: "across admin accounts",
      icon: Users,
      tone: "bg-amber-50 text-amber-700 ring-amber-100",
    },
    {
      label: "Total Branches",
      value: String(totalBranches),
      helper: "allocated across admins",
      icon: GitBranch,
      tone: "bg-cyan-50 text-cyan-700 ring-cyan-100",
    },
  ];

  const workQueue = [
    {
      label: "Renewals Due (30d)",
      value: String(renewalQueue.length),
      icon: CalendarClock,
    },
    {
      label: "Suspended Accounts",
      value: String(
        admins.filter((item) => item.status === "Suspended").length,
      ),
      icon: AlertTriangle,
    },
    {
      label: "New This Month",
      value: String(newThisMonth),
      icon: TrendingUp,
    },
  ];

  return (
    <Layout>
      <div className="min-h-[calc(100vh-96px)] bg-slate-50 p-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-950">
              {t("SuperAdmin Dashboard")}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t("Admin creation, company accounts, and renewals.")}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => navigate(action.path, "state" in action ? { state: action.state } : undefined)}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white shadow-sm hover:bg-[#003f98]"
                >
                  <Icon size={15} />
                  {t(action.label)}
                </button>
              );
            })}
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
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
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
                        <p className="mt-2 text-2xl font-bold text-slate-950">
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
                      {t("Admins by Country")}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {t("Where managed admin accounts are based")}
                    </p>
                  </div>
                  <Globe2 size={18} className="text-[#0146AD]" />
                </div>

                <div className="space-y-4">
                  {countryBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {t("No admins yet")}
                    </p>
                  ) : (
                    countryBreakdown.map(([country, count]) => {
                      const width = Math.round((count / countryTotal) * 100);

                      return (
                        <div key={country}>
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <span className="font-semibold text-slate-700">
                              {t(country)}
                            </span>
                            <span className="text-slate-500">{count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-[#0146AD]"
                              style={{ width: `${width}%` }}
                            />
                          </div>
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
                      {t("Renewal Queue")}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {t("Admin accounts nearing expiry (30d)")}
                    </p>
                  </div>
                  <CalendarClock size={18} className="text-amber-600" />
                </div>

                <div className="space-y-3">
                  {renewalQueue.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {t("Nothing due for renewal")}
                    </p>
                  ) : (
                    renewalQueue.map((item) => (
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
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950">
                      {t("Recent Admins / Companies")}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {t("Accounts created and managed by SuperAdmin")}
                    </p>
                  </div>
                  <BarChart3 size={18} className="text-[#0146AD]" />
                </div>

                <div className="hidden w-full min-w-0 xl:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#0146AD] text-left text-white">
                        {[
                          "Admin",
                          "Company",
                          "Country",
                          "Users",
                          "Branches",
                          "Created",
                          "Status",
                        ].map((heading) => (
                          <th key={heading} className="px-3 py-3 font-semibold">
                            {t(heading)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {recentAdmins.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-3 py-6 text-center text-slate-400"
                          >
                            {t("No admins yet")}
                          </td>
                        </tr>
                      ) : (
                        recentAdmins.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-slate-100"
                          >
                            <td className="px-3 py-3 text-slate-700">
                              {row.admin_name || "-"}
                            </td>
                            <td className="px-3 py-3 font-semibold text-slate-800">
                              {row.company_name || "-"}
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
                              {formatDate(row.created_at)}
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

                {/* Mobile: table-to-card. Country/Admin/Created become
                    data-label rows under the Company name; status badge
                    pinned top-right like the other dashboard tables. */}
                <table className="block w-full min-w-0 xl:hidden">
                  <thead className="hidden">
                    <tr>
                      <th>{t("Company")}</th>
                    </tr>
                  </thead>
                  <tbody className="grid grid-cols-1 gap-3 min-[960px]:grid-cols-2">
                    {recentAdmins.length === 0 ? (
                      <tr>
                        <td className="px-3 py-6 text-center text-slate-400">
                          {t("No admins yet")}
                        </td>
                      </tr>
                    ) : (
                      recentAdmins.map((row) => (
                        <tr
                          key={row.id}
                          className="relative grid min-w-0 grid-cols-1 gap-x-5 rounded-xl border border-slate-200 bg-white p-4 pr-24 shadow-sm transition-shadow hover:shadow-md min-[360px]:grid-cols-2"
                        >
                          <td className="col-span-full border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">
                            {row.company_name || "-"}
                          </td>
                          <td
                            data-label={`${t("Admin")}: `}
                            className="min-w-0 py-2 text-sm text-slate-700 before:block before:text-xs before:font-medium before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {row.admin_name || "-"}
                          </td>
                          <td
                            data-label={`${t("Country")}: `}
                            className="min-w-0 py-2 text-sm text-slate-700 before:block before:text-xs before:font-medium before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {row.country || "-"}
                          </td>
                          <td
                            data-label={`${t("Users")}: `}
                            className="min-w-0 rounded-lg bg-blue-50/60 p-2 text-center text-sm font-semibold text-slate-800 before:block before:text-[11px] before:font-semibold before:uppercase before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {toNumber(row.allowed_users)}
                          </td>
                          <td
                            data-label={`${t("Branches")}: `}
                            className="min-w-0 rounded-lg bg-blue-50/60 p-2 text-center text-sm font-semibold text-slate-800 before:block before:text-[11px] before:font-semibold before:uppercase before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {toNumber(row.allowed_branches)}
                          </td>
                          <td
                            data-label={`${t("Created")}: `}
                            className="col-span-full min-w-0 border-t border-slate-100 pt-3 text-sm text-slate-700 before:me-2 before:text-xs before:font-medium before:text-slate-500 before:content-[attr(data-label)]"
                          >
                            {formatDate(row.created_at)}
                          </td>
                          <td className="absolute right-3 top-3">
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
              </section>

              <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="text-base font-semibold text-slate-950">
                  {t("Work Queue")}
                </h2>
                <div className="mt-3 grid gap-3">
                  {workQueue.map((item) => {
                    const Icon = item.icon;

                    return (
                      <div
                        key={item.label}
                        className="flex items-center justify-between rounded-md bg-slate-50 p-3"
                      >
                        <span className="flex items-center gap-2 font-semibold text-slate-700">
                          <Icon size={15} />
                          {t(item.label)}
                        </span>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-700">
                          {item.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

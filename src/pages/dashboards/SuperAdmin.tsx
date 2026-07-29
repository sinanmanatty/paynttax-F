import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import { adminTableData } from "../../data/dashboardTableData";
import { useLanguage } from "../../i18n";

const planSummary = [
  { label: "Premium", value: 18, color: "bg-[#0146AD]" },
  { label: "Standard", value: 12, color: "bg-emerald-500" },
  { label: "Basic", value: 7, color: "bg-amber-500" },
  { label: "Enterprise", value: 5, color: "bg-slate-500" },
];

const renewalQueue = [
  { company: "Quick Ledger", admin: "Niyas", plan: "Premium", expiry: "02-08-2026", priority: "High" },
  { company: "FinEdge Solutions", admin: "Rahul", plan: "Standard", expiry: "18-08-2026", priority: "Medium" },
  { company: "Alpha Billing", admin: "Shamil", plan: "Basic", expiry: "07-09-2026", priority: "Low" },
];

const recentAdmins = [
  ...adminTableData,
  {
    id: "ADM-1006",
    admin: "Muneer",
    company: "Blue Star Trading",
    country: "UAE",
    users: 14,
    plan: "Standard",
    status: "ACTIVE",
  },
];

const activity = [
  "Ameen created Paynet Tax UAE",
  "Rahul upgraded FinEdge Solutions",
  "Quick Ledger subscription expired",
  "NextGen ERP was blocked",
];

const quickActions = [
  { label: "Create Admin", path: "/companies", icon: UserPlus },
  { label: "View Reports", path: "/reports", icon: FileText },
  { label: "Settings", path: "/SA_SettingsPage", icon: Settings },
];

function totalUsers() {
  return adminTableData.reduce((sum, item) => sum + Number(item.users || 0), 0);
}

export function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const activeAdmins = recentAdmins.filter((item) => item.status === "ACTIVE").length;
  const issueAdmins = recentAdmins.filter(
    (item) => item.status === "EXPIRED" || item.status === "BLOCKED",
  ).length;
  const planTotal = planSummary.reduce((sum, item) => sum + item.value, 0);

  const cards = [
    {
      label: "Total Admins",
      value: String(recentAdmins.length),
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
      label: "Expired / Blocked",
      value: String(issueAdmins),
      helper: "needs follow-up",
      icon: AlertTriangle,
      tone: "bg-red-50 text-red-700 ring-red-100",
    },
    {
      label: "Total Users",
      value: String(totalUsers()),
      helper: "across admin accounts",
      icon: Users,
      tone: "bg-amber-50 text-amber-700 ring-amber-100",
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
              {t("Admin creation, company accounts, renewals, and plan usage.")}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => navigate(action.path)}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white shadow-sm hover:bg-[#003f98]"
                >
                  <Icon size={15} />
                  {t(action.label)}
                </button>
              );
            })}
          </div>
        </div>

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
                    <p className="mt-2 text-2xl font-bold text-slate-950">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{t(card.helper)}</p>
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
                  {t("Plan Usage")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("Admin accounts by subscription plan")}
                </p>
              </div>
              <TrendingUp size={18} className="text-[#0146AD]" />
            </div>

            <div className="space-y-4">
              {planSummary.map((plan) => {
                const width = Math.round((plan.value / planTotal) * 100);

                return (
                  <div key={plan.label}>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-700">
                        {t(plan.label)}
                      </span>
                      <span className="text-slate-500">{plan.value}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className={`h-2 rounded-full ${plan.color}`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  {t("Renewal Queue")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("Admin accounts nearing expiry")}
                </p>
              </div>
              <CalendarClock size={18} className="text-amber-600" />
            </div>

            <div className="space-y-3">
              {renewalQueue.map((item) => (
                <div
                  key={item.company}
                  className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-3"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{item.company}</p>
                    <p className="text-xs text-slate-500">
                      {item.admin} · {item.plan} · {item.expiry}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      item.priority === "High"
                        ? "bg-red-50 text-red-700"
                        : item.priority === "Medium"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {t(item.priority)}
                  </span>
                </div>
              ))}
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

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0146AD] text-left text-white">
                    {["Admin ID", "Admin", "Company", "Country", "Users", "Plan", "Status"].map(
                      (heading) => (
                        <th key={heading} className="px-3 py-3 font-semibold">
                          {t(heading)}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {recentAdmins.map((row) => (
                    <tr key={row.id} className="border-b border-slate-100">
                      <td className="px-3 py-3 font-semibold text-[#0146AD]">
                        {row.id}
                      </td>
                      <td className="px-3 py-3 text-slate-700">{row.admin}</td>
                      <td className="px-3 py-3 font-semibold text-slate-800">
                        {row.company}
                      </td>
                      <td className="px-3 py-3 text-slate-600">{row.country}</td>
                      <td className="px-3 py-3 text-slate-600">{row.users}</td>
                      <td className="px-3 py-3 text-slate-600">{row.plan}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            row.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700"
                              : row.status === "EXPIRED"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-red-50 text-red-700"
                          }`}
                        >
                          {t(row.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="space-y-3">
            <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">
                {t("Work Queue")}
              </h2>
              <div className="mt-3 grid gap-3">
                {[
                  { label: "Plan Renewals", value: "3", icon: CalendarClock },
                  { label: "Blocked Accounts", value: "1", icon: AlertTriangle },
                  { label: "Reports Ready", value: "4", icon: ClipboardList },
                ].map((item) => {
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

            <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">
                {t("Recent Activity")}
              </h2>
              <div className="mt-3 space-y-3">
                {activity.map((item) => (
                  <div key={item} className="flex gap-2 text-sm text-slate-600">
                    <span className="mt-1 h-2 w-2 rounded-full bg-[#0146AD]" />
                    <span>{t(item)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </Layout>
  );
}

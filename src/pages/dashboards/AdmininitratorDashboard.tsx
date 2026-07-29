import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarClock,
  CircleDollarSign,
  ClipboardList,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";

import Layout from "../../components/layout/Layout";
import { superAdminTableData } from "../../data/dashboardTableData";
import { useLanguage } from "../../i18n";

const planSummary = [
  { label: "Enterprise", value: 27, color: "bg-[#0146AD]" },
  { label: "Premium", value: 21, color: "bg-emerald-500" },
  { label: "Standard", value: 13, color: "bg-amber-500" },
  { label: "Basic", value: 6, color: "bg-slate-400" },
];

const expiringSoon = [
  { company: "Dubai Hyper Market", plan: "Premium", date: "10-08-2026", days: "13 days" },
  { company: "ABC Trading", plan: "Enterprise", date: "12-10-2026", days: "76 days" },
  { company: "Emirates Wholesale", plan: "Basic", date: "25-12-2026", days: "150 days" },
];

const recentCompanies = [
  {
    company: "ABC Trading",
    admin: "Ahmed Ali",
    plan: "Premium",
    users: 5,
    branches: 2,
    expiry: "12-10-2026",
    status: "Active",
  },
  {
    company: "Dubai Hyper Market",
    admin: "Mohammed Rashid",
    plan: "Standard",
    users: 3,
    branches: 1,
    expiry: "10-08-2026",
    status: "Active",
  },
  {
    company: "Emirates Wholesale",
    admin: "Salman Noor",
    plan: "Basic",
    users: 2,
    branches: 1,
    expiry: "25-12-2026",
    status: "Expired",
  },
  {
    company: "Al Noor Pharmacy",
    admin: "Farhan Kareem",
    plan: "Enterprise",
    users: 12,
    branches: 4,
    expiry: "04-11-2026",
    status: "Active",
  },
  {
    company: "Gulf Auto Parts",
    admin: "Haris Khan",
    plan: "Premium",
    users: 7,
    branches: 3,
    expiry: "18-09-2026",
    status: "Active",
  },
  {
    company: "Oman Fresh Foods",
    admin: "Yousuf Said",
    plan: "Standard",
    users: 4,
    branches: 2,
    expiry: "31-08-2026",
    status: "Active",
  },
];

const countryPerformance = [
  { country: "UAE", companies: 24, revenue: "AED 25K", progress: 82 },
  { country: "Qatar", companies: 12, revenue: "QAR 18K", progress: 58 },
  { country: "Oman", companies: 8, revenue: "OMR 7.5K", progress: 34 },
];

const subscriptionHealth = [
  { label: "Renewed This Month", value: "18", tone: "text-emerald-700 bg-emerald-50" },
  { label: "Payment Pending", value: "6", tone: "text-amber-700 bg-amber-50" },
  { label: "Support Tickets", value: "11", tone: "text-blue-700 bg-blue-50" },
];

const pendingRequests = [
  { title: "New company approval", meta: "2 requests waiting" },
  { title: "Plan upgrade review", meta: "Premium to Enterprise" },
  { title: "Account reactivation", meta: "1 blocked company" },
];

const recentActivity = [
  "ABC Trading renewed Premium plan",
  "Dubai Hyper Market added 1 branch",
  "Oman Super User was suspended",
  "Monthly report exported",
];

const quickActions = [
  { label: "Add Admin", icon: UserPlus },
  { label: "Review Requests", icon: ClipboardList },
  { label: "Export Report", icon: BarChart3 },
];

function totalByKey(key: "companies" | "admins") {
  return superAdminTableData.reduce((sum, row) => sum + Number(row[key] || 0), 0);
}

export function AdministratorDashboard() {
  const { t } = useLanguage();
  const totalCompanies = totalByKey("companies");
  const activeCompanies = superAdminTableData.filter(
    (row) => row.status === "ACTIVE",
  ).length;
  const expiredCompanies = superAdminTableData.filter(
    (row) => row.status === "EXPIRED" || row.status === "BLOCKED",
  ).length;
  const monthlyRevenue = "AED 48K";
  const planTotal = planSummary.reduce((sum, item) => sum + item.value, 0);

  const cards = [
    {
      label: "Total Companies",
      value: String(totalCompanies),
      helper: `${totalByKey("admins")} admins managed`,
      icon: Building2,
      tone: "bg-blue-50 text-blue-700 ring-blue-100",
    },
    {
      label: "Active Companies",
      value: String(activeCompanies),
      helper: "healthy accounts",
      icon: ShieldCheck,
      tone: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    },
    {
      label: "Expired / Blocked",
      value: String(expiredCompanies),
      helper: "needs attention",
      icon: AlertTriangle,
      tone: "bg-red-50 text-red-700 ring-red-100",
    },
    {
      label: "Monthly Revenue",
      value: monthlyRevenue,
      helper: "subscription revenue",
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
              {t("Companies, subscriptions, requests, and platform activity.")}
            </p>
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
                  {t("Plan Summary")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("Current subscription mix")}
                </p>
              </div>
              <Users size={18} className="text-[#0146AD]" />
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
                  {t("Expiring Soon")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("Renewals that need follow-up")}
                </p>
              </div>
              <CalendarClock size={18} className="text-amber-600" />
            </div>

            <div className="space-y-3">
              {expiringSoon.map((item) => (
                <div
                  key={item.company}
                  className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-3"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{item.company}</p>
                    <p className="text-xs text-slate-500">
                      {item.plan} · {item.date}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                    {item.days}
                  </span>
                </div>
              ))}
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

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0146AD] text-left text-white">
                    {[
                      "Company",
                      "Admin",
                      "Plan",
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
                  {recentCompanies.map((row) => (
                    <tr key={row.company} className="border-b border-slate-100">
                      <td className="px-3 py-3 font-semibold text-slate-800">
                        {row.company}
                      </td>
                      <td className="px-3 py-3 text-slate-600">{row.admin}</td>
                      <td className="px-3 py-3 text-slate-600">{row.plan}</td>
                      <td className="px-3 py-3 text-slate-600">{row.users}</td>
                      <td className="px-3 py-3 text-slate-600">
                        {row.branches}
                      </td>
                      <td className="px-3 py-3 text-slate-600">{row.expiry}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            row.status === "Active"
                              ? "bg-emerald-50 text-emerald-700"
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

            <div className="mt-5 grid gap-3 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-md border border-slate-100 bg-slate-50 p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {t("Country Performance")}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {t("Companies and revenue by country")}
                    </p>
                  </div>
                  <BarChart3 size={17} className="text-[#0146AD]" />
                </div>

                <div className="space-y-4">
                  {countryPerformance.map((item) => (
                    <div key={item.country}>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <div>
                          <span className="font-semibold text-slate-800">
                            {item.country}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">
                            {item.companies} {t("companies")}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-700">
                          {item.revenue}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white">
                        <div
                          className="h-2 rounded-full bg-[#0146AD]"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-slate-100 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {t("Subscription Health")}
                </h3>
                <div className="mt-4 grid gap-3">
                  {subscriptionHealth.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between rounded-md bg-white px-3 py-3"
                    >
                      <span className="text-sm font-semibold text-slate-700">
                        {t(item.label)}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${item.tone}`}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <div className="space-y-3">
            <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">
                {t("Pending Requests")}
              </h2>
              <div className="mt-3 space-y-3">
                {pendingRequests.map((item) => (
                  <div key={item.title} className="rounded-md bg-slate-50 p-3">
                    <p className="font-semibold text-slate-800">{t(item.title)}</p>
                    <p className="text-xs text-slate-500">{t(item.meta)}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">
                {t("Quick Actions")}
              </h2>
              <div className="mt-3 grid gap-2">
                {quickActions.map((action) => {
                  const Icon = action.icon;

                  return (
                    <button
                      key={action.label}
                      type="button"
                      className="flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
                    >
                      <Icon size={16} />
                      {t(action.label)}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold text-slate-950">
                {t("Recent Activity")}
              </h2>
              <div className="mt-3 space-y-3">
                {recentActivity.map((activity) => (
                  <div key={activity} className="flex gap-2 text-sm text-slate-600">
                    <span className="mt-1 h-2 w-2 rounded-full bg-[#0146AD]" />
                    <span>{t(activity)}</span>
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

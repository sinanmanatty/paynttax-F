import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { searchPlatformAudit, type PlatformAuditPage as AuditPage } from "../../services/adminService";
import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";

const ACTIONS = [
  "login",
  // A wrong platform sign-in, and a Super Admin's right password refused because the account is not Active.
  "login_failed",
  "login_blocked",
  // Sign-out ends every session of the account on the server (AUTH-09).
  "logout",
  "profile_update",
  // An Administrator or Super Admin changing their own password, and a wrong current password.
  "password_change",
  "password_change_failed",
  "company_create",
  "company_update",
  "company_approve",
  "company_reject",
  "company_suspend",
  "company_activate",
  // A Super Admin re-submitting a Rejected company for approval.
  "company_rerequest",
  "company_password_change",
  "subscription_trial",
  "subscription_trial_extend",
  "subscription_payment",
  "subscription_payment_void",
  "subscription_reminder_send",
  "subscription_reminders_run",
  "seller_create",
  "seller_update",
  "seller_suspend",
  "seller_activate",
  "seller_delete",
  "seller_password_change",
  "country_owner_set",
  "plan_create",
  "plan_update",
  "plan_offer_create",
  "plan_offer_update",
  "plan_offer_remove",
  "tax_rate_set",
  "impersonation_start",
  "impersonation_request",
  "impersonation_end",
];

/** Rows per page. */
export const AUDIT_PAGE_SIZE = 50;

/** How long the search box waits after the last key before it searches. */
const SEARCH_DELAY_MS = 300;

type Result = { key: string; page?: AuditPage; error?: string };

/** Platform owner sees everything; a seller sees its own companies and own actions (server side). */
export function PlatformAuditPanel() {
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const inverted = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const filtered = Boolean(action || dateFrom || dateTo || search.trim());
  const key = JSON.stringify([action, dateFrom, dateTo, q, offset]);

  // Search once typing pauses, from the first page.
  useEffect(() => {
    const timer = setTimeout(() => {
      const text = search.trim();
      if (text !== q) {
        setQ(text);
        setOffset(0);
      }
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search, q]);

  useEffect(() => {
    if (inverted) return;
    let alive = true;
    searchPlatformAudit({
      action: action || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      q: q || undefined,
      limit: AUDIT_PAGE_SIZE,
      offset,
    })
      .then((page) => alive && setResult({ key, page }))
      .catch((e) => alive && setResult({ key, error: e?.response?.data?.detail || "Could not load the audit trail." }));
    return () => {
      alive = false;
    };
  }, [key, inverted, action, dateFrom, dateTo, q, offset]);

  // Only the answer to the current filters counts; anything older is still loading.
  const current = result && result.key === key ? result : null;
  const page = current?.page ?? null;
  const error = typeof current?.error === "string" ? current.error : null;
  const rows = page?.items ?? null;
  const first = page && page.total > 0 ? page.offset + 1 : 0;
  const last = page ? page.offset + page.items.length : 0;

  const changeFilter = (apply: () => void) => {
    apply();
    setOffset(0);
  };

  const clearFilters = () => {
    setAction("");
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setQ("");
    setOffset(0);
  };

  return (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-bold text-[#102c57]">Platform audit</h1>
                <div className="text-xs text-slate-500">
                  Append-only. Lifecycle, billing, sign-in and support events, newest first.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-2 border-b border-slate-200 px-4 py-3 text-sm">
              <label className="flex min-w-[10rem] flex-1 flex-col gap-1 text-xs font-semibold text-slate-600 sm:flex-none">
                Action
                <select
                  value={action}
                  onChange={(e) => changeFilter(() => setAction(e.target.value))}
                  className="rounded-md border border-slate-300 px-2 py-1.5 text-sm font-normal text-slate-800"
                  aria-label="Filter by action"
                >
                  <option value="">All actions</option>
                  {ACTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                From
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => changeFilter(() => setDateFrom(e.target.value))}
                  className="rounded-md border border-slate-300 px-2 py-1.5 text-sm font-normal text-slate-800"
                  aria-label="From date"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                To
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => changeFilter(() => setDateTo(e.target.value))}
                  className="rounded-md border border-slate-300 px-2 py-1.5 text-sm font-normal text-slate-800"
                  aria-label="To date"
                />
              </label>
              <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-xs font-semibold text-slate-600">
                Search
                <input
                  type="search"
                  value={search}
                  maxLength={100}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Detail, user or action"
                  className="rounded-md border border-slate-300 px-2 py-1.5 text-sm font-normal text-slate-800"
                  aria-label="Search the audit"
                />
              </label>
              {filtered && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Clear filters
                </button>
              )}
            </div>
            {inverted && (
              <div role="alert" className="m-4 rounded-md bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                The From date is after the To date. Choose a From date on or before the To date.
              </div>
            )}
            {!inverted && error && (
              <div className="m-4 rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>
            )}
            {!inverted && !error && rows === null && <div className="p-4 text-sm text-slate-500">Loading...</div>}
            {!inverted && rows && page && (
              <div className="overflow-x-auto p-4">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">When</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Detail</th>
                      <th className="px-3 py-2">By</th>
                      <th className="px-3 py-2">IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((e) => (
                      <tr key={e.id} className="border-t border-slate-100 align-top">
                        <td className="whitespace-nowrap px-3 py-2">{formatDateTimeInTenantTz(e.createdAt)}</td>
                        <td className="px-3 py-2">{e.action.replace(/_/g, " ")}</td>
                        <td className="px-3 py-2 text-xs text-slate-600">{e.description}</td>
                        <td className="px-3 py-2">
                          {e.actorName} <span className="text-xs text-slate-400">({e.actorRole})</span>
                        </td>
                        <td className="px-3 py-2">{e.ipAddress}</td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-slate-500">
                          No events.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {page.total > 0 && (
                  <nav
                    aria-label="Audit pages"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"
                  >
                    <span aria-live="polite">
                      {first}–{last} of {page.total}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setOffset(Math.max(0, page.offset - AUDIT_PAGE_SIZE))}
                        disabled={page.offset === 0}
                        className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => setOffset(page.offset + AUDIT_PAGE_SIZE)}
                        disabled={last >= page.total}
                        className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </nav>
                )}
              </div>
            )}
          </div>
  );
}

export default function PlatformAuditPage() {
  return (
    <Layout>
      <div className="flex flex-col space-y-3">
        <Breadcrumb type="settings" label="Platform audit" />
        <MineWhiteBody>
          <PlatformAuditPanel />
        </MineWhiteBody>
      </div>
    </Layout>
  );
}

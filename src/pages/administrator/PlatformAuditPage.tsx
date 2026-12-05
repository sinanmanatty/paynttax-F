import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getPlatformAudit, type PlatformAuditEvent } from "../../services/adminService";
import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";

const ACTIONS = [
  "login",
  // A wrong platform sign-in, and a Super Admin's right password refused because the account is not Active.
  "login_failed",
  "login_blocked",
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
  "subscription_payment",
  "subscription_payment_void",
  "seller_create",
  "seller_update",
  "seller_suspend",
  "seller_activate",
  "seller_delete",
  "seller_password_change",
  "country_owner_set",
  "plan_create",
  "plan_update",
  "tax_rate_set",
  "impersonation_start",
  "impersonation_request",
];

/** Platform owner sees everything; a seller sees its own companies and own actions (server side). */
export function PlatformAuditPanel() {
  const [action, setAction] = useState("");
  const [rows, setRows] = useState<PlatformAuditEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setError(null);
    getPlatformAudit(undefined, action || undefined)
      .then((r) => alive && setRows(r))
      .catch((e) => alive && setError(e?.response?.data?.detail || "Could not load the audit trail."));
    return () => {
      alive = false;
    };
  }, [action]);

  return (
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-bold text-[#102c57]">Platform audit</h1>
                <div className="text-xs text-slate-500">
                  Append-only. Lifecycle, billing, sign-in and support events. Latest 200.
                </div>
              </div>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                aria-label="Filter by action"
              >
                <option value="">All actions</option>
                {ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            {error && <div className="m-4 rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}
            {!error && rows === null && <div className="p-4 text-sm text-slate-500">Loading...</div>}
            {rows && (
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

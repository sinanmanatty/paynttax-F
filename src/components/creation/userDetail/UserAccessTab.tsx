import { Fragment, useEffect, useMemo, useState } from "react";
import { buildDrawerGroups, permissionLabel } from "../../auth/permissionCatalog";
import {
  getUserAccessHistory,
  getUserSessions,
  revokeUserSession,
  type UserAccessHistoryItem,
  type UserSessionItem,
} from "../../../services/creations/userService";
import { formatDateTimeInTenantTz } from "../../../utils/timezoneFormat";

type Props = {
  userId: number;
  user: { roles?: string[]; staff_role?: string | null; branch_name?: string; status?: string };
  /** bump to reload the history after an admin action */
  refreshKey: number;
};

const ACTION_LABELS: Record<string, string> = {
  create: "Created",
  role_change: "Role / permissions changed",
  status_change: "Status changed",
  reset_password: "Password reset",
  force_logout: "Forced logout",
  session_revoke: "Session ended",
  update: "Updated",
};

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : String(v));

export default function UserAccessTab({ userId, user, refreshKey }: Props) {
  const [history, setHistory] = useState<UserAccessHistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [sessions, setSessions] = useState<UserSessionItem[] | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [sessionTick, setSessionTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setHistory(null);
    setError(null);
    getUserAccessHistory(userId)
      .then((res) => alive && setHistory(res.data?.data ?? []))
      .catch((e) => alive && setError(e?.response?.data?.detail || "Could not load access history."));
    return () => {
      alive = false;
    };
  }, [userId, refreshKey]);

  useEffect(() => {
    let alive = true;
    setSessions(null);
    setSessionError(null);
    getUserSessions(userId)
      .then((res) => alive && setSessions(res.data?.data ?? []))
      .catch((e) => alive && setSessionError(e?.response?.data?.detail || "Could not load sessions."));
    return () => {
      alive = false;
    };
  }, [userId, refreshKey, sessionTick]);

  const endSession = async (sid: string) => {
    try {
      await revokeUserSession(userId, sid);
      setConfirmId(null);
      setSessionTick((n) => n + 1);
    } catch (e) {
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setSessionError(detail || "Could not end the session.");
    }
  };

  const groups = useMemo(() => {
    const granted = new Set(user.roles ?? []);
    const all = buildDrawerGroups([], { includeCatalog: true })
      .map((g) => ({ label: g.label, permissions: g.permissions.filter((p) => granted.has(p)) }))
      .filter((g) => g.permissions.length > 0);
    const placed = new Set(all.flatMap((g) => g.permissions));
    const other = (user.roles ?? []).filter((p) => !placed.has(p));
    return other.length ? [...all, { label: "Other", permissions: other }] : all;
  }, [user.roles]);

  return (
    <div className="space-y-6 p-4">
      <section>
        <h2 className="mb-2 text-sm font-bold text-[#102c57]">Access summary</h2>
        <div className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Staff role</div>
            <div className="text-sm font-medium text-[#102c57]">{user.staff_role || "Unrestricted"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Branch</div>
            <div className="text-sm font-medium text-[#102c57]">{user.branch_name || "-"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Status</div>
            <div className="text-sm font-medium text-[#102c57]">{user.status || "-"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-500">Permissions</div>
            <div className="text-sm font-medium text-[#102c57]">{user.roles?.length ?? 0} granted</div>
          </div>
        </div>
        {groups.length === 0 ? (
          <div className="text-sm text-slate-500">No permissions granted.</div>
        ) : (
          <div className="space-y-2">
            {groups.map((g) => (
              <div key={g.label} className="flex gap-3">
                <div className="w-28 shrink-0 text-xs font-semibold uppercase text-slate-500">{g.label}</div>
                <div className="flex flex-wrap gap-1.5">
                  {g.permissions.map((p) => (
                    <span key={p} className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#0146AD]">
                      {permissionLabel(p)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-[#102c57]">Sessions and devices</h2>
        {sessionError && <div className="rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{sessionError}</div>}
        {!sessionError && sessions === null && <div className="text-sm text-slate-500">Loading...</div>}
        {sessions && sessions.length === 0 && (
          <div className="text-sm text-slate-500">No sign-ins recorded since sessions were introduced.</div>
        )}
        {sessions && sessions.length > 0 && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Device</th>
                  <th className="px-3 py-2">IP</th>
                  <th className="px-3 py-2">Signed in</th>
                  <th className="px-3 py-2">Last seen</th>
                  <th className="px-3 py-2">State</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-3 py-2">{s.device || "-"}</td>
                    <td className="px-3 py-2">{s.ipAddress || "-"}</td>
                    <td className="whitespace-nowrap px-3 py-2">{formatDateTimeInTenantTz(s.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{formatDateTimeInTenantTz(s.lastSeenAt)}</td>
                    <td className="px-3 py-2">
                      {s.active ? (
                        <span className="rounded bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">Open</span>
                      ) : (
                        <span className="text-xs text-slate-500">Ended{s.revokedBy ? ` by ${s.revokedBy}` : ""}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {s.active &&
                        (confirmId === s.id ? (
                          <span className="inline-flex gap-2">
                            <button type="button" className="text-xs font-semibold text-red-700" onClick={() => endSession(s.id)}>
                              Confirm
                            </button>
                            <button type="button" className="text-xs text-slate-500" onClick={() => setConfirmId(null)}>
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button type="button" className="text-xs font-semibold text-[#0146AD]" onClick={() => setConfirmId(s.id)}>
                            End session
                          </button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-[#102c57]">Access history</h2>
        {error && <div className="rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}
        {!error && history === null && <div className="text-sm text-slate-500">Loading...</div>}
        {history && history.length === 0 && (
          <div className="text-sm text-slate-500">No changes recorded for this account yet.</div>
        )}
        {history && history.length > 0 && (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">What</th>
                  <th className="px-3 py-2">By</th>
                  <th className="px-3 py-2">IP</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <Fragment key={h.id}>
                    <tr
                      className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                      onClick={() => setOpen(open === h.id ? null : h.id)}
                    >
                      <td className="whitespace-nowrap px-3 py-2">{formatDateTimeInTenantTz(h.createdAt)}</td>
                      <td className="px-3 py-2">{ACTION_LABELS[h.action] ?? h.action}</td>
                      <td className="px-3 py-2">
                        {h.by} <span className="text-xs text-slate-400">({h.byRole})</span>
                      </td>
                      <td className="px-3 py-2">{h.ipAddress}</td>
                    </tr>
                    {open === h.id && (
                      <tr className="bg-slate-50">
                        <td colSpan={4} className="px-3 py-2 text-xs text-slate-600">
                          <div className="mb-1">{h.description}</div>
                          {h.changedFields.map((c) => (
                            <div key={c.label}>
                              <span className="font-semibold">{c.label}:</span> {show(c.from)} to {show(c.to)}
                            </div>
                          ))}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

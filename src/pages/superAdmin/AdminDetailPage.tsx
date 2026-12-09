import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import {
  getAdminDetail,
  getPlatformAudit,
  endOpenSupportSessions,
  startSupportSession,
  type AdminDetail,
  type PlatformAuditEvent,
} from "../../services/adminService";
import { useAuthStore } from "../../store/authStore";
import { beginSupportSession, getSupportReturn } from "../../utils/supportSession";
import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "staff", label: "Staff" },
  { key: "roles", label: "Role history" },
  { key: "audit", label: "Audit" },
  { key: "platform", label: "Platform log" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const LEVEL_STYLE: Record<string, string> = {
  high: "bg-red-50 text-red-700 border-red-200",
  medium: "bg-amber-50 text-amber-800 border-amber-200",
  low: "bg-slate-50 text-slate-700 border-slate-200",
};

const ACTION_LABELS: Record<string, string> = {
  create: "Created",
  role_change: "Role / permissions changed",
  status_change: "Status changed",
  reset_password: "Password reset",
  force_logout: "Forced logout",
  session_revoke: "Session ended",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="truncate text-sm font-medium text-[#102c57]">
        {children === null || children === undefined || children === "" ? "-" : children}
      </div>
    </div>
  );
}

const used = (n: number, limit: number | null) => (limit ? `${n} of ${limit}` : `${n}`);

export default function AdminDetailPage() {
  const { adminId: adminIdParam } = useParams();
  const adminId = Number(adminIdParam);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.key === params.get("tab"))?.key ?? "overview") as TabKey;
  const [detail, setDetail] = useState<AdminDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const role = useAuthStore((st) => st.role);
  const [platformLog, setPlatformLog] = useState<PlatformAuditEvent[] | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState(15);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [canEndOpen, setCanEndOpen] = useState(false);
  const startingRef = useRef(false);

  useEffect(() => {
    if (!adminId || tab !== "platform") return;
    let alive = true;
    setPlatformLog(null);
    getPlatformAudit(adminId)
      .then((rows) => alive && setPlatformLog(rows))
      .catch(() => alive && setPlatformLog([]));
    return () => {
      alive = false;
    };
  }, [adminId, tab]);

  const openSupport = async () => {
    // P6-F01: a second click before the first answer must not start a second session.
    if (startingRef.current) return;
    if (getSupportReturn()) {
      setSupportError("A support session is already open in this tab. Exit it first.");
      return;
    }
    startingRef.current = true;
    setCanEndOpen(false);
    setStarting(true);
    setSupportError(null);
    try {
      const grant = await startSupportSession(adminId, reason.trim(), minutes);
      if (!beginSupportSession(grant, `/companies/${adminId}`)) {
        setSupportError("A support session is already open in this tab. Exit it first.");
        return;
      }
      navigate("/dashboard");
    } catch (e) {
      const response = (e as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
      const detail = response?.data?.detail;
      setSupportError(typeof detail === "string" ? detail : "Could not open a support session.");
      setCanEndOpen(response?.status === 409 && typeof detail === "string" && detail.includes("already open"));
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  };

  const endOpenAndRetry = async () => {
    setCanEndOpen(false);
    try {
      await endOpenSupportSessions();
    } catch {
      setSupportError("Could not end the open support session.");
      return;
    }
    await openSupport();
  };

  useEffect(() => {
    if (!adminId) return;
    let alive = true;
    setDetail(null);
    setError(null);
    getAdminDetail(adminId)
      .then((res) => alive && setDetail(res.data))
      .catch((e) => alive && setError(e?.response?.data?.detail || "Could not load this company."));
    return () => {
      alive = false;
    };
  }, [adminId]);

  const p = detail?.profile;

  return (
    <Layout>
      <div className="flex flex-col space-y-3">
        <Breadcrumb type="user" label="Company" />
        <MineWhiteBody>
          <div className="flex flex-col">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:border-[#0146AD] hover:text-[#0146AD]"
                aria-label="Back"
                title="Back"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="flex-1">
                <h1 className="text-lg font-bold text-[#102c57]">{p?.companyName || "Company Details"}</h1>
                <div className="text-xs text-slate-500">Profile, licence, staff, role history and audit</div>
              </div>
              {role === "administrator" && detail && p?.status === "Active" && (
                <button
                  type="button"
                  onClick={() => setSupportOpen((v) => !v)}
                  className="rounded-md border border-[#0146AD] px-3 py-1.5 text-xs font-semibold text-[#0146AD] hover:bg-blue-50"
                >
                  Open support session
                </button>
              )}
            </div>

            {supportOpen && (
              <div className="space-y-2 border-b border-slate-200 bg-amber-50 px-4 py-3">
                <div className="text-xs font-semibold text-amber-900">
                  Opens this company read-only. The reason, every page you open and the time are logged, and the company can see the access in its audit.
                </div>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Reason (at least 10 characters), e.g. ticket number and what you are checking"
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
                <div className="flex items-center gap-3">
                  <label className="text-xs font-semibold text-slate-600">
                    Minutes
                    <select
                      value={minutes}
                      onChange={(e) => setMinutes(Number(e.target.value))}
                      className="ml-2 rounded border border-slate-300 px-1 py-0.5 text-sm"
                    >
                      {[5, 10, 15, 30].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={starting || reason.trim().length < 10}
                    onClick={openSupport}
                    className="rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {starting ? "Opening..." : "Open read-only"}
                  </button>
                  {supportError && <span className="text-xs font-semibold text-red-700">{supportError}</span>}
                  {canEndOpen && (
                    <button
                      type="button"
                      disabled={starting}
                      onClick={() => void endOpenAndRetry()}
                      className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50"
                    >
                      End open session and retry
                    </button>
                  )}
                </div>
              </div>
            )}

            {error && <div className="m-4 rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}
            {!error && !detail && <div className="p-4 text-sm text-slate-500">Loading...</div>}

            {detail && (
              <>
                {detail.risks.length > 0 && (
                  <div className="space-y-1.5 border-b border-slate-200 px-4 py-3">
                    {detail.risks.map((r) => (
                      <div key={r.code} className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${LEVEL_STYLE[r.level]}`}>
                        {r.text}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4">
                  {TABS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setParams({ tab: t.key })}
                      className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${
                        tab === t.key ? "border-[#0146AD] text-[#0146AD]" : "border-transparent text-slate-500 hover:text-[#102c57]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {tab === "overview" && (
                  <div className="space-y-6 p-4">
                    <section>
                      <h2 className="mb-2 text-sm font-bold text-[#102c57]">Company profile</h2>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
                        <Field label="Company">{p?.companyName}</Field>
                        <Field label="Admin">{p?.adminName}</Field>
                        <Field label="Username">{p?.username}</Field>
                        <Field label="Email">
                          {p?.email} {p?.emailVerified ? "(verified)" : ""}
                        </Field>
                        <Field label="Phone">
                          {p?.phone} {p?.phoneVerified ? "(verified)" : ""}
                        </Field>
                        <Field label="City">{p?.city}</Field>
                        <Field label="Country">{p?.country}</Field>
                        <Field label="Tax number">{p?.taxNumber}</Field>
                        <Field label="Business category">{p?.businessCategory}</Field>
                        <Field label="Timezone">{p?.timezone}</Field>
                        <Field label="Status">{p?.status}</Field>
                        <Field label="Created">{formatDateTimeInTenantTz(p?.createdAt as string | null)}</Field>
                        <Field label="Signup source">{p?.signupSource}</Field>
                        <Field label="Terms accepted">
                          {p?.termsVersion ? `v${p.termsVersion}` : ""}{" "}
                          {p?.termsAcceptedAt ? formatDateTimeInTenantTz(p.termsAcceptedAt as string) : ""}
                        </Field>
                        <Field label="Account type">Company owner (protected)</Field>
                      </div>
                    </section>
                    <section>
                      <h2 className="mb-2 text-sm font-bold text-[#102c57]">Licence and usage</h2>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                        <Field label="Plan expiry">{detail.licence.expiry}</Field>
                        <Field label="Users">{used(detail.licence.users, detail.licence.usersLimit)}</Field>
                        <Field label="Active users">{detail.licence.activeUsers}</Field>
                        <Field label="Branches">{used(detail.licence.branches, detail.licence.branchesLimit)}</Field>
                      </div>
                    </section>
                    <section>
                      <h2 className="mb-2 text-sm font-bold text-[#102c57]">Documents by creator</h2>
                      <div className="overflow-x-auto rounded-md border border-slate-200">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                            <tr>
                              <th className="px-3 py-2">Document</th>
                              <th className="px-3 py-2">Total</th>
                              <th className="px-3 py-2">By admin</th>
                              <th className="px-3 py-2">By staff</th>
                              <th className="px-3 py-2">Older, creator unknown</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.documents.map((d) => (
                              <tr key={d.label} className="border-t border-slate-100">
                                <td className="px-3 py-2">{d.label}</td>
                                <td className="px-3 py-2">{d.total}</td>
                                <td className="px-3 py-2">{d.byAdmin}</td>
                                <td className="px-3 py-2">{d.byStaff}</td>
                                <td className="px-3 py-2">{d.unknown}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                    <section>
                      <h2 className="mb-2 text-sm font-bold text-[#102c57]">Security</h2>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                        <Field label="Last admin sign-in">{formatDateTimeInTenantTz(detail.security.lastAdminLogin)}</Field>
                        <Field label="Open staff sessions">{detail.security.openStaffSessions}</Field>
                        <Field label="Multi-factor sign-in">Not available yet</Field>
                      </div>
                    </section>
                  </div>
                )}

                {tab === "staff" && (
                  <div className="overflow-x-auto p-4">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">User</th>
                          <th className="px-3 py-2">Role</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Permissions</th>
                          <th className="px-3 py-2">Last seen</th>
                          <th className="px-3 py-2">Open sessions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.staff.map((s) => (
                          <tr key={s.id} className="border-t border-slate-100">
                            <td className="px-3 py-2">
                              {s.fullName || s.username} <span className="text-xs text-slate-400">({s.username})</span>
                            </td>
                            <td className="px-3 py-2">{s.staffRole}</td>
                            <td className="px-3 py-2">{s.status}</td>
                            <td className="px-3 py-2">{s.permissions}</td>
                            <td className="whitespace-nowrap px-3 py-2">
                              {s.lastSeen ? formatDateTimeInTenantTz(s.lastSeen) : "Never"}
                              {s.dormant && (
                                <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                  Dormant
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2">{s.openSessions}</td>
                          </tr>
                        ))}
                        {detail.staff.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-3 py-4 text-slate-500">
                              No staff accounts.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "roles" && (
                  <div className="overflow-x-auto p-4">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">When</th>
                          <th className="px-3 py-2">What</th>
                          <th className="px-3 py-2">Detail</th>
                          <th className="px-3 py-2">By</th>
                          <th className="px-3 py-2">IP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.roleGovernance.map((r) => (
                          <tr key={r.id} className="border-t border-slate-100 align-top">
                            <td className="whitespace-nowrap px-3 py-2">{formatDateTimeInTenantTz(r.createdAt)}</td>
                            <td className="px-3 py-2">{ACTION_LABELS[r.action] ?? r.action}</td>
                            <td className="px-3 py-2 text-xs text-slate-600">
                              <div>{r.description}</div>
                              {r.changedFields.map((c) => (
                                <div key={c.label}>
                                  <span className="font-semibold">{c.label}:</span> {String(c.from ?? "-")} to {String(c.to ?? "-")}
                                </div>
                              ))}
                            </td>
                            <td className="px-3 py-2">
                              {r.by} <span className="text-xs text-slate-400">({r.byRole})</span>
                            </td>
                            <td className="px-3 py-2">{r.ipAddress}</td>
                          </tr>
                        ))}
                        {detail.roleGovernance.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-4 text-slate-500">
                              No role or access changes recorded.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "audit" && (
                  <div className="overflow-x-auto p-4">
                    <div className="mb-2 text-xs text-slate-500">Latest {detail.audit.length} entries across all modules.</div>
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">When</th>
                          <th className="px-3 py-2">Module</th>
                          <th className="px-3 py-2">Action</th>
                          <th className="px-3 py-2">Document</th>
                          <th className="px-3 py-2">By</th>
                          <th className="px-3 py-2">IP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.audit.map((a) => (
                          <tr key={a.id} className="border-t border-slate-100">
                            <td className="whitespace-nowrap px-3 py-2">{formatDateTimeInTenantTz(a.createdAt)}</td>
                            <td className="px-3 py-2">{a.module}</td>
                            <td className="px-3 py-2">{a.action}</td>
                            <td className="px-3 py-2">{a.entityNo || "-"}</td>
                            <td className="px-3 py-2">
                              {a.by} <span className="text-xs text-slate-400">({a.byRole})</span>
                            </td>
                            <td className="px-3 py-2">{a.ipAddress}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "platform" && (
                  <div className="overflow-x-auto p-4">
                    <div className="mb-2 text-xs text-slate-500">
                      Append-only trail of lifecycle, billing, sign-in and support actions for this company.
                    </div>
                    {platformLog === null ? (
                      <div className="text-sm text-slate-500">Loading...</div>
                    ) : (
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
                          {platformLog.map((e) => (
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
                          {platformLog.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-3 py-4 text-slate-500">
                                No platform events recorded for this company yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}

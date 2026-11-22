import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import UserAccessTab from "../../components/creation/userDetail/UserAccessTab";
import UserAdminActions from "../../components/creation/userDetail/UserAdminActions";
import UserActivityTab from "../../components/creation/userDetail/UserActivityTab";
import UserOtherDocumentsTab, {
  USER_OTHER_DOCUMENT_KINDS,
  type UserOtherDocumentKind,
} from "../../components/creation/userDetail/UserOtherDocumentsTab";
import UserDocumentsTab, {
  USER_DOCUMENT_KINDS,
  type UserDocumentKind,
} from "../../components/creation/userDetail/UserDocumentsTab";
import { getUserActivity, getUserById } from "../../services/creations/userService";
import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";

type TabKey = "activity" | "access" | UserDocumentKind | UserOtherDocumentKind;

const TABS: { key: TabKey; label: string }[] = [
  { key: "activity", label: "Activity" },
  { key: "access", label: "Access" },
  { key: "sales", label: USER_DOCUMENT_KINDS.sales.label },
  { key: "salesReturn", label: USER_DOCUMENT_KINDS.salesReturn.label },
  { key: "purchase", label: USER_DOCUMENT_KINDS.purchase.label },
  { key: "purchaseReturn", label: USER_DOCUMENT_KINDS.purchaseReturn.label },
  ...(Object.keys(USER_OTHER_DOCUMENT_KINDS) as UserOtherDocumentKind[]).map((key) => ({
    key,
    label: USER_OTHER_DOCUMENT_KINDS[key].label,
  })),
];

type UserInfo = {
  id: number;
  username: string;
  full_name?: string;
  email?: string;
  branch_name?: string;
  status?: string;
  staff_role?: string | null;
  roles?: string[];
  employees?: { id: number; name: string }[];
  created_at?: string;
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="truncate text-sm font-medium text-[#102c57]">{children || "-"}</div>
    </div>
  );
}

export default function UserDetailPage() {
  const { userId: userIdParam } = useParams();
  const userId = Number(userIdParam);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.key === params.get("tab"))?.key ?? "activity") as TabKey;

  const [user, setUser] = useState<UserInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [lastLogin, setLastLogin] = useState<{ at: string | null; ip: string | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    setUser(null);
    setError(null);
    setLastLogin(null);
    getUserById(userId)
      .then((res) => {
        if (alive) setUser(res.data?.data ?? res.data);
      })
      .catch((e) => {
        if (alive) setError(e?.response?.data?.detail || "Could not load this user.");
      });
    getUserActivity(userId, { action: "login", status: "SUCCESS", limit: 1 })
      .then((res) => {
        const d = res.data?.data ?? res.data;
        if (alive) setLastLogin({ at: d.lastLoginAt ?? null, ip: d.lastLoginIp ?? null });
      })
      .catch(() => {
        if (alive) setLastLogin({ at: null, ip: null });
      });
    return () => {
      alive = false;
    };
  }, [userId, reloadKey]);

  const name = user?.full_name || user?.username || "User";

  return (
    <Layout>
      <div className="flex flex-col space-y-3">
        <Breadcrumb type="user" />

        <MineWhiteBody>
          <div className="flex flex-col">
            {/* HEADER */}
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/creation/users")}
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:border-[#0146AD] hover:text-[#0146AD]"
                  aria-label="Back to users"
                  title="Back to users"
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <h1 className="text-lg font-bold text-[#102c57]">User Details</h1>
                  <div className="text-xs text-slate-500">Profile and everything this user has done</div>
                </div>
              </div>
              {user && (
                <UserAdminActions
                  userId={user.id}
                  userName={name}
                  status={user.status}
                  onDone={() => setReloadKey((k) => k + 1)}
                />
              )}
            </div>

            {error && <div className="m-4 rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}

            {/* PROFILE */}
            {user && (
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-slate-200 bg-slate-50 px-4 py-4 sm:grid-cols-3 lg:grid-cols-6">
                <Field label="Username">{user.username}</Field>
                <Field label="Full Name">{user.full_name}</Field>
                <Field label="Email">{user.email}</Field>
                <Field label="Branch">{user.branch_name}</Field>
                <Field label="Status">
                  <span
                    className={
                      user.status === "Active"
                        ? "rounded bg-green-100 px-2 py-0.5 text-xs text-green-700"
                        : "rounded bg-red-100 px-2 py-0.5 text-xs text-red-600"
                    }
                  >
                    {user.status}
                  </span>
                </Field>
                <Field label="Joined">{user.created_at ? formatDateTimeInTenantTz(user.created_at) : ""}</Field>
                <Field label="Permissions">{user.roles?.length ? `${user.roles.length} granted` : ""}</Field>
                <Field label="Employees">{user.employees?.map((e) => e.name).join(", ")}</Field>
                <Field label="Last Login">
                  {lastLogin ? (lastLogin.at ? formatDateTimeInTenantTz(lastLogin.at) : "Never") : "…"}
                </Field>
                <Field label="Last Login IP">{lastLogin?.ip || ""}</Field>
              </div>
            )}

            {/* TABS */}
            <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4 pt-2">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setParams({ tab: t.key }, { replace: true })}
                  className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold transition ${
                    tab === t.key
                      ? "border-[#0146AD] text-[#0146AD]"
                      : "border-transparent text-slate-500 hover:text-[#102c57]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB BODY (remounts per tab so each keeps its own date filter) */}
            {user && (
              <div key={`${tab}-${user.id}`}>
                {tab === "activity" ? (
                  <UserActivityTab userId={user.id} userName={name} />
                ) : tab === "access" ? (
                  <UserAccessTab userId={user.id} user={user} refreshKey={reloadKey} />
                ) : (
                  tab in USER_DOCUMENT_KINDS ? (
                    <UserDocumentsTab kind={tab as UserDocumentKind} userId={user.id} userName={name} />
                  ) : (
                    <UserOtherDocumentsTab kind={tab as UserOtherDocumentKind} userId={user.id} userName={name} />
                  )
                )}
              </div>
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}

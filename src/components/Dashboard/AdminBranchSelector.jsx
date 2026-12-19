import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { getAllBranches } from "../../services/creations/branchService";
import { getResponseList } from "../../utils/apiResponse";
import { useAuthStore } from "../../store/authStore";
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore";

// phoneBar: on phones, show the picker as one slim full-width bar (dashboard only).
export default function AdminBranchSelector({ phoneBar = false }) {
  const role = useAuthStore((state) => state.role);
  const tenantId = useAuthStore((state) => state.userId);
  const stored = useBranchScopeStore((state) => state);
  const scope = scopeForTenant(stored, tenantId);
  const [branches, setBranches] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (role !== "admin" || tenantId == null) return;
    let active = true;
    setLoading(true);
    getAllBranches().then((response) => {
      if (!active) return;
      const rows = getResponseList(response);
      setBranches(rows);
      const saved = scopeForTenant(useBranchScopeStore.getState(), tenantId);
      const activeRows = rows.filter((branch) => (branch.status || "Active") === "Active");
      const defaultRows = activeRows.filter((branch) => branch.is_default_branch === true);
      if (typeof saved === "number" && (!activeRows.some((branch) => branch.id === saved)
        // Picking the default branch by name is the same as "Default branch": always editable.
        || (defaultRows.length === 1 && defaultRows[0].id === saved))) {
        useBranchScopeStore.getState().setScope(tenantId, null);
      }
    }).catch(() => {
      if (active) setError("Unable to load branches.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [role, tenantId]);

  if (role !== "admin" || tenantId == null) return null;
  const activeBranches = branches.filter((branch) => (branch.status || "Active") === "Active");
  const defaults = activeBranches.filter((branch) => branch.is_default_branch === true);
  return <div className={phoneBar
    ? "text-sm max-md:flex max-md:w-full max-md:flex-wrap max-md:items-center max-md:gap-2 max-md:rounded-lg max-md:bg-blue-50 max-md:px-3"
    : "text-sm"}>
    {phoneBar && <MapPin size={16} aria-hidden="true" className="shrink-0 text-[#0146AD] md:hidden" />}
    <label htmlFor="dashboard-branch-scope" className={phoneBar ? "mr-2 font-medium max-md:sr-only" : "mr-2 font-medium"}>Dashboard branch</label>
    <select id="dashboard-branch-scope" className={phoneBar
      ? "rounded border border-slate-300 bg-white px-2 py-2 max-md:h-11 max-md:min-w-0 max-md:flex-1 max-md:border-0 max-md:bg-transparent max-md:px-0 max-md:font-semibold"
      : "rounded border border-slate-300 bg-white px-2 py-2"}
      disabled={loading || !!error}
      value={scope === "all" ? "all" : scope == null ? "default" : String(scope)}
      onChange={(event) => {
        const value = event.target.value;
        const picked = value === "all" ? "all" : value === "default" ? null : Number(value);
        // The default branch chosen by name is the Default branch, not "another branch".
        const isDefault = typeof picked === "number" && defaults.length === 1 && defaults[0].id === picked;
        stored.setScope(tenantId, isDefault ? null : picked);
      }}>
      <option value="default">{defaults.length === 1 ? `Default branch (${defaults[0].name})` : "Default branch"}</option>
      {activeBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      <option value="all">All Branches</option>
    </select>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!loading && !error && defaults.length !== 1 &&
      <p role="alert" className="text-amber-700">Exactly one active default branch must be configured for transactions.</p>}
  </div>;
}

import { useEffect, useState } from "react";
import { getAllBranches } from "../../services/creations/branchService";
import { getResponseList } from "../../utils/apiResponse";
import { useAuthStore } from "../../store/authStore";
import { isBranchViewOnly, scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore";

export default function AdminBranchSelector() {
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
      if (typeof saved === "number" && !rows.some((branch) =>
        branch.id === saved && (branch.status || "Active") === "Active")) {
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
  return <div className="text-sm">
    <label htmlFor="dashboard-branch-scope" className="mr-2 font-medium">Dashboard branch</label>
    <select id="dashboard-branch-scope" className="rounded border border-slate-300 bg-white px-2 py-2"
      disabled={loading || !!error}
      value={scope === "all" ? "all" : scope == null ? "default" : String(scope)}
      onChange={(event) => {
        const value = event.target.value;
        stored.setScope(tenantId, value === "all" ? "all" : value === "default" ? null : Number(value));
      }}>
      <option value="default">{defaults.length === 1 ? `Default branch (${defaults[0].name})` : "Default branch"}</option>
      {activeBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      <option value="all">All Branches</option>
    </select>
    {typeof scope === "number" && <label className="mt-2 flex items-center gap-2 font-medium">
      <input type="checkbox" checked={stored.writeEnabled === true}
        onChange={(event) => stored.setWriteEnabled(event.target.checked)} />
      Make changes in selected branch
    </label>}
    {isBranchViewOnly(stored, tenantId) &&
      <p className="mt-1 text-xs text-amber-700">View only. Reports and lists work; saving is blocked.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!loading && !error && defaults.length !== 1 &&
      <p role="alert" className="text-amber-700">Exactly one active default branch must be configured for transactions.</p>}
  </div>;
}

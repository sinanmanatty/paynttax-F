import { useAuthStore } from "../../store/authStore";
// @ts-expect-error Existing JavaScript branch store has no TypeScript declaration.
import { isBranchViewOnly, useBranchScopeStore } from "../../store/branchScopeStore.js";

type ScopeState = {
  tenantId: number | null;
  scope: number | "all" | null;
  writeEnabled: boolean;
  setScope: (tenantId: number, scope: number | "all" | null) => void;
  setWriteEnabled: (enabled: boolean) => void;
};

/** Tells an admin who is looking at another branch that saving is blocked, and how to change that. */
export default function BranchViewOnlyBanner() {
  const role = useAuthStore((s) => s.role);
  const tenantId = useAuthStore((s) => s.userId);
  const state = useBranchScopeStore((s: ScopeState) => s) as ScopeState;
  if (role !== "admin" || tenantId == null || state.tenantId !== tenantId) return null;

  const viewOnly = isBranchViewOnly(state, tenantId) as boolean;
  const editingBranch = typeof state.scope === "number" && state.writeEnabled;
  if (!viewOnly && !editingBranch) return null;

  const backToDefault = () => state.setScope(tenantId, null);

  if (editingBranch) {
    return (
      <div role="status" className="mb-2 flex items-center justify-between rounded-md border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900">
        <span>You can make changes in the selected branch.</span>
        <button type="button" onClick={() => state.setWriteEnabled(false)} className="rounded bg-blue-700 px-3 py-1 text-white hover:bg-blue-800">
          Back to view only
        </button>
      </div>
    );
  }
  return (
    <div role="status" className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
      <span>
        {state.scope === "all"
          ? "Viewing all branches: view only, saving is blocked."
          : "Viewing a selected branch: view only, saving is blocked."}
      </span>
      <span className="flex gap-2">
        {typeof state.scope === "number" && (
          <button type="button" onClick={() => state.setWriteEnabled(true)} className="rounded bg-amber-600 px-3 py-1 text-white hover:bg-amber-700">
            Make changes in selected branch
          </button>
        )}
        <button type="button" onClick={backToDefault} className="rounded border border-amber-600 px-3 py-1 hover:bg-amber-100">
          Switch to Default branch
        </button>
      </span>
    </div>
  );
}

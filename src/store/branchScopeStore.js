import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useBranchScopeStore = create()(persist((set) => ({
  tenantId: null,
  // null = Default branch, a number = another branch, "all" = All Branches.
  scope: null,
  setScope: (tenantId, scope) => set({ tenantId, scope }),
}), {
  name: "paynttax:dashboard-branch-scope",
  partialize: (state) => ({ tenantId: state.tenantId, scope: state.scope }),
}));

// The admin transacts only in the Default branch: while another branch is selected the server refuses
// its transaction writes (services/branchViewGate.py), so the app disables Save there. "All Branches"
// is a reporting view whose new documents still go to the Default branch.
export function isAdminBranchViewOnly(state, tenantId) {
  if (tenantId == null || state.tenantId !== tenantId) return false;
  return typeof state.scope === "number";
}

export function scopeForTenant(state, tenantId) {
  if (state.tenantId !== tenantId || state.scope === "unassigned") return null;
  return state.scope;
}

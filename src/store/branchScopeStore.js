import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useBranchScopeStore = create()(persist((set) => ({
  tenantId: null,
  scope: null,
  // Not persisted: a refresh, a branch change or a logout puts the app back in view-only mode.
  writeEnabled: false,
  setScope: (tenantId, scope) => set({ tenantId, scope, writeEnabled: false }),
  setWriteEnabled: (writeEnabled) => set({ writeEnabled: writeEnabled === true }),
}), {
  name: "paynttax:dashboard-branch-scope",
  partialize: (state) => ({ tenantId: state.tenantId, scope: state.scope }),
}));

// Looking at another branch (or All Branches) is view-only until the admin switches on
// "Make changes in selected branch". The Default branch is always editable.
export function isBranchViewOnly(state, tenantId) {
  if (tenantId == null || state.tenantId !== tenantId) return false;
  return (typeof state.scope === "number" || state.scope === "all") && state.writeEnabled !== true;
}

export function scopeForTenant(state, tenantId) {
  if (state.tenantId !== tenantId || state.scope === "unassigned") return null;
  return state.scope;
}

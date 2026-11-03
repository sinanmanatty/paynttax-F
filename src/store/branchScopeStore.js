import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useBranchScopeStore = create()(persist((set) => ({
  tenantId: null,
  scope: null,
  setScope: (tenantId, scope) => set({ tenantId, scope }),
}), { name: "paynttax:dashboard-branch-scope" }));

export function scopeForTenant(state, tenantId) {
  return state.tenantId === tenantId ? state.scope : null;
}

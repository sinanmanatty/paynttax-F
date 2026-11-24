import { useAuthStore } from "./authStore";
// @ts-expect-error Branch scope store is JavaScript, matching the existing frontend runtime.
import { isAdminBranchViewOnly, useBranchScopeStore } from "./branchScopeStore.js";

export const ADMIN_BRANCH_VIEW_ONLY_HINT =
  "View only: switch to the Default branch, or sign in as a user of this branch to make changes.";

/** True while the company admin has a non-default branch selected: its transactions are view-only. */
export function useAdminBranchViewOnly(): boolean {
  const role = useAuthStore((s) => s.role);
  const tenantId = useAuthStore((s) => s.userId);
  const state = useBranchScopeStore((s: { tenantId: number | null; scope: number | "all" | null }) => s);
  return role === "admin" && (isAdminBranchViewOnly(state, tenantId) as boolean);
}

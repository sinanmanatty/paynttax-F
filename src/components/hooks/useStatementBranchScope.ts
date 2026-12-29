import { useAuthStore } from "../../store/authStore";
// @ts-ignore Branch scope store is JavaScript, matching the existing frontend runtime.
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore.js";

export type StatementBranchScope = number | "all" | null | undefined;

/**
 * Whose books a statement shows (2026-12-26): the admin picks a branch with the same picker as the dashboard and the
 * sales and purchase reports (null = the default branch, "all" = the whole company). Staff get undefined: the server
 * always gives them their own branch.
 */
export function useStatementBranchScope(): StatementBranchScope {
  const role = useAuthStore((state) => state.role);
  const tenantId = useAuthStore((state) => state.userId);
  const scope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
  return role === "admin" ? scope : undefined;
}

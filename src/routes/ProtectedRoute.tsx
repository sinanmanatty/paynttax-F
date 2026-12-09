import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../utils/permissionAliases";
import { isPathAllowedForCategory } from "../config/laundryNavigation";

export default function ProtectedRoute({
  children,
  allowedRoles,
  permission,
  // Any one of these is enough.
  anyPermission,
  // Restricts a route to specific Admin.business_category values (e.g.
  // ["RESTAURANT", "CAFE"]) on top of the permission check -- for KOT/
  // kitchen screens that are permission-gated only by legacy role grants
  // and would otherwise still be reachable (by URL, even with the nav
  // item hidden) for a Grocery/Pharmacy/etc tenant. See
  // project_kot_category_leak_2026_09_09.md. Omit for routes that aren't
  // category-specific.
  requiresCategory,
}: any) {
  const { role, permissions, staffRole, businessCategory } = useAuthStore();
  const location = useLocation();

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to="/" />;
  }

  if (
    permission &&
    !hasPermission(permissions, permission)
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  if (anyPermission && !anyPermission.some((p: string) => hasPermission(permissions, p))) {
    return <Navigate to="/dashboard" replace />;
  }

  if (
    requiresCategory &&
    !requiresCategory.includes(businessCategory)
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  // LAUNDRY companies reach only the Laundry pages and the existing pages in
  // the Laundry sidebar (deny by default). A no-op for every other category.
  if (!isPathAllowedForCategory(businessCategory, role, location.pathname)) {
    return <Navigate to="/dashboard" replace />;
  }

  // ── Waiter / Kitchen Staff structure (2026-09-01) ────────────────────────
  // kitchen_staff is hard-locked to the KDS route -- there is no reason for
  // that account to ever be on any other screen, so it's redirected there
  // from anywhere else in the app, not just at login.
  if (staffRole === "kitchen_staff" && location.pathname !== "/kds") {
    return <Navigate to="/kds" replace />;
  }

  // waiter is hard-locked to the mobile Captain view -- same pattern as
  // kitchen_staff above. Two routes allowed (table grid + order screen);
  // anything else bounces back to the table grid.
  if (
    staffRole === "waiter" &&
    location.pathname !== "/waiter" &&
    location.pathname !== "/waiter/order"
  ) {
    return <Navigate to="/waiter" replace />;
  }

  return children;
}

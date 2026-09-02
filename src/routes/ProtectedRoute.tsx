import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../utils/permissionAliases";

export default function ProtectedRoute({
  children,
  allowedRoles,
  permission,
}: any) {
  const { role, permissions, staffRole } = useAuthStore();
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

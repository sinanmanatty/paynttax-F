// components/auth/PermissionGuard.tsx

import { Navigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

export default function PermissionGuard({
  permission,
  children,
}: any) {

  const permissions =
    useAuthStore(
      state => state.permissions
    );

  if (
    !permissions.includes("ALL") &&
    !permissions.includes(permission)
  ) {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  return children;
}
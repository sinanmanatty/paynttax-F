// components/auth/PermissionGuard.tsx

import { Navigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";

export default function PermissionGuard({ permission, children }: any) {
  const permissions = useAuthStore((state) => state.permissions);

  if (!hasPermission(permissions, permission)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

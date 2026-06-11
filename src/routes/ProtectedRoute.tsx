import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export default function ProtectedRoute({
  children,
  allowedRoles,
  permission,
}: any) {

  const { role, permissions } =
    useAuthStore();

  if (
    !role ||
    !allowedRoles.includes(role)
  ) {
    return <Navigate to="/" />;
  }

  if (
    permission &&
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
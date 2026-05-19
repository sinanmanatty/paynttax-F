import { useAuthStore } from "../../store/authStore";
import { UserDashboard } from "./UserDashboard";
import { AdminDashboard } from "./AdminDashboardPage";
import { SuperAdminDashboard } from "./SuperAdmin";
import { AdministratorDashboard } from "./AdmininitratorDashboard";
 
export default function Dashboard() {
  const role = useAuthStore((state) => state.role);
 
  if (role === "administrator") return <AdministratorDashboard />;
  if (role === "superAdmin")  return <SuperAdminDashboard />;
  if (role === "admin")       return <AdminDashboard />;
  return <UserDashboard />;
}
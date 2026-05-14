import { useAuthStore } from "../../store/authStore";
import { UserDashboard } from "./UserDashboard";
import { AdminDashboard } from "./AdminDashboardPage";
import { SuperUserDashboard } from "./SuperUserDashboard";
import { SuperAdminDashboard } from "./SuperAdminDashboard";
 
export default function Dashboard() {
  const role = useAuthStore((state) => state.role);
 
  if (role === "superAdmin") return <SuperAdminDashboard />;
  if (role === "superUser")  return <SuperUserDashboard />;
  if (role === "admin")       return <AdminDashboard />;
  return <UserDashboard />;
}
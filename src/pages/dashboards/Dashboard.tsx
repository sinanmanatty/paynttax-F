import { useAuthStore } from "../../store/authStore";
import { UserDashboard } from "./UserDashboard";
import { AdminDashboard } from "./AdminDashboardPage";
import { SuperAdminDashboard } from "./SuperAdmin";
import { AdministratorDashboard } from "./AdmininitratorDashboard";
import LaundryDashboard from "../laundry/LaundryDashboard";
import LaundrySetupGate from "../laundry/LaundrySetupGate";

export default function Dashboard() {
  const role = useAuthStore((state) => state.role);
  const businessCategory = useAuthStore((state) => state.businessCategory);

  if (role === "administrator") return <AdministratorDashboard />;
  if (role === "superAdmin") return <SuperAdminDashboard />;
  // Same switch pattern as POSEntry: LAUNDRY companies get the Laundry dashboard.
  if ((role === "admin" || role === "user") && businessCategory === "LAUNDRY") return <LaundrySetupGate><LaundryDashboard /></LaundrySetupGate>;
  if (role === "admin") return <AdminDashboard />;
  return <UserDashboard />;
}

import DashboardLayout from "../../components/Dashboard/DashboardLayout";
import { dashboardConfig } from "../../config/dashboardConfig";
import { useNavigate } from "react-router-dom";

const adminRouteMap: Record<string, string> = {
  Users: "/creation/users",
  POS: "/billing/pos",
  "Kitchen Display": "/kds",
  "Waiter Screen": "/waiter",
  Sales: "/billing",
  Billing: "/billing",
  Purchase: "/inventory/purchase",
  "Sales Return": "/billing/return",
  "Purchase Return": "/inventory/purchase-return",
};

export function AdminDashboard() {
  const navigate = useNavigate();
  return (
    <DashboardLayout
      config={dashboardConfig["admin"]}
      onAction={(action) =>
        adminRouteMap[action] && navigate(adminRouteMap[action])
      }
    />
  );
}

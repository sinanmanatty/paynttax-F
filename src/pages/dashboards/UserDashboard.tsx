import DashboardLayout from "../../components/Dashboard/DashboardLayout";
import { dashboardConfig } from "../../config/dashboardConfig";
import { useNavigate } from "react-router-dom";

const routeMap: Record<string, string> = {
  POS: "/billing/pos",
  "Kitchen Display": "/kds",
  "Waiter Screen": "/waiter",
  Sales: "/billing",
  Billing: "/billing",
  Purchase: "/inventory/purchase",
  "Sales Return": "/billing/return",
  "Purchase Return": "/inventory/purchase-return",
};

export function UserDashboard() {
  const navigate = useNavigate();
  return (
    <DashboardLayout
      config={dashboardConfig["user"]}
      variant="user"
      onAction={(action) => routeMap[action] && navigate(routeMap[action])}
    />
  );
}

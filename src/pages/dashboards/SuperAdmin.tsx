import DashboardLayout from "../../components/Dashboard/DashboardLayout";
import { dashboardConfig } from "../../config/dashboardConfig";
import { useNavigate } from "react-router-dom";

const superUserRouteMap: Record<string, string> = {
  "Create Admin": "/admins",
  "Create Company": "/companies",
  
};

export function SuperAdminDashboard() {
  const navigate = useNavigate();

  return (
    <DashboardLayout
      config={dashboardConfig["superAdmin"]}
      hideActions
      onAction={(action) =>
        superUserRouteMap[action] &&
        navigate(superUserRouteMap[action])
      }
    />
  );
}

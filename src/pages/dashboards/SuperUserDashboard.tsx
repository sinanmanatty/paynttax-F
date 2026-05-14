import DashboardLayout from "../../components/Dashboard/DashboardLayout";
import { dashboardConfig } from "../../config/dashboardConfig";
import { useNavigate } from "react-router-dom";

const superUserRouteMap: Record<string, string> = {
  "Create Admin": "/admins",
  "Create Company": "/companies",
  
};

export function SuperUserDashboard() {
  const navigate = useNavigate();

  return (
    <DashboardLayout
      config={dashboardConfig["superUser"]}
      hideActions
      onAction={(action) =>
        superUserRouteMap[action] &&
        navigate(superUserRouteMap[action])
      }
    />
  );
}

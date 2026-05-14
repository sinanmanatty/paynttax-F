import DashboardLayout from "../../components/Dashboard/DashboardLayout";

import {
  dashboardConfig,
} from "../../config/dashboardConfig";

export function SuperAdminDashboard() {
  return (
    <DashboardLayout
      config={dashboardConfig["superAdmin"]}
      hideChart
      hideActions
    />
  );
}
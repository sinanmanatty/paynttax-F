import DashboardLayout from "../../components/Dashboard/DashboardLayout";

import {
  dashboardConfig,
} from "../../config/dashboardConfig";

export function AdministratorDashboard() {
  return (
    <DashboardLayout
      config={dashboardConfig["administrator"]}
      hideChart
      hideActions
    />
  );
}
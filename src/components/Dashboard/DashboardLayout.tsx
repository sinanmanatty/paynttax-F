// components/Dashboard/DashboardLayout.tsx
import { useAuthStore } from "../../store/authStore";
import Layout from "../layout/Layout";
import DashboardActions from "./DashboardActions";
import StatsCards from "./StatsCards";
import DashboardChart from "./DashboardChart";
import DashboardOverview from "./DashboardOverview";
import DashboardTable from "./DashboardTable";
import { type DashboardRoleConfig } from "../../config/dashboardConfig";

const chartData = [
  { name: "Jan", sales: 6000, purchase: 5500 },
  { name: "Feb", sales: 9000, purchase: 7500 },
  { name: "Mar", sales: 14000, purchase: 13000 },
  { name: "Apr", sales: 7000, purchase: 6500 },
  { name: "May", sales: 5000, purchase: 4500 },
  { name: "Jun", sales: 8500, purchase: 9000 },
  { name: "Jul", sales: 6000, purchase: 5500 },
  { name: "Aug", sales: 10000, purchase: 9500 },
  { name: "Sep", sales: 12000, purchase: 11000 },
  { name: "Oct", sales: 8000, purchase: 7500 },
  { name: "Nov", sales: 7000, purchase: 6500 },
  { name: "Dec", sales: 6000, purchase: 5800 },
];

type Props = {
  config: DashboardRoleConfig;
  onAction?: (action: string) => void;
  hideChart?: boolean;
  hideActions?: boolean;
};

export default function DashboardLayout({
  config,
  onAction,
  hideChart = false,
  hideActions = false,
}: Props) {

  const handleAction = (action: string) => {
    onAction?.(action);
  };

  const permissions = useAuthStore(
    (state) => state.permissions
  );

  const permissionMap: Record<string, string> = {
    POS: "POS",
    Billing: "BILLING",
    Purchase: "PURCHASE",
    "Sales Return": "SALES_RETURN",
    "Purchase Return": "PURCHASE_RETURN",
    Users: "USERS",
    "Create Admin": "CREATE_ADMIN",
    "Create Company": "CREATE_COMPANY",
  };

  const filteredActions =
    permissions?.includes("ALL")
      ? config.actions
      : config.actions.filter((item: any) => {

        if (typeof item === "string")
          return true;

        const permission =
          permissionMap[item.title];

        if (!permission)
          return true;

        return permissions?.includes(
          permission
        );
      });


  return (
    <Layout>
      <div className="space-y-4">

        {/* ACTIONS */}
        {!hideActions && (
          <DashboardActions
            actions={filteredActions}
            onClick={handleAction}
          />
        )}

        {/* STATS */}
        <StatsCards stats={config.stats} />

        {/* CHART + OVERVIEW */}
        <div
          className={`grid gap-4 ${hideChart
            ? "grid-cols-1"
            : "grid-cols-2"
            }`}
        >

          <DashboardOverview
            title={config.overviewTitle}
            items={config.overviewItems}
          />

          {!hideChart && (
            <DashboardChart data={chartData} />
          )}

        </div>

        {/* TABLE */}
        <DashboardTable type={config.tableType} />

      </div>
    </Layout>
  );
}
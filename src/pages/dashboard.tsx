import Layout from "../components/layout/Layout";
import { useNavigate } from "react-router-dom";
import { dashboardConfig, type Role } from "../config/dashboardConfig";
import DashboardActions from "../components/Dashboard/DashboardActions";
import StatsCards from "../components/Dashboard/StatsCards";
import DashboardChart from "../components/Dashboard/DashboardChart";
import DashboardTable from "../components/Dashboard/DashboardTable"; // ✅ ADD THIS

// ROUTES
const routeMap: Record<string, string> = {
  POS: "/user/billing/pos",
  Billing: "/user/billing",
  Purchase: "/user/inventory/purchase",
  "Sales Return": "/user/billing/return",
  "Purchase Return": "/user/inventory/purchase-return",
};

// ✅ ADD REAL DATA (YOU LEFT EMPTY BEFORE)
const data = [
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

const Dashboard = ({ role }: { role: Role }) => {
  const navigate = useNavigate();
  const config = dashboardConfig[role];

  const handleAction = (action: string) => {
    if (routeMap[action]) {
      navigate(routeMap[action]);
    }
  };

  return (
    <Layout>
      {/* ACTIONS */}
      <DashboardActions actions={config.actions} onClick={handleAction} />

      {/* STATS */}
      <StatsCards stats={config.stats} />

      {/* CHART */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow-sm p-4 "></div>

        {/* ✅ GRAPH FIXED */}
        <DashboardChart data={data} />
      </div>

      {/* ✅ TABLE ADDED BACK */}
      <DashboardTable />
    </Layout>
  );
};

export default Dashboard;
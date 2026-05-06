// pages/admin/AdminDashboard.tsx

import Layout from "../components/layout/Layout";
import DashboardActions from "../components/Dashboard/DashboardActions";
import StatsCards from "../components/Dashboard/StatsCards";
import DashboardChart from "../components/Dashboard/DashboardChart";
import DashboardTable from "../components/Dashboard/DashboardTable";

import {
  dashboardConfig,
  type Role,
} from "../config/dashboardConfig";

// ✅ CHART DATA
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

const AdminDashboard = () => {
  // ✅ ROLE
  const role: Role = "admin";

  // ✅ CONFIG
  const config = dashboardConfig[role];

  // ✅ ACTION HANDLER
  const handleAction = (action: string) => {
    console.log(action);

    // later
    // navigate("/admin/users")
  };

  return (
    <Layout>
      <div className="space-y-4">
     
        {/* ACTIONS */}
        <DashboardActions
          actions={config.actions}
          onClick={handleAction}
        />

        {/* STATS */}
        <StatsCards stats={config.stats} />

        {/* CHART SECTION */}
        <div className="grid grid-cols-2 xl:grid-cols-2 gap-4">
          {/* CHART */}
          <DashboardChart data={chartData} />

          {/* SYSTEM OVERVIEW */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">
              System Overview
            </h2>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-sm text-gray-600">
                  Active Users
                </span>

                <span className="font-semibold text-green-600">
                  18 Online
                </span>
              </div>

              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-sm text-gray-600">
                  Pending Orders
                </span>

                <span className="font-semibold text-orange-500">
                  26 Orders
                </span>
              </div>

              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-sm text-gray-600">
                  Low Stock Products
                </span>

                <span className="font-semibold text-red-500">
                  12 Items
                </span>
              </div>

              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-sm text-gray-600">
                  Reports Generated
                </span>

                <span className="font-semibold text-blue-500">
                  48 Reports
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">
                  Total Branches
                </span>

                <span className="font-semibold text-purple-500">
                  3 Branches
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* TABLE */}
        <DashboardTable />
      </div>
    </Layout>
  );
};

export default AdminDashboard;
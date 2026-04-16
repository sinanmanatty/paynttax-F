import Layout from "../../../components/layout/Layout";

const SuperAdminDashboard = () => {
  return (
    <Layout>
      <h1 className="text-2xl font-bold mb-4">Super Admin Dashboard</h1>

      {/* CARDS */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded shadow">
          <h2 className="text-gray-500 text-sm">Total Super Users</h2>
          <p className="text-2xl font-bold">12</p>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h2 className="text-gray-500 text-sm">Active Countries</h2>
          <p className="text-2xl font-bold">5</p>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h2 className="text-gray-500 text-sm">Total Businesses</h2>
          <p className="text-2xl font-bold">48</p>
        </div>
      </div>
    </Layout>
  );
};

export default SuperAdminDashboard;
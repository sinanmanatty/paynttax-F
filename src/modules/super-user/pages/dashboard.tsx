import Layout from "../../../components/layout/Layout";

const SuperUserDashboard = () => {
  return (
    <Layout>
      {/* TITLE */}
      <h1 className="text-2xl font-semibold mb-6">
        Super User Dashboard
      </h1>

      {/* CARDS */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        
        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Total Admins</p>
          <h2 className="text-2xl font-bold">24</h2>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Active Businesses</p>
          <h2 className="text-2xl font-bold">18</h2>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Total Users</p>
          <h2 className="text-2xl font-bold">142</h2>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Pending Requests</p>
          <h2 className="text-2xl font-bold text-red-500">5</h2>
        </div>

      </div>

      {/* TABLE */}
      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="text-lg font-semibold mb-4">
          Recent Admins
        </h2>

        <table className="w-full text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 text-left">Name</th>
              <th className="p-2 text-left">Company</th>
              <th className="p-2 text-left">Email</th>
              <th className="p-2 text-left">Status</th>
            </tr>
          </thead>

          <tbody>
            <tr className="border-t">
              <td className="p-2">Ali</td>
              <td className="p-2">ABC Pvt Ltd</td>
              <td className="p-2">ali@test.com</td>
              <td className="p-2 text-green-600">Active</td>
            </tr>

            <tr className="border-t">
              <td className="p-2">John</td>
              <td className="p-2">XYZ Ltd</td>
              <td className="p-2">john@test.com</td>
              <td className="p-2 text-red-500">Inactive</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Layout>
  );
};

export default SuperUserDashboard;
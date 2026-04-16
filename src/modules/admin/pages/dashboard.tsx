import Layout from "../../../components/layout/Layout";

const AdminDashboard = () => {
  return (
    <Layout>
      <h1 className="text-2xl font-semibold mb-6">
        Admin Dashboard
      </h1>

      {/* CARDS */}
      <div className="grid grid-cols-4 gap-4 mb-6">

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Total Sales</p>
          <h2 className="text-2xl font-bold">₹45,200</h2>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Orders</p>
          <h2 className="text-2xl font-bold">120</h2>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Products</p>
          <h2 className="text-2xl font-bold">320</h2>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-gray-500">Customers</p>
          <h2 className="text-2xl font-bold">85</h2>
        </div>

      </div>

      {/* RECENT SALES TABLE */}
      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="text-lg font-semibold mb-4">
          Recent Sales
        </h2>

        <table className="w-full text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 text-left">Invoice</th>
              <th className="p-2 text-left">Customer</th>
              <th className="p-2 text-left">Amount</th>
              <th className="p-2 text-left">Status</th>
            </tr>
          </thead>

          <tbody>
            <tr className="border-t">
              <td className="p-2">INV001</td>
              <td className="p-2">Rahul</td>
              <td className="p-2">₹1200</td>
              <td className="p-2 text-green-600">Paid</td>
            </tr>

            <tr className="border-t">
              <td className="p-2">INV002</td>
              <td className="p-2">Ali</td>
              <td className="p-2">₹850</td>
              <td className="p-2 text-red-500">Pending</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Layout>
  );
};

export default AdminDashboard;
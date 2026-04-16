import Layout from "../../../components/layout/Layout";

const Users = () => {
  return (
    <Layout>
      <h1 className="text-xl font-semibold mb-4">Users</h1>

      <table className="w-full bg-white rounded shadow text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2">Name</th>
            <th className="p-2">Role</th>
            <th className="p-2">Email</th>
            <th className="p-2">Status</th>
          </tr>
        </thead>

        <tbody>
          <tr className="border-t text-center">
            <td className="p-2">John</td>
            <td className="p-2">Billing</td>
            <td className="p-2">john@test.com</td>
            <td className="p-2 text-green-600">Active</td>
          </tr>
        </tbody>
      </table>
    </Layout>
  );
};

export default Users;
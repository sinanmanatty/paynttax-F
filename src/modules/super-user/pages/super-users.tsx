import Layout from "../../../components/layout/Layout";

const SuperUsers = () => {
  const data = [
    {
      name: "John",
      country: "India",
      email: "john@test.com",
      status: "Active",
    },
    {
      name: "Ali",
      country: "UAE",
      email: "ali@test.com",
      status: "Inactive",
    },
  ];

  return (
    <Layout>
      <h1 className="text-xl font-bold mb-4">Super Users</h1>

      <table className="w-full bg-white rounded shadow">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2">Name</th>
            <th className="p-2">Country</th>
            <th className="p-2">Email</th>
            <th className="p-2">Status</th>
          </tr>
        </thead>

        <tbody>
          {data.map((user, i) => (
            <tr key={i} className="text-center border-t">
              <td className="p-2">{user.name}</td>
              <td className="p-2">{user.country}</td>
              <td className="p-2">{user.email}</td>
              <td className="p-2">{user.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
};

export default SuperUsers;
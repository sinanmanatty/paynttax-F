// src/components/Dashboard/DashboardTable.tsx

const DashboardTable = () => {
  const mockData = [
    {
      id: "#ORD-7721",
      date: "Oct 24",
      client: "TechCorp",
      type: "Bank",
      amount: "$2450",
      status: "Completed",
    },
    {
      id: "#ORD-7722",
      date: "Oct 25",
      client: "Innova Ltd",
      type: "Cash",
      amount: "$1800",
      status: "Pending",
    },
    {
      id: "#ORD-7723",
      date: "Oct 26",
      client: "Alpha Inc",
      type: "UPI",
      amount: "$3200",
      status: "Completed",
    },
    {
      id: "#ORD-7724",
      date: "Oct 27",
      client: "Beta Solutions",
      type: "Bank",
      amount: "$1500",
      status: "Failed",
    },
    {
      id: "#ORD-7725",
      date: "Oct 28",
      client: "Gamma Traders",
      type: "Cash",
      amount: "$2750",
      status: "Completed",
    },
  ];

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden mt-4">
      
      {/* ✅ TABLE HEADING */}
      <div className="p-4 border-b">
        <h2 className="text-lg font-semibold text-gray-700">
          Recent Transactions
        </h2>
        <p className="text-xs text-gray-400">
          Latest 5 transactions overview
        </p>
      </div>

      <table className="w-full text-sm">
        <thead className="bg-[#0146AD] text-white">
          <tr>
            <th className="p-3 text-left">Transaction ID</th>
            <th className="p-3 text-left">Date</th>
            <th className="p-3 text-left">Client</th>
            <th className="p-3 text-left">Type</th>
            <th className="p-3 text-left">Amount</th>
            <th className="p-3 text-left">Status</th>
          </tr>
        </thead>

        <tbody>
          {mockData.map((row) => (
            <tr key={row.id} className="border-t">
              <td className="p-3 text-blue-600">{row.id}</td>
              <td className="p-3">{row.date}</td>
              <td className="p-3">{row.client}</td>
              <td className="p-3">{row.type}</td>
              <td className="p-3">{row.amount}</td>
              <td
                className={`p-3 ${
                  row.status === "Completed"
                    ? "text-green-600"
                    : row.status === "Pending"
                    ? "text-yellow-500"
                    : "text-red-500"
                }`}
              >
                {row.status}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default DashboardTable;
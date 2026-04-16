import Layout from "../../../components/layout/Layout";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    Legend,
    CartesianGrid,
} from "recharts";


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

const UserDashboard = () => {
    return (
        <Layout>
            {/* 🔵 ACTION BUTTONS */}
            <div className="grid grid-cols-5 gap-4 mb-6">
                {[
                    "POS",
                    "Billing",
                    "Purchase",
                    "Sales Return",
                    "Purchase Return",
                ].map((item) => (
                    <button
                        key={item}
                        className="bg-[#0146AD] text-white h-12 rounded-xl shadow-md hover:opacity-90 flex items-center justify-center"
                    >
                        {item}
                    </button>
                ))}
            </div>

            {/* 🟦 STATS CARDS */}
            <div className="grid grid-cols-4 gap-4 mb-6">
                {[
                    { title: "Today Sales", value: "12,450.00" },
                    { title: "Today Purchase", value: "8,320.00" },
                    { title: "Today Receipts", value: "0.00" },
                    { title: "Today Payments", value: "0.00" },
                ].map((card) => (
                    <div
                        key={card.title}
                        className="bg-white p-4 rounded-xl shadow-sm"
                    >
                        <p className="text-sm text-gray-500">{card.title}</p>
                        <h2 className="text-xl font-bold mt-1">{card.value}</h2>

                        <div className="mt-3 h-2 bg-gray-100 rounded-full">
                            <div className="h-2 bg-[#0146AD] rounded-full w-1/2"></div>
                        </div>

                        <p className="text-xs text-gray-400 mt-2">This Month</p>
                    </div>
                ))}
            </div>

            {/* 📊 ANALYTICS WITH REAL GRAPH */}
            <div className="bg-white rounded-xl shadow-sm p-4 mb-6">

                {/* HEADER */}
                <div className="flex justify-between items-center mb-4">
                    <div>
                        <h2 className="font-semibold text-gray-700">
                            Purchase vs. Sales Analytics
                        </h2>
                        <p className="text-xs text-gray-400">
                            Performance comparison across the fiscal year
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <button className="px-3 py-1 bg-[#0146AD]/10 text-[#0146AD] rounded text-sm">
                            Monthly
                        </button>
                        <button className="px-3 py-1 bg-gray-100 rounded text-sm">
                            Yearly
                        </button>
                    </div>
                </div>

                {/* GRAPH */}
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} barGap={8}>

                            {/* GRID */}
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />

                            {/* X AXIS */}
                            <XAxis
                                dataKey="name"
                                tick={{ fontSize: 12 }}
                                axisLine={false}
                                tickLine={false}
                            />

                            {/* Y AXIS */}
                            <YAxis
                                tick={{ fontSize: 12 }}
                                axisLine={false}
                                tickLine={false}
                            />

                            {/* TOOLTIP */}
                            <Tooltip />

                            {/* LEGEND */}
                            <Legend iconType="circle" />

                            {/* BARS */}
                            <Bar
                                dataKey="sales"
                                fill="#0146AD"
                                radius={[4, 4, 0, 0]}
                            />

                            <Bar
                                dataKey="purchase"
                                fill="#CBD5E1"
                                radius={[4, 4, 0, 0]}
                            />

                        </BarChart>
                    </ResponsiveContainer>
                </div>


               
            </div>

            {/* 📋 TABLE */}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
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
                        <tr className="border-t">
                            <td className="p-3 text-blue-600">#ORD-7721</td>
                            <td className="p-3">Oct 24</td>
                            <td className="p-3">TechCorp</td>
                            <td className="p-3">Bank</td>
                            <td className="p-3">$2450</td>
                            <td className="p-3 text-green-600">Completed</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </Layout>
    );
};

export default UserDashboard;
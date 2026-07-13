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

const DashboardChart = ({ data }: any) => {
  return (
    <div className="bg-white rounded-xl shadow-sm p-4 ">
      <h2 className="font-semibold text-gray-700 mb-3">
        Purchase vs. Sales Analytics
      </h2>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />

            <Bar dataKey="sales" fill="#0146AD" />
            <Bar dataKey="purchase" fill="#CBD5E1" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default DashboardChart;

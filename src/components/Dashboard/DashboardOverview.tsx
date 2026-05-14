// components/Dashboard/DashboardOverview.tsx

type OverviewItem = {
  label: string;
  value: string;
  color: string;
};

type Props = {
  title: string;
  items: OverviewItem[];
};

export default function DashboardOverview({
  title,
  items,
}: Props) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-4 h-full">

      <h2 className="text-lg font-semibold text-gray-800 mb-4">
        {title}
      </h2>

      <div className="space-y-4">

        {items.map((item, index) => (
          <div
            key={index}
            className="flex items-center justify-between border-b border-gray-400 pb-3 last:border-b-0"
          >

            <span className="text-sm text-gray-600">
              {item.label}
            </span>

            <span
              className={`font-semibold ${item.color}`}
            >
              {item.value}
            </span>

          </div>
        ))}

      </div>

    </div>
  );
}
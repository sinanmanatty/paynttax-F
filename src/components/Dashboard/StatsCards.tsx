const StatsCards = ({ stats }: any) => {
  return (
    <div className="grid grid-cols-1 gap-4 mb-6 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((card: any) => (
        <div key={card.title} className="bg-white p-4 rounded-xl shadow-sm">
          <p className="text-sm text-gray-500">{card.title}</p>
          <h2 className="text-xl font-bold mt-1">{card.value}</h2>

          <div className="mt-3 h-2 bg-gray-100 rounded-full">
            <div className="h-2 bg-[#0146AD] rounded-full w-1/2"></div>
          </div>

          <p className="text-xs text-gray-400 mt-2">This Month</p>
        </div>
      ))}
    </div>
  );
};

export default StatsCards;

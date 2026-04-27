import SmartSearch from "../common/SmartSearch";

export default function TransactionTopBar() {
    return (
        <div className="flex justify-between items-start p-4  border-gray-200 r overflow-hidden border-b">

            {/* 🔍 SEARCH */}
           <SmartSearch />

            {/* 📄 PAGINATION */}
            <div className="flex items-center h-11  justify-between">

                {/* 📦 ITEMS PER PAGE */}
                <div className="flex items-center gap-2">

                    <span className="text-xs text-gray-400">Items</span>

                    <select className="h-8 px-1 border border-gray-300 rounded-lg text-xs text-gray-400 outline-none">
                        <option>10</option>
                        <option>20</option>
                        <option>50</option>
                        <option>100</option>
                    </select>

                </div>

                {/* 📄 PAGINATION */}
                <div className="flex items-center gap-2 text-xs text-gray-400">

                    <span className="cursor-pointer">&lt; Previous</span>

                    <span className="px-3 py-1 bg-[#0146AD] text-white rounded-md text-sm">
                        1
                    </span>

                    <span className="cursor-pointer">2</span>
                    <span className="cursor-pointer">3</span>

                    <span>...</span>

                    <span className="cursor-pointer">67</span>

                    <span className="cursor-pointer">Next &gt;</span>

                </div>

            </div>
        </div>
    );
}
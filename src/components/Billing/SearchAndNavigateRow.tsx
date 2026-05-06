// SearchAndNavigateRow.tsx
import SmartSearch from "../common/SmartSearch";

type Column = {
    key: string;
    label: string;
};

type Props = {
    columns: Column[];  // ← receive columns from the page
    onFilter: (filters: any) => void;
    showDate?: boolean;  

};

export default function SearchAndNavigateRow({ columns, onFilter,showDate }: Props) {
    return (
        <div className="flex justify-between items-start px-4 pt-4  border-gray-300">
            <div className="flex-1">
                <SmartSearch columns={columns} onFilter={onFilter} showDate={showDate} />
            </div>
            <div className="flex items-end gap-3">

                {/* ITEMS PER PAGE */}
                <div>
                    <p className="text-[10px] text-gray-500 mb-1">Items</p>

                    <select className="h-7 px-2 text-xs border border-gray-300 rounded-lg bg- outline-none">
                        <option>10</option>
                        <option>25</option>
                        <option>50</option>
                        <option>100</option>
                    </select>
                </div>

                {/* PAGINATION */}
                <div className="flex items-center gap-2 ">
                    <button className="px-2 py-1 text-gray-400 hover:text-black">
                        &lt;
                    </button>

                    <span className="px-3 py-1 bg-[#0146AD] text-white rounded-md text-sm font-medium">
                        1
                    </span>

                    <button className="px-2 py-1 text-gray-400 hover:text-black">
                        &gt;
                    </button>
                </div>

            </div>
        </div>
    );
}
// SmartSearch.tsx
import { useState } from "react";
import { Search } from "lucide-react";
import Select from "./Select";

type Column = {
  key: string;
  label: string;
};

type Props = {
  columns: Column[]; // ← dynamic columns passed from parent
  onFilter: (filters: any) => void;
  showDate?: boolean;
  live?: boolean;
};

export default function SmartSearch({
  columns,
  onFilter,
  showDate = false,
  live = false,
}: Props) {
  const [type, setType] = useState("");
  const [value, setValue] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const handleFilter = () => {
    onFilter({ type, value, fromDate, toDate });
  };

  const handleClear = () => {
    setType("");
    setValue("");
    setFromDate("");
    setToDate("");
    onFilter(null);
  };

  return (
    <div className="flex items-end gap-2 flex-wrap flex-1">
      {/* SEARCH BY — options come from the page's table columns */}
      <div className="flex flex-col gap-1">
        <p className="text-[10px] text-gray-500">Search By</p>
        <Select
          value={type}
          onChange={(e) => {
            const nextType = e.target.value;
            setType(nextType);
            setValue("");
            if (live) onFilter({ type: nextType, value: "", fromDate, toDate });
          }}
          className="h-7 px-2 text-xs border border-gray-300 rounded-lg bg-gray-50 outline-none"
        >
          <option value="">Select</option>
          {columns.map((col) => (
            <option key={col.key} value={col.key}>
              {col.label}
            </option>
          ))}
        </Select>
      </div>

      {/* SEARCH INPUT — only when type selected */}
      {type && (
        <div className="flex flex-col gap-1">
          <p className="text-[10px] text-gray-500">
            Enter {columns.find((c) => c.key === type)?.label}
          </p>
          <div className="relative h-7 flex items-center">
            <Search size={12} className="absolute left-2 text-gray-400" />
            <input
              value={value}
              onChange={(e) => {
                const nextVal = e.target.value;
                setValue(nextVal);
                if (live) onFilter({ type, value: nextVal, fromDate, toDate });
              }}
              placeholder={`Search ${columns.find((c) => c.key === type)?.label}...`}
              className=" h-7 pl-7 pr-2 text-xs border border-gray-300 rounded-lg bg-gray-50 outline-none"
            />
          </div>
        </div>
      )}

      {showDate && (
        <>
          {/* FROM DATE */}
          <div className="flex flex-col gap-1">
            <p className="text-[10px] text-gray-500">From</p>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-7 px-2 text-xs border border-gray-300 rounded-lg bg-gray-50 outline-none"
            />
          </div>

          {/* TO DATE */}
          <div className="flex flex-col gap-1">
            <p className="text-[10px] text-gray-500">To</p>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-7 px-2 text-xs border border-gray-300 rounded-lg bg-gray-50 outline-none"
            />
          </div>
        </>
      )}
      {/* BUTTONS */}
      <div className="flex gap-2">
        <button
          onClick={handleFilter}
          className="bg-[#0146AD] text-white h-7 px-4 rounded text-xs"
        >
          Filter
        </button>
        <button
          onClick={handleClear}
          className="border border-gray-300 text-gray-600 h-7 px-4 rounded text-xs"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

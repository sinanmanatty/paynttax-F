// SmartSearch.tsx
import { useState } from "react";
import { Search } from "lucide-react";
import { useLanguage } from "../../i18n";

type Column = {
  key: string;
  label: string;
};

type Props = {
  columns: Column[]; // ← dynamic columns passed from parent
  onFilter: (filters: any) => void;
  showDate?: boolean;
  initialFromDate?: string;
  initialToDate?: string;
};

export default function SmartSearch({
  columns,
  onFilter,
  showDate = false,
  initialFromDate = "",
  initialToDate = "",
}: Props) {
  const { t } = useLanguage();
  const [type, setType] = useState("");
  const [value, setValue] = useState("");
  const [fromDate, setFromDate] = useState(initialFromDate);
  const [toDate, setToDate] = useState(initialToDate);

  const handleFilter = () => {
    onFilter({ type, value, fromDate, toDate });
  };

  const handleClear = () => {
    setType("");
    setValue("");
    setFromDate(initialFromDate);
    setToDate(initialToDate);
    onFilter(
      initialFromDate || initialToDate
        ? { type: "", value: "", fromDate: initialFromDate, toDate: initialToDate }
        : null,
    );
  };

  return (
    <div className="flex items-end px-4 pt-2 gap-2 flex-wrap flex-1">
      {/* SEARCH BY — options come from the page's table columns */}
      <div className="flex flex-col gap-1">
        <p className="text-[10px] text-gray-500">{t("Search By")}</p>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setValue("");
          }}
          className="h-7 px-2 text-xs border border-slate-300 rounded-md bg-gray-50 outline-none"
        >
          <option value="">{t("Select")}</option>
          {columns.map((col) => (
            <option key={col.key} value={col.key}>
              {t(col.label)}
            </option>
          ))}
        </select>
      </div>

      {/* SEARCH INPUT — only when type selected */}
      {type && (
        <div className="flex flex-col gap-1">
          <p className="text-[10px] text-gray-500">
            {t("Enter")} {t(columns.find((c) => c.key === type)?.label ?? "")}
          </p>
          <div className="relative h-7 flex items-center">
            <Search size={12} className="absolute left-2 text-gray-400" />
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={`${t("Search")} ${t(columns.find((c) => c.key === type)?.label ?? "")}...`}
              className=" h-7 pl-7 pr-2 text-xs border border-slate-300 rounded-md bg-gray-50 outline-none"
            />
          </div>
        </div>
      )}

      {showDate && (
        <>
          {/* FROM DATE */}
          <div className="flex flex-col gap-1">
            <p className="text-[10px] text-gray-500">{t("From")}</p>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-7 px-2 text-xs border border-slate-300 rounded-md bg-gray-50 outline-none"
            />
          </div>

          {/* TO DATE */}
          <div className="flex flex-col gap-1">
            <p className="text-[10px] text-gray-500">{t("To")}</p>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-7 px-2 text-xs border border-slate-300 rounded-md bg-gray-50 outline-none"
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
          {t("Filter")}
        </button>
        <button
          onClick={handleClear}
          className="border border-gray-300 text-gray-600 h-7 px-4 rounded text-xs"
        >
          {t("Clear")}
        </button>
      </div>
    </div>
  );
}

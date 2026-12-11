// SmartSearch.tsx
import { useState } from "react";
import { Search } from "lucide-react";
import toast from "react-hot-toast";
import { useLanguage } from "../../i18n";
import SearchableSelect from "../common/SearchableSelect";

type Column = {
  key: string;
  label: string;
};

type SelectOption = {
  value: string;
  label: string;
};

type Props = {
  columns: Column[]; // ← dynamic columns passed from parent
  onFilter: (filters: any) => void;
  showDate?: boolean;
  initialFromDate?: string;
  initialToDate?: string;
  selectOptionsByColumn?: Record<string, SelectOption[]>;
};

export default function SmartSearch({
  columns,
  onFilter,
  showDate = false,
  initialFromDate = "",
  initialToDate = "",
  selectOptionsByColumn = {},
}: Props) {
  const { t } = useLanguage();
  const [type, setType] = useState("");
  const [value, setValue] = useState("");
  const [fromDate, setFromDate] = useState(initialFromDate);
  const [toDate, setToDate] = useState(initialToDate);
  const selectedColumnOptions = type ? selectOptionsByColumn[type] : undefined;
  const selectedColumnLabel = columns.find((c) => c.key === type)?.label ?? "";

  const handleFilter = () => {
    if (showDate && fromDate && toDate && fromDate > toDate) {
      toast.error(t("From date cannot be after To date"));
      return;
    }
    onFilter({ type, value, fromDate, toDate });
  };

  const handleClear = () => {
    setType("");
    setValue("");
    setFromDate(initialFromDate);
    setToDate(initialToDate);
    onFilter(
      initialFromDate || initialToDate
        ? {
            type: "",
            value: "",
            fromDate: initialFromDate,
            toDate: initialToDate,
          }
        : null,
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-3 px-3 pt-3 sm:px-4 md:flex-1 md:flex-row md:flex-wrap md:items-end md:gap-3 xl:gap-2 xl:pt-2">
      {/* SEARCH BY — options come from the page's table columns */}
      <div className="flex w-full flex-col gap-1 md:w-40 xl:w-auto">
        <p className="text-xs text-gray-500">{t("Search By")}</p>
        <SearchableSelect
          value={type}
          options={columns.map((col) => ({
            value: col.key,
            label: t(col.label),
          }))}
          placeholder={t("Select")}
          searchable={false}
          onChange={(nextType) => {
            setType(String(nextType));
            setValue("");
          }}
          className="max-w-full"
          triggerClassName="h-11 rounded-md bg-gray-50 px-2 text-sm md:h-10 xl:h-7 xl:text-xs"
          menuClassName="max-h-72"
        />
      </div>

      {/* SEARCH INPUT — always visible next to the dropdown. Typing with
          no column picked is a harmless no-op (useTableFilter only applies
          the text filter when both type and value are set), so this stays
          safe even before "Search By" has a selection. */}
      {type && (
      <div className="flex min-w-0 w-full flex-col gap-1 md:min-w-[220px] md:flex-1 lg:max-w-sm xl:w-auto xl:min-w-0 xl:flex-none">
        <p className="text-xs text-gray-500">
          {`${t("Enter")} ${t(selectedColumnLabel)}`}
        </p>
        <div className="relative flex h-11 items-center md:h-10 xl:h-7">
          {selectedColumnOptions ? (
            <SearchableSelect
              value={value}
              options={selectedColumnOptions}
              placeholder={`${t("Search")} ${t(selectedColumnLabel)}...`}
              onChange={(nextValue) => setValue(String(nextValue))}
              className="w-full xl:w-auto"
              triggerClassName="h-11 rounded-md bg-gray-50 px-2 text-sm md:h-10 xl:h-7 xl:min-w-[190px] xl:text-xs"
              menuClassName="max-h-72"
            />
          ) : (
            <>
              <Search size={12} className="absolute left-2 text-gray-400" />
              <input
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={`${t("Search")} ${t(selectedColumnLabel)}...`}
                className="h-11 w-full rounded-md border border-slate-300 bg-gray-50 pl-7 pr-2 text-sm outline-none md:h-10 xl:h-7 xl:w-auto xl:text-xs"
              />
            </>
          )}
        </div>
      </div>
      )}

      {showDate && (
        <>
          {/* FROM DATE */}
          <div className="flex w-full flex-col gap-1 md:w-auto">
            <p className="text-xs text-gray-500">{t("From")}</p>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-11 w-full rounded-md border border-slate-300 bg-gray-50 px-2 text-sm outline-none md:h-10 md:w-auto xl:h-7 xl:text-xs"
            />
          </div>

          {/* TO DATE */}
          <div className="flex w-full flex-col gap-1 md:w-auto">
            <p className="text-xs text-gray-500">{t("To")}</p>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-11 w-full rounded-md border border-slate-300 bg-gray-50 px-2 text-sm outline-none md:h-10 md:w-auto xl:h-7 xl:text-xs"
            />
          </div>
        </>
      )}
      {/* BUTTONS */}
      <div className="flex w-full gap-2 md:w-auto">
        <button
          onClick={handleFilter}
          className="h-11 flex-1 rounded bg-[#0146AD] px-4 text-sm text-white md:h-10 md:flex-none xl:h-7 xl:text-xs"
        >
          {t("Filter")}
        </button>
        <button
          onClick={handleClear}
          className="h-11 flex-1 rounded border border-gray-300 px-4 text-sm text-gray-600 md:h-10 md:flex-none xl:h-7 xl:text-xs"
        >
          {t("Clear")}
        </button>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Search } from "lucide-react";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";

import RegularPrintSettings from "../regular/RegularPrintSettings";
import ThermalPrintSettings from "../thermal/ThermalPrintSettings";
import DotMatrixPrintSettings from "../dotMatrix/DotMatrixPrintSettings";

export default function PrintSettingsPanel() {
  const { settings, updateSetting } = usePrintSettings();
  const [search, setSearch] = useState("");

  const tabs = [
    { label: "REGULAR PRINT", value: "regular" },
    { label: "THERMAL PRINT", value: "thermal" },
    { label: "DOT MATRIX", value: "dot_matrix" },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center">
        <div className="relative w-full max-w-md">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by option name..."
            className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-11 pr-4 text-[13px] outline-none focus:border-[#0146AD]"
          />
        </div>
      </div>

      <div className="mb-5 flex justify-center gap-2">
        {tabs.map((tab) => {
          const active = settings.printMode === tab.value;

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => updateSetting("printMode", tab.value)}
              className={`h-9 rounded-lg border px-6 text-[13px] font-semibold transition ${
                active
                  ? "border-[#2f73d8] bg-[#2f73d8] text-white"
                  : "border-gray-300 bg-white text-gray-600 hover:border-[#2f73d8]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {settings.printMode === "regular" && (
        <RegularPrintSettings search={search} />
      )}

      {settings.printMode === "thermal" && (
        <ThermalPrintSettings search={search} />
      )}
      {settings.printMode === "dot_matrix" && (
        <DotMatrixPrintSettings search={search} />
      )}
    </div>
  );
}

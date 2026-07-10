import type { PrintMode } from "../../../../context/PrintSettingsContext";

type Props = {
  value: PrintMode;
  onChange: (value: PrintMode) => void;
};

const tabs: { label: string; value: PrintMode }[] = [
  { label: "REGULAR PRINT", value: "regular" },
  { label: "THERMAL PRINT", value: "thermal" },
  { label: "DOT MATRIX", value: "dot_matrix" },
];

export default function PrintTabs({ value, onChange }: Props) {
  return (
    <div className="flex justify-center gap-3">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={`rounded-lg border px-6 py-3 font-semibold ${
            value === tab.value
              ? "border-[#2f73d0] bg-[#2f73d0] text-white"
              : "border-gray-300 bg-white text-slate-500"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

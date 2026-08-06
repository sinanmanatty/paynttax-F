type TaxModeToggleProps = {
  value?: string;
  onChange: (value: "exclusive" | "inclusive") => void;
  label?: string;
  exclusiveLabel?: string;
  inclusiveLabel?: string;
};

export default function TaxModeToggle({
  value,
  onChange,
  label = "Rate Is",
  exclusiveLabel = "Tax Excluded",
  inclusiveLabel = "Tax Included",
}: TaxModeToggleProps) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {label && <span className="text-xs font-medium text-gray-500">{label}</span>}
      <button
        type="button"
        onClick={() => onChange("exclusive")}
        className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
          value !== "inclusive"
            ? "bg-blue-600 text-white"
            : "border border-gray-300 text-gray-600"
        }`}
      >
        {exclusiveLabel}
      </button>
      <button
        type="button"
        onClick={() => onChange("inclusive")}
        className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
          value === "inclusive"
            ? "bg-blue-600 text-white"
            : "border border-gray-300 text-gray-600"
        }`}
      >
        {inclusiveLabel}
      </button>
    </div>
  );
}

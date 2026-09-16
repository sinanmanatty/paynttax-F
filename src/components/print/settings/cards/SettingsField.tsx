import CompactSettingToggle from "./CompactSettingToggle";

type Props = {
  label: string;
  children?: React.ReactNode;
  checked?: boolean;
  onToggle?: () => void;
  compact?: boolean;
};

// Label-left / control-right row used INSIDE a PrintSettingsCard. Cards
// wrap a list of these in `divide-y` for a subtle separator instead of
// giving each field its own bordered/colored card.
export default function SettingsField({
  label,
  children,
  checked = false,
  onToggle,
  compact = false,
}: Props) {
  return (
    <div
      className={`flex items-center justify-between gap-3 ${
        compact ? "py-1.5" : "py-2"
      }`}
    >
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
      <div className="flex shrink-0 items-center gap-2">
        {children ?? (
          <CompactSettingToggle checked={checked} onChange={onToggle} />
        )}
      </div>
    </div>
  );
}

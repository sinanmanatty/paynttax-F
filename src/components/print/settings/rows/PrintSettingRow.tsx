import ToggleSwitch from "./ToggleSwitch";

type Props = {
  title: string;
  children?: React.ReactNode;
  checked?: boolean;
  onToggle?: () => void;
  actionLabel?: string;
  active?: boolean;
};

export default function PrintSettingsRow({
  title,
  children,
  checked = false,
  onToggle,
  actionLabel,
  active,
}: Props) {
  const isActive = active || checked;

  return (
    <div
      className={`flex min-h-[72px] flex-col gap-4 rounded-xl border border-gray-100 bg-[#fafafa] px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
        isActive
          ? "border-l-4 border-l-green-500"
          : "border-l-4 border-l-red-500"
      }`}
    >
      <h3 className="text-[15px] font-semibold text-slate-700">{title}</h3>

      <div className="flex flex-wrap items-center gap-4 sm:justify-end">
        {actionLabel && checked && (
          <button
            type="button"
            className="rounded-lg bg-orange-500 px-5 py-2 font-semibold text-white"
          >
            {actionLabel}
          </button>
        )}

        {children || <ToggleSwitch checked={checked} onChange={onToggle} />}
      </div>
    </div>
  );
}

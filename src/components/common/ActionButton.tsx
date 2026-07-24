// components/common/ActionButton.tsx
import { FilePlus, Info, Printer, Settings } from "lucide-react";

interface Props {
  label: string;
  icon?: React.ReactNode | string;
  iconOnly?: boolean;
  variant?: "primary" | "outline";
  onClick?: () => void;
}

export default function ActionButton({
  label,
  icon,
  iconOnly = false,
  variant = "primary",
  onClick,
}: Props) {
  const renderedIcon =
    typeof icon === "string" ? getActionIcon(icon) : icon;

  return (
    <button
      type="button"
      onClick={onClick}
      title={iconOnly ? label : undefined}
      aria-label={iconOnly ? label : undefined}
      className={`${iconOnly ? "h-9 w-9 justify-center px-0" : "h-9 justify-center px-3"} rounded-md text-sm font-bold flex items-center gap-1 transition-colors
        ${
          variant === "primary"
            ? "bg-[#0146AD] text-white hover:bg-[#003f98]"
            : "border border-[#0146AD] bg-white text-[#0146AD] hover:bg-blue-50"
        }`}
    >
      {renderedIcon}
      {!iconOnly && label}
    </button>
  );
}

function getActionIcon(icon: string) {
  const iconClass = "h-4 w-4";

  if (icon === "printer") return <Printer className={iconClass} />;
  if (icon === "settings") return <Settings className={iconClass} />;
  if (icon === "file-plus") return <FilePlus className={iconClass} />;
  if (icon === "info-circle") return <Info className={iconClass} />;

  return null;
}

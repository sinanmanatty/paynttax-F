// components/common/ActionButton.tsx

interface Props {
  label: string;
  icon?: React.ReactNode;
  variant?: "primary" | "outline";
  onClick?: () => void;
}

export default function ActionButton({
  label,
  icon,
  variant = "outline",
  onClick,
}: Props) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 rounded-md text-sm font-bold flex items-center gap-1
        ${
          variant === "primary"
            ? "bg-[#0146AD] text-white"
            : "border border-[#0146AD] text-[#0146AD]"
        }`}
    >
      {icon}
      {label}
    </button>
  );
}

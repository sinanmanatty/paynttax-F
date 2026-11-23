import type { ReactNode } from "react";

type VoucherInfoCellProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

export function VoucherInfoCell({
  label,
  children,
  className = "",
}: VoucherInfoCellProps) {
  return (
    <div
      className={`grid min-w-0 grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[116px_minmax(0,1fr)] border border-slate-200 ${className}`}
    >
      <div className="flex min-h-8 items-center justify-center bg-slate-100 px-2 py-1 text-center text-sm font-semibold leading-tight text-[#102c57]">
        {label}
      </div>
      <div className="flex h-8 items-center px-3 text-sm text-[#102c57]">
        {children}
      </div>
    </div>
  );
}

type VoucherIconButtonProps = {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "outline";
};

export function VoucherIconButton({
  label,
  children,
  onClick,
  variant = "primary",
}: VoucherIconButtonProps) {
  const className =
    variant === "outline"
      ? "flex h-9 w-9 items-center justify-center rounded-md border border-[#0146AD] bg-white text-[#0146AD] transition-colors hover:bg-blue-50"
      : "flex h-9 w-9 items-center justify-center rounded-md bg-[#0146AD] text-white transition-colors hover:bg-[#003f98]";

  return (
    <button
      type="button"
      onClick={onClick}
      className={className}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

type VoucherSectionFieldProps = {
  label: string;
  children: ReactNode;
};

export function VoucherSectionField({
  label,
  children,
}: VoucherSectionFieldProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#102c57]">
        {label}
      </span>
      {children}
    </label>
  );
}

export const voucherInputClass =
  "h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#102c57] outline-none focus:border-[#087ec4] placeholder:text-gray-400";

export const voucherTableInputClass =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#087ec4] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";

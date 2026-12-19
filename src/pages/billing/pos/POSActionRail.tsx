import { useState, type ComponentType } from "react";
import { ArrowLeft, BarChart3, History, Home, LayoutGrid, Maximize2, Minimize2, Wallet } from "lucide-react";

export default function POSActionRail({
  onHome,
  onResetCart,
  onFullscreen,
  isFullscreen,
  onSalesReport,
  onSalesReturnReport,
  gridLayout,
  onSelectLayout,
  onQuickPayment,
  onInvoiceHistory,
}: {
  onHome: () => void;
  onResetCart: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  onSalesReport: () => void;
  onSalesReturnReport: () => void;
  gridLayout: "compact" | "normal" | "large";
  onSelectLayout: (layout: "compact" | "normal" | "large") => void;
  onQuickPayment: () => void;
  onInvoiceHistory: () => void;
}) {
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);
  // Quick Payment is hidden for everyone: it posts a GL-only Payment voucher that never
  // reaches the POS shift's cash movements, so the drawer count would show a false variance.
  // Re-enable only once it goes through the shift payout workflow (needs an open shift).
  const QUICK_PAYMENT_ENABLED = false;

  const actions: {
    label: string;
    icon: ComponentType<{ size?: number; strokeWidth?: number }>;
    onClick: () => void;
    disabled?: boolean;
  }[] = [
    { label: "Home", icon: Home, onClick: onHome },
    { label: "Reset Cart", icon: SlashedCartIcon, onClick: onResetCart },
    {
      label: isFullscreen ? "Exit Fullscreen" : "Fullscreen",
      icon: isFullscreen ? Minimize2 : Maximize2,
      onClick: onFullscreen,
    },
    { label: "Sales Report", icon: BarChart3, onClick: onSalesReport },
    {
      label: "Sales Return Report",
      icon: ArrowLeft,
      onClick: onSalesReturnReport,
    },
    ...(QUICK_PAYMENT_ENABLED
      ? [{ label: "Quick Payment", icon: Wallet, onClick: onQuickPayment }]
      : []),
    { label: "Invoice History", icon: History, onClick: onInvoiceHistory },
    {
      label: "Select Layout",
      icon: LayoutGrid,
      onClick: () => setLayoutOpen((open) => !open),
    },
  ];

  return (
    <aside className="flex h-full w-18 shrink-0 flex-col items-center border-r border-slate-200 bg-white py-2.5">
      <div className="relative flex flex-1 flex-col items-center gap-8.5">
        {actions.map(({ label, icon: Icon, onClick, disabled }) => (
          <div key={label} className="relative">
            <button
              type="button"
              onClick={disabled ? undefined : onClick}
              onMouseEnter={() => setHoveredAction(label)}
              onMouseLeave={() =>
                setHoveredAction((current) =>
                  current === label ? null : current,
                )
              }
              onFocus={() => setHoveredAction(label)}
              onBlur={() =>
                setHoveredAction((current) =>
                  current === label ? null : current,
                )
              }
              disabled={disabled}
              aria-label={label}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#0146AD]"
            >
              <Icon size={23} strokeWidth={3} />
            </button>
            {hoveredAction === label && (
              <div className="pointer-events-none absolute left-[46px] top-1/2 z-[70] -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-100 shadow-lg">
                {label}
              </div>
            )}
          </div>
        ))}

        {layoutOpen && (
          <div className="absolute bottom-0 left-13.5 z-50 w-59 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_16px_38px_rgba(15,23,42,0.22)]">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-bold text-[#081b3f]">Select Layout</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                Change product grid size
              </p>
            </div>

            <div className="space-y-1 p-2">
              {[
                { key: "compact", label: "Compact Grid", hint: "More items" },
                { key: "normal", label: "Normal Grid", hint: "Default" },
                { key: "large", label: "Large Grid", hint: "Bigger cards" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    onSelectLayout(
                      option.key as "compact" | "normal" | "large",
                    );
                    setLayoutOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition hover:bg-slate-50 ${
                    gridLayout === option.key
                      ? "bg-blue-50 text-[#0146AD]"
                      : "text-[#081b3f]"
                  }`}
                >
                  <LayoutPreviewIcon
                    variant={option.key as "compact" | "normal" | "large"}
                    active={gridLayout === option.key}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">
                      {option.label}
                    </span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      {option.hint}
                    </span>
                  </span>
                  {gridLayout === option.key && (
                    <span className="rounded-full bg-[#0146AD] px-2 py-0.5 text-[10px] font-bold text-white">
                      ON
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function LayoutPreviewIcon({
  variant,
  active,
}: {
  variant: "compact" | "normal" | "large";
  active: boolean;
}) {
  const cells = {
    compact: 9,
    normal: 6,
    large: 4,
  }[variant];

  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-md border ${
        active
          ? "border-[#0146AD] bg-white text-[#0146AD]"
          : "border-slate-200 bg-slate-50 text-slate-400"
      }`}
    >
      <span
        className={`grid gap-0.5 ${
          variant === "large" ? "grid-cols-2" : "grid-cols-3"
        }`}
      >
        {Array.from({ length: cells }).map((_, index) => (
          <span
            key={index}
            className="block h-1.5 w-1.5 rounded-[1px] bg-current"
          />
        ))}
      </span>
    </span>
  );
}

function SlashedCartIcon({
  size = 29,
  strokeWidth = 3,
}: {
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 3l18 18M3.8 6h2.6l2.1 9.2h8.3c.9 0 1.7-.6 2-1.4l1.1-3.5H8.1M9.2 19.2h.1M17.2 19.2h.1"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

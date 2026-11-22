// Compact (<lg) Restaurant POS layout: the desktop three-column screen
// (categories | catalog | cart + payment) does not fit on a phone or small
// tablet, so below the `lg` breakpoint the POS shows one pane at a time and
// this bar switches between them. At `lg` and above the bar is hidden and both
// panes render side by side exactly as before.
export type PosPane = "menu" | "cart";

// Class names for the two panes. `lg:contents` / `lg:flex` restore the original
// desktop flex-row participation, so the desktop layout is unchanged.
export function posPaneClass(view: PosPane, pane: PosPane): string {
  if (pane === "menu") {
    return view === "menu"
      ? "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden sm:flex-row lg:contents"
      : "hidden lg:contents";
  }
  return view === "cart"
    ? "flex h-full min-h-0 w-full min-w-0 flex-1 flex-col lg:w-auto lg:flex-none lg:shrink-0"
    : "hidden h-full min-h-0 flex-col lg:flex lg:shrink-0";
}

type Props = {
  view: PosPane;
  onChange: (view: PosPane) => void;
  cartCount: number;
  pendingCount: number;
};

export default function MobilePaneTabs({ view, onChange, cartCount, pendingCount }: Props) {
  const tab = (pane: PosPane, label: string, badge?: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === pane}
      onClick={() => onChange(pane)}
      className={`flex h-11 flex-1 items-center justify-center gap-2 text-sm font-bold transition ${
        view === pane ? "border-b-2 border-[#0D47A1] bg-white text-[#0D47A1]" : "bg-slate-100 text-slate-600"
      }`}
    >
      {label}
      {badge && (
        <span className="rounded-full bg-[#0D47A1] px-2 py-0.5 text-[11px] font-extrabold text-white">{badge}</span>
      )}
    </button>
  );

  return (
    <div role="tablist" aria-label="POS view" className="flex shrink-0 border-b border-[#E0E0E0] lg:hidden">
      {tab("menu", "Menu")}
      {tab("cart", "Order", cartCount > 0 ? String(cartCount) : undefined)}
      {pendingCount > 0 && (
        <span className="flex items-center px-2 text-[11px] font-bold text-slate-500" data-testid="mobile-pending">
          Pending {pendingCount}
        </span>
      )}
    </div>
  );
}

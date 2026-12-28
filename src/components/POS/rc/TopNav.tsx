import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, ClipboardList, Home, Printer, Receipt, PlusCircle, Search, Settings, Trash2, UtensilsCrossed, Maximize, Minimize, Wallet } from "lucide-react";
import { useAuthStore } from "../../../store/authStore";
import { useLanguage } from "../../../i18n";
import { currencySign, formatMoney } from "../../../utils/currency";

// Table-less (Takeaway/Delivery/Online) active ticket -- see
// RestaurantCafePOS.tsx's `activeOrders` memo for how these rows are
// derived from the day's KOTs. Deliberately minimal (display fields only)
// -- RestaurantCafePOS.tsx keeps the full KOT record and resolves it by
// id when a row is tapped, so this component never needs to know the
// KOT/CartLine shape at all.
export type ActiveOrderRow = {
  id: number;
  kot_no: string;
  order_type_name: string | null;
  customer_name: string | null;
  token_number: string | null;
  /** Delivery whose cash the rider still has to bring. */
  is_cod?: boolean;
  driver_name?: string | null;
  grand_total: number;
  billing_state: "not_billed" | "partially_billed" | "fully_billed";
};

export type HeldRow = { id: number; label: string | null; item_count: number; created_at: string };

export type SearchResultRow = { id: number; kot_no: string; detail: string };

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  // Matches among today's open KOTs (computed by the caller from data it has
  // already loaded). When omitted the box is a plain input with no dropdown.
  searchResults?: SearchResultRow[];
  onSelectSearchResult?: (id: number) => void;

  // Absent == no New Order button (counter-style cafe: the item screen is
  // already the order, so there is no table or token step to open first).
  onNewOrder?: () => void;
  // Only passed when the BACKEND reports multi-KOT table transfer enabled and
  // this login may move tables; absent == the button does not exist.
  onTransferTable?: () => void;
  onReprintKot: () => void;
  // Saved-bill reprint (Batch 4B). Optional: the button only exists when passed.
  onOpenBillHistory?: () => void;
  onOpenItem: () => void;

  showImages: boolean;
  onToggleShowImages: () => void;

  activeOrders: ActiveOrderRow[];
  onResumeOrder: (id: number) => void;
  // Parked (Hold) orders, kept on the server. Absent == no Held section.
  heldOrders?: HeldRow[];
  onResumeHeld?: (id: number) => void;
  onDeleteHeld?: (id: number) => void;

  // Cash-drawer status -- null while GET /shifts/current hasn't resolved
  // yet (button stays neutral/quiet rather than flashing red-then-green).
  // See ShiftModal.tsx / services/billing/shiftService.ts.
  // Absent == no cash-drawer button (the restaurant POS runs without shifts).
  shiftStatus?: "open" | "closed" | null;
  onOpenShiftManager?: () => void;
};

// Primary action -- New Order (F1) is the one shortcut a waiter/cashier
// reaches for constantly, so it gets the only solid-fill treatment in the
// header (everything else is ghost/ico-only) to stay the obvious first
// target at a glance.
const primaryButton =
  "flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-400";

// Icon-only ghost buttons (Open Item, Shift, Reprint, Home, Fullscreen,
// Settings) -- everything except New Order / Active Orders drops its text
// label and becomes a plain icon glyph, per the compact header layout.
const iconGhostButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-2 text-white transition-colors hover:bg-white/15 active:bg-white/25";

// Active Orders is the other text-labelled button besides New Order, and
// gets its own solid accent color (distinct from New Order's green) so
// the two "has text" buttons don't blur into each other at a glance.
const activeOrdersButton =
  "flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-purple-500 px-3 text-sm font-semibold text-white transition-colors hover:bg-purple-400";

// Inline hotkey chip -- "F1"/"F3" set apart from the button label instead
// of being part of the same run of text.
function HotkeyBadge({ children }: { children: string }) {
  return (
    <span className="ml-1.5 rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px] text-white/80">
      {children}
    </span>
  );
}

// Static-only for now (per product call) -- not wired to any real POS
// behavior yet. Flip to controlled checkboxes once the actual settings
// (and where each one persists/applies) are decided.
const PLACEHOLDER_OPTIONS = [
  "Print after Send to KOT",
  "Auto-open cash drawer",
  "Sound on new KOT",
];

// Table/Waiter/Customer/Delivery used to live here as always-visible
// header pills. Moved into NewOrderModal (opened by "New Order"/F1) --
// picking those up front, once, when a fresh order starts, instead of
// cluttering every screen with dropdowns that are mostly irrelevant once
// an order is already running.
export default function TopNav({
  search,
  onSearchChange,
  searchResults,
  onSelectSearchResult,
  onNewOrder,
  onTransferTable,
  onReprintKot,
  onOpenBillHistory,
  onOpenItem,
  showImages,
  onToggleShowImages,
  activeOrders,
  onResumeOrder,
  heldOrders = [],
  onResumeHeld,
  onDeleteHeld,
  shiftStatus,
  onOpenShiftManager,
}: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  // Escape closes whichever dropdown is open (Active Orders, POS options).
  useEffect(() => {
    if (!ordersOpen && !settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOrdersOpen(false);
      setSettingsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ordersOpen, settingsOpen]);
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);
  // Cashier-facing language switch lives here (POS Options), not the
  // global Header dropdown -- same underlying i18n/index.ts store either
  // way, just surfaced where the cashier is already looking on this
  // screen instead of the app-wide top bar.
  const { language, setLanguage } = useLanguage();
  const LANGUAGE_OPTIONS: { code: "en" | "ar" | "hi"; label: string }[] = [
    { code: "en", label: "English" },
    { code: "ar", label: "Arabic" },
    { code: "hi", label: "Hindi" },
  ];
  // Open Item is money-adjacent (manual price entry) -- same gate as the
  // Discount button in CartPanel.tsx, waiter never sees it. Re-enforced
  // server-side too (KotRouteHandler.py::create_kot_handler).
  const isWaiter = useAuthStore((state) => state.staffRole === "waiter");

  // Standalone full-screen POS route (/billing/pos) has no wrapping
  // Sidebar/Header (see routes/AppRoutes.tsx) -- Home is the way out.
  const navigate = useNavigate();
  const goHome = () => navigate("/dashboard");

  // Track fullscreen state from any source (this button, F11, Esc) so the
  // icon/label never goes stale -- browser fires fullscreenchange on every
  // transition regardless of how it happened.
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch(() => {
        // Some browsers/embeds refuse programmatic fullscreen outside a
        // direct user gesture chain -- silently no-op rather than throw,
        // same as the rest of this header's fire-and-forget actions.
      });
    }
  };


  return (
    <header className="relative flex flex-wrap items-center gap-2 border-b border-slate-200 bg-[#0D47A1] px-2 py-2 text-white sm:gap-2.5 sm:px-4 sm:py-3">
      <span className="mr-1 hidden shrink-0 text-xl font-extrabold tracking-tight md:inline">PAYNTTAX POS</span>

      <button type="button" onClick={goHome} title="Home" className={iconGhostButton}>
        <Home size={16} />
      </button>

      {onNewOrder && (
        <button type="button" onClick={onNewOrder} className={primaryButton}>
          <PlusCircle size={15} />
          New Order
          <HotkeyBadge>F1</HotkeyBadge>
        </button>
      )}

      {onTransferTable && (
        <button type="button" onClick={onTransferTable} title="Transfer Table" aria-label="Transfer Table" className={iconGhostButton}>
          <ArrowLeftRight size={16} />
        </button>
      )}

      <div className="relative order-last w-full shrink-0 md:order-none md:w-64">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search open KOT (today)"
          aria-label="Search open KOT"
          className="h-9 w-full rounded-lg border border-transparent bg-white pl-9 pr-3.5 text-sm font-medium text-[#081b3f] placeholder:text-slate-400 outline-none focus:border-white/60"
        />
        {onSelectSearchResult && search.trim() !== "" && (
          <ul
            data-testid="kot-search-results"
            className="absolute start-0 top-full z-30 mt-1 max-h-72 w-full overflow-auto rounded-md border border-slate-200 bg-white text-start text-sm text-[#081b3f] shadow-lg"
          >
            {(searchResults ?? []).length === 0 ? (
              <li className="px-3 py-2 text-slate-500">No matching open KOT today</li>
            ) : (
              (searchResults ?? []).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-start hover:bg-slate-100"
                    onClick={() => onSelectSearchResult(r.id)}
                  >
                    <span className="font-semibold">{r.kot_no}</span>
                    {r.detail && <span className="ms-2 text-xs text-slate-500">{r.detail}</span>}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <div className="hidden flex-1 md:block" />

      <div className="shrink-0 sm:relative">
        <button
          type="button"
          onClick={() => setOrdersOpen((o) => !o)}
          title="Active Orders (Takeaway / Delivery / Online)"
          aria-pressed={ordersOpen}
          className={`${activeOrdersButton} relative`}
        >
          <ClipboardList size={15} />
          <span className="hidden sm:inline">Active Orders</span>
          {activeOrders.length + heldOrders.length > 0 && (
            <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-[#081b3f]">
              {activeOrders.length + heldOrders.length}
            </span>
          )}
        </button>

        {ordersOpen && <div className="fixed inset-0 z-20" aria-hidden onClick={() => setOrdersOpen(false)} />}
        {ordersOpen && (
          <div className="absolute inset-x-2 top-full z-30 mt-2 overflow-hidden sm:inset-x-auto sm:start-0 sm:w-80 rounded-md border border-slate-200 bg-white text-start text-[#081b3f] shadow-lg">
            <div className="border-b border-slate-100 px-4 py-2.5">
              <p className="text-sm font-bold">Active Orders</p>
              <p className="text-[11px] text-slate-500">Takeaway / Delivery / Online tickets not yet billed</p>
            </div>
            <div className="max-h-80 space-y-1 overflow-y-auto p-2">
              {heldOrders.length > 0 && onResumeHeld && (
                <div data-testid="held-orders" className="space-y-1 pb-1">
                  <p className="px-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">Held</p>
                  {heldOrders.map((held) => (
                    <div key={held.id} className="flex items-stretch gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onResumeHeld(held.id);
                          setOrdersOpen(false);
                        }}
                        aria-label={`Resume held ${held.label || held.id}`}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-start transition hover:border-amber-400 active:bg-amber-100"
                      >
                        <span className="min-w-0">
                          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">Held</span>
                          <span className="mt-0.5 block truncate text-sm font-semibold">{held.label || `Order ${held.id}`}</span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-slate-500">
                          {held.item_count} item{held.item_count === 1 ? "" : "s"} · {new Date(held.created_at.endsWith("Z") ? held.created_at : `${held.created_at}Z`).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </button>
                      {onDeleteHeld && (
                        <button
                          type="button"
                          onClick={() => onDeleteHeld(held.id)}
                          aria-label={`Delete held ${held.label || held.id}`}
                          title="Discard held order"
                          className="flex w-11 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                  <hr className="border-slate-100" />
                </div>
              )}
              {activeOrders.length === 0 && heldOrders.length === 0 && (
                <p className="px-2 py-4 text-center text-sm text-slate-400">No active tickets right now.</p>
              )}
              {activeOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    onResumeOrder(order.id);
                    setOrdersOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 text-start transition hover:border-[#0146AD] hover:bg-blue-50 active:bg-blue-100"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                        {order.order_type_name || "Order"}
                      </span>
                      {order.billing_state === "partially_billed" && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700">
                          Partly billed
                        </span>
                      )}
                      {order.is_cod && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-700">COD</span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-semibold">
                      {order.token_number ? `Token ${order.token_number}` : order.kot_no}
                      {order.customer_name ? ` · ${order.customer_name}` : ""}
                    </span>
                    {order.driver_name && (
                      <span className="block truncate text-xs text-slate-500">{order.driver_name}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm font-bold text-[#0D47A1]">{currencySign()}{formatMoney(order.grand_total)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!isWaiter && (
        <button type="button" onClick={onOpenItem} title="Open Item" className={iconGhostButton}>
          <UtensilsCrossed size={16} />
        </button>
      )}

      {onOpenShiftManager && (
      <button
        type="button"
        onClick={onOpenShiftManager}
        title={shiftStatus === "open" ? "Shift is open -- manage cash drawer" : "Open a shift to start taking cash payments"}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-2 text-white transition-colors ${
          shiftStatus === "open"
            ? "bg-emerald-500/25 hover:bg-emerald-500/35"
            : "bg-red-500/25 hover:bg-red-500/35"
        }`}
      >
        <Wallet size={16} />
      </button>
      )}

      <button type="button" onClick={onReprintKot} title="Reprint KOT (F3)" className={iconGhostButton}>
        <Printer size={16} />
      </button>

      {onOpenBillHistory && (
        <button type="button" onClick={onOpenBillHistory} title="Reprint Bill" aria-label="Reprint Bill" className={iconGhostButton}>
          <Receipt size={16} />
        </button>
      )}

      <button
        type="button"
        onClick={toggleFullscreen}
        title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        className={iconGhostButton}
      >
        {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
      </button>

      <div className="shrink-0 sm:relative">
        <button
          type="button"
          onClick={() => setSettingsOpen((o) => !o)}
          title="POS options"
          aria-pressed={settingsOpen}
          className={iconGhostButton}
        >
          <Settings size={16} />
        </button>

        {settingsOpen && (
          <div className="absolute end-2 top-full z-30 mt-2 w-64 overflow-hidden sm:end-0 rounded-md border border-slate-200 bg-white text-start text-[#081b3f] shadow-lg">
            <div className="border-b border-slate-100 px-4 py-2.5">
              <p className="text-sm font-bold">POS Options</p>
            </div>
            <div className="space-y-1 p-2">
              <label className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={showImages}
                  onChange={onToggleShowImages}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Show Image
              </label>

              <div className="px-2 py-2">
                <p className="mb-1.5 text-sm font-medium">Language</p>
                <div className="flex gap-1.5">
                  {LANGUAGE_OPTIONS.map((option) => (
                    <button
                      key={option.code}
                      type="button"
                      onClick={() => setLanguage(option.code)}
                      className={`flex-1 rounded-md border px-2 py-1.5 text-xs font-semibold transition ${
                        language === option.code
                          ? "border-[#0146AD] bg-[#0146AD] text-white"
                          : "border-slate-300 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {PLACEHOLDER_OPTIONS.map((label) => (
                <label
                  key={label}
                  className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium hover:bg-slate-50"
                >
                  <input type="checkbox" disabled className="h-4 w-4 rounded border-slate-300" />
                  {label}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

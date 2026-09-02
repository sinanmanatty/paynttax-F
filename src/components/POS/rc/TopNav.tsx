import { useEffect, useState } from "react";
import { Printer, PlusCircle, Search, Settings, UtensilsCrossed, Maximize, Minimize } from "lucide-react";
import { useAuthStore } from "../../../store/authStore";

type Props = {
  search: string;
  onSearchChange: (value: string) => void;

  onNewOrder: () => void;
  onReprintKot: () => void;
  onOpenItem: () => void;

  showImages: boolean;
  onToggleShowImages: () => void;
};

// Primary action -- New Order (F1) is the one shortcut a waiter/cashier
// reaches for constantly, so it gets the only solid-fill treatment in the
// header (everything else is ghost/ico-only) to stay the obvious first
// target at a glance.
const primaryButton =
  "flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-400";

// Secondary actions -- ghost/semi-transparent so they read as part of the
// blue header chrome rather than competing white pills.
const ghostButton =
  "flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-sm font-medium text-white transition-colors hover:bg-white/20";

// Icon-only ghost buttons (Fullscreen, Settings) -- no border, just a
// hover fill, so they sit quietly at the far right.
const iconGhostButton =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg p-2 text-white transition-colors hover:bg-white/15";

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
  onNewOrder,
  onReprintKot,
  onOpenItem,
  showImages,
  onToggleShowImages,
}: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);
  // Open Item is money-adjacent (manual price entry) -- same gate as the
  // Discount button in CartPanel.tsx, waiter never sees it. Re-enforced
  // server-side too (KotRouteHandler.py::create_kot_handler).
  const isWaiter = useAuthStore((state) => state.staffRole === "waiter");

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
    <header className="flex items-center gap-2.5 border-b border-slate-200 bg-[#0D47A1] px-4 py-3 text-white">
      <span className="mr-1 shrink-0 text-xl font-extrabold tracking-tight">PAYNTAX POS</span>

      <button type="button" onClick={onNewOrder} className={primaryButton}>
        <PlusCircle size={15} />
        New Order
        <HotkeyBadge>F1</HotkeyBadge>
      </button>

      {!isWaiter && (
        <button type="button" onClick={onOpenItem} className={ghostButton}>
          <UtensilsCrossed size={15} />
          Open Item
        </button>
      )}

      <div className="relative w-64 shrink-0">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search KOT / Bill"
          className="h-9 w-full rounded-lg border border-transparent bg-white pl-9 pr-3.5 text-sm font-medium text-[#081b3f] placeholder:text-slate-400 outline-none focus:border-white/60"
        />
      </div>

      <div className="flex-1" />

      <button type="button" onClick={onReprintKot} className={ghostButton}>
        <Printer size={15} />
        Reprint KOT
        <HotkeyBadge>F3</HotkeyBadge>
      </button>


      <button
        type="button"
        onClick={toggleFullscreen}
        title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        className={iconGhostButton}
      >
        {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
      </button>

      <div className="relative shrink-0">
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
          <div className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-md border border-slate-200 bg-white text-left text-[#081b3f] shadow-lg">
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

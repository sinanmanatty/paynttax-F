// The one menu of the kitchen screen: what is set once per screen (order types, columns, when a ticket is late, sound)
// and what is rarely needed (refresh, full screen, log out). It keeps the bar free for the orders.
import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import StaffLogoutButton from "../../components/common/StaffLogoutButton";
import type { OrderFilter } from "../../utils/kdsTickets";
import KdsMenu from "./KdsMenu";
import type { Thresholds } from "./KdsTicket";

export type Layout = "2" | "3" | "4" | "scroll";

type Props = {
  /** The tickets of one kitchen, not the pass: only they are filtered, laid out and timed here. */
  station: boolean;
  orderTypes: { label: OrderFilter; text: string }[];
  orderFilter: OrderFilter;
  onOrderFilter: (filter: OrderFilter) => void;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  thresholds: Thresholds;
  /** true: saved. */
  onSaveThresholds: (thresholds: Thresholds) => Promise<boolean>;
  muted: boolean;
  onToggleSound: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onRefresh: () => void;
  canLogOut: boolean;
};

const CHOICE = "min-h-10 rounded px-2 text-sm font-semibold";
const choice = (on: boolean) => `${CHOICE} ${on ? "bg-neutral-200 text-neutral-900" : "bg-neutral-700 hover:bg-neutral-600"}`;
const ROW = "flex min-h-11 w-full items-center justify-between rounded px-2 text-left text-sm font-semibold hover:bg-neutral-700";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-b border-neutral-700 pb-3">
      <div className="mb-1.5 px-1 text-xs font-semibold text-neutral-400">{title}</div>
      {children}
    </div>
  );
}

export default function KdsScreenMenu({
  station, orderTypes, orderFilter, onOrderFilter, layout, onLayout, thresholds, onSaveThresholds, muted, onToggleSound,
  fullscreen, onToggleFullscreen, onRefresh, canLogOut,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(thresholds);
  const [saving, setSaving] = useState(false);
  const show = (next: boolean) => {
    if (next) setDraft(thresholds);
    setOpen(next);
  };
  const andClose = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const save = async () => {
    setSaving(true);
    const saved = await onSaveThresholds(draft);
    setSaving(false);
    if (saved) setOpen(false);
  };

  return (
    <KdsMenu label="Menu" icon={<Menu size={20} />} open={open} onOpenChange={show}>
      <div className="space-y-3">
        {station && (
          <>
            <Part title="Show orders">
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Order type">
                {orderTypes.map((type) => (
                  <button
                    key={type.label}
                    type="button"
                    aria-pressed={orderFilter === type.label}
                    onClick={andClose(() => onOrderFilter(type.label))}
                    className={choice(orderFilter === type.label)}
                  >
                    {type.text}
                  </button>
                ))}
              </div>
            </Part>
            <Part title="Tickets in a row">
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Layout">
                {(["2", "3", "4", "scroll"] as Layout[]).map((option) => (
                  <button key={option} type="button" aria-pressed={layout === option} onClick={() => onLayout(option)} className={choice(layout === option)}>
                    {option === "scroll" ? "List" : option}
                  </button>
                ))}
              </div>
            </Part>
            <Part title="Late after (minutes)">
              <div className="flex items-end gap-2 px-1">
                {([["caution_minutes", "Amber"], ["critical_minutes", "Red"]] as const).map(([key, label]) => (
                  <label key={key} className="min-w-0 flex-1 text-xs text-neutral-300">
                    {label}
                    <input
                      type="number"
                      min={1}
                      value={draft[key]}
                      onChange={(e) => setDraft((d) => ({ ...d, [key]: Number(e.target.value) || 1 }))}
                      className="mt-1 h-10 w-full rounded bg-neutral-900 px-2 text-sm text-white outline-none ring-1 ring-neutral-600 focus:ring-neutral-300"
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="h-10 rounded bg-emerald-700 px-3 text-sm font-semibold hover:bg-emerald-600 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </Part>
          </>
        )}
        <div>
          <button type="button" onClick={onToggleSound} title="For this screen only" className={ROW}>
            Sound <span className={muted ? "text-red-400" : "text-neutral-400"}>{muted ? "Off" : "On"}</span>
          </button>
          <button type="button" onClick={andClose(onToggleFullscreen)} className={ROW}>{fullscreen ? "Leave full screen" : "Full screen"}</button>
          {station && <button type="button" onClick={andClose(onRefresh)} className={ROW}>Refresh</button>}
          {canLogOut && <StaffLogoutButton label="Log out" className={ROW} />}
        </div>
      </div>
    </KdsMenu>
  );
}

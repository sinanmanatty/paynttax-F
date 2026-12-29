// One order on the kitchen screen. Cooking needs two taps: the dish (once when it starts, once when it is ready) or
// "All ready" for the whole ticket. What is rare (rush, hold, print again, sold out) waits behind the three dots, so
// that the dishes are what one reads from across the kitchen.
import { useState } from "react";
import { Check, MoreVertical } from "lucide-react";
import { nestKotItems } from "../../utils/cartAddons";
import { orderModeStyle, placeLabel, ticketFlags } from "../../utils/kdsTickets";
import KdsTicketBadges from "./KdsTicketBadges";

export type KOTItem = {
  id: number;
  product_id?: number | null;
  product_name: string;
  qty: number;
  unit: string;
  specification: string | null;
  line_status: string;
  kitchen_id: number | null;
  bundle_name?: string | null;
  parent_line_id?: number | null;
  /** The dish of this add-on, when another station cooks it. */
  addon_of?: string | null;
  /** Add-ons of this dish that another station (or none) prepares. */
  other_addons?: string[];
};

export type KOT = {
  id: number;
  kot_no: string;
  kot_date: string;
  table_name: string | null;
  order_type_name: string | null;
  order_mode?: string | null;
  order_meta_json?: { token_number?: string | null; priority?: string | null; allergy?: string | null } | null;
  narration: string | null;
  items: KOTItem[];
  is_held: boolean;
  billing_state?: string;
};

export type Thresholds = { caution_minutes: number; critical_minutes: number };

type Props = {
  kot: KOT;
  now: number;
  thresholds: Thresholds;
  soldOutIds: Set<number>;
  /** The dish whose tap is still on its way to the server. */
  busyItemId: number | null;
  /** A tap on the whole ticket is still on its way. */
  busy: boolean;
  formatElapsed: (ms: number) => string;
  formatLine: (line: { qty: number; unit: string; product_name: string }) => string;
  onAdvance: (item: KOTItem) => void;
  onUndo: (item: KOTItem) => void;
  onAllReady: () => void;
  onHold: () => void;
  onRush: () => void;
  onPrint: () => void;
  onSoldOut: (dish: { product_id: number; product_name: string }) => void;
};

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");
const MORE = "min-h-11 rounded bg-neutral-700 px-3 text-sm font-semibold hover:bg-neutral-600 disabled:opacity-50";

export default function KdsTicket({
  kot: k, now, thresholds, soldOutIds, busyItemId, busy, formatElapsed, formatLine,
  onAdvance, onUndo, onAllReady, onHold, onRush, onPrint, onSoldOut,
}: Props) {
  const [more, setMore] = useState(false);
  const mode = orderModeStyle(k);
  const place = placeLabel(k);
  const flags = ticketFlags(k);
  const rush = flags.priority === "rush";
  const elapsedMs = now - new Date(k.kot_date).getTime();
  const minutes = elapsedMs / 60000;
  const critical = !k.is_held && minutes >= thresholds.critical_minutes;
  const caution = !k.is_held && !critical && minutes >= thresholds.caution_minutes;
  const dishes = [...new Map(k.items.filter((i) => i.product_id != null && !soldOutIds.has(i.product_id))
    .map((i) => [i.product_id as number, i.product_name])).entries()];
  const choose = (action: () => void) => () => {
    setMore(false);
    action();
  };

  const dishText = (item: KOTItem, isAddon: boolean, ready: boolean) => (
    <span className="min-w-0 flex-1">
      <span className={cx("block text-lg font-semibold leading-snug", ready && "text-neutral-400 line-through")}>
        {isAddon && <span className="font-black text-sky-300">+ </span>}{formatLine(item)}
      </span>
      {item.specification && (
        <span className={cx("block text-sm font-semibold", ready ? "text-neutral-500 line-through" : "text-amber-300")}>{item.specification}</span>
      )}
      {item.addon_of && <span className="block text-xs font-semibold text-sky-300">Add-on of {item.addon_of}</span>}
      {(item.other_addons ?? []).length > 0 && (
        <span className="block text-xs text-sky-300">With {item.other_addons!.join(", ")} (other station)</span>
      )}
      {item.bundle_name && <span className="block text-xs font-semibold text-orange-400">[Combo: {item.bundle_name}]</span>}
      {item.product_id != null && soldOutIds.has(item.product_id) && (
        <span className="mt-1 inline-block rounded bg-red-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-200">Sold out</span>
      )}
    </span>
  );

  return (
    <section
      aria-label={k.kot_no}
      className={cx(
        "flex flex-col overflow-hidden rounded-lg border-2 bg-neutral-800 shadow transition-colors",
        critical ? "border-red-500" : caution ? "border-amber-500" : "border-neutral-600",
      )}
    >
      <div className={cx("flex items-center gap-2 py-1.5 pl-3 pr-1", k.is_held ? "bg-neutral-700" : mode.className)}>
        <div className="min-w-0 flex-1">
          {/* The table or the token is what the kitchen calls out: it stands alone, so that it is never cut off. */}
          <div className="truncate text-xl font-bold leading-tight">{place || mode.label}</div>
          <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-white/85">
            {place && <><span>{mode.label}</span><span aria-hidden>·</span></>}
            <span>{k.kot_no}</span>
            {k.is_held && <><span aria-hidden>·</span><span>On hold</span></>}
            {k.billing_state === "fully_billed" && (
              <span title="The guest has the bill. Cook it all the same." className="rounded border border-white/60 px-1 tracking-wide">BILLED</span>
            )}
          </div>
        </div>
        {/* Late: only the red behind the clock blinks. When the whole ticket did, half faded, it looked like one on hold. */}
        <span
          className={cx(
            "relative shrink-0 overflow-hidden rounded px-2 py-1 font-mono text-lg font-bold tabular-nums",
            critical ? "bg-red-800" : caution ? "bg-amber-400 text-black" : "bg-black/25",
          )}
        >
          {critical && <span aria-hidden className="absolute inset-0 bg-red-500 motion-safe:animate-pulse" />}
          <span className="relative">{formatElapsed(elapsedMs)}</span>
        </span>
        <button
          type="button"
          aria-label={`More for ${k.kot_no}`}
          aria-expanded={more}
          title="Rush, hold, print again, sold out"
          onClick={() => setMore(!more)}
          className="flex h-11 w-9 shrink-0 items-center justify-center rounded hover:bg-black/25"
        >
          <MoreVertical size={20} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-3">
        {more && (
          <div className="mb-3 space-y-3 rounded bg-neutral-900 p-2" role="group" aria-label={`Rare actions for ${k.kot_no}`}>
            <div className="flex gap-2">
              <button type="button" onClick={choose(onRush)} className={cx(MORE, "flex-1")}>{rush ? "No rush" : "Rush"}</button>
              {!k.is_held && <button type="button" onClick={choose(onHold)} disabled={busy} className={cx(MORE, "flex-1")}>Hold</button>}
              <button type="button" onClick={choose(onPrint)} className={cx(MORE, "flex-1")}>Print again</button>
            </div>
            {dishes.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-semibold text-neutral-400">Ran out of a dish?</div>
                <div className="flex flex-wrap gap-2">
                  {dishes.map(([product_id, product_name]) => (
                    <button
                      key={product_id}
                      type="button"
                      aria-label={`Mark ${product_name} sold out`}
                      onClick={choose(() => onSoldOut({ product_id, product_name }))}
                      className={MORE}
                    >
                      {product_name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <KdsTicketBadges flags={flags} />

        {k.narration && (
          <div className="mb-2 rounded border-l-2 border-amber-500 bg-neutral-900/60 px-2 py-1.5 text-sm text-amber-200">{k.narration}</div>
        )}

        <div className={cx("space-y-1.5", k.is_held && "opacity-50")}>
          {nestKotItems(k.items).map(({ line: item, isAddon }) => {
            const box = cx("flex min-h-12 items-center gap-2 rounded border-l-4 px-2.5 py-1.5", isAddon && "ml-5");
            if (item.line_status === "completed") {
              return (
                <div key={item.id} className={cx(box, "border-emerald-600 bg-emerald-950/30")}>
                  {dishText(item, isAddon, true)}
                  <button
                    type="button"
                    onClick={() => onUndo(item)}
                    disabled={busy || k.is_held}
                    title="Tapped Ready by mistake"
                    className="min-h-9 shrink-0 rounded px-2 text-xs font-semibold text-neutral-300 underline hover:text-white disabled:opacity-50"
                  >
                    Undo
                  </button>
                  <Check size={22} className="shrink-0 text-emerald-400" aria-label="Ready" />
                </div>
              );
            }
            const cooking = item.line_status === "in_progress";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onAdvance(item)}
                disabled={busyItemId === item.id || k.is_held}
                title={cooking ? "Tap when it is ready" : "Tap when you start it"}
                className={cx(
                  box, isAddon ? "w-[calc(100%-1.25rem)]" : "w-full", "text-left transition-colors",
                  cooking ? "border-amber-500 bg-amber-950/50 hover:bg-amber-900/50" : "border-transparent bg-neutral-700/60 hover:bg-neutral-700",
                )}
              >
                {dishText(item, isAddon, false)}
                {cooking ? (
                  <span className="shrink-0 rounded bg-amber-500 px-2 py-1 text-xs font-bold text-black">Cooking</span>
                ) : (
                  <span className="h-6 w-6 shrink-0 rounded-full border-2 border-neutral-400"><span className="sr-only">Pending</span></span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-auto pt-3">
          {k.is_held ? (
            <button
              type="button"
              onClick={onHold}
              disabled={busy}
              className="h-11 w-full rounded bg-neutral-200 text-base font-bold text-neutral-900 hover:bg-white disabled:opacity-50"
            >
              Resume
            </button>
          ) : (
            <button
              type="button"
              onClick={onAllReady}
              disabled={busy}
              title="Mark every dish ready and clear the ticket"
              className="h-11 w-full rounded bg-emerald-700 text-base font-bold hover:bg-emerald-600 disabled:opacity-50"
            >
              All ready
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

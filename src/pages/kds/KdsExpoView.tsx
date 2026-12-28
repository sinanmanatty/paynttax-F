// The pass (expo): every station's dishes of a table on one card, so the runner serves them together. A card leaves
// when it is marked served, not when the kitchen is done.
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useVersionedPoll } from "../../hooks/useVersionedPoll";
import { nestKotItems } from "../../utils/cartAddons";
import { getExpoQueue, setKotServed } from "../../services/creations/kotMasterService";
import { expoCards, type ExpoCard, type ExpoKot } from "../../utils/expoTickets";
import { isKdsStale } from "../../utils/kdsPolling";
import { orderModeStyle, placeLabel } from "../../utils/kdsTickets";
import KdsTicketBadges from "./KdsTicketBadges";

type Props = {
  now: number;
  onNewReady: () => void;
  formatElapsed: (ms: number) => string;
  formatLine: (line: { qty: number; unit: string; product_name: string }) => string;
};

const DOT: Record<string, string> = { pending: "bg-neutral-500", in_progress: "bg-amber-400", completed: "bg-emerald-400" };
const STAGE: Record<string, string> = { pending: "Waiting", in_progress: "Cooking", completed: "Ready" };

export default function KdsExpoView({ now, onNewReady, formatElapsed, formatLine }: Props) {
  const [kots, setKots] = useState<ExpoKot[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const { reload, lastAnswerAt, failed } = useVersionedPoll(getExpoQueue, (state) => setKots(state.data ?? []));
  const cards = useMemo(() => expoCards(kots), [kots]);

  // A chime when a card becomes complete, not for those complete when the screen opens.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (lastAnswerAt === null) return;
    const ready = new Set(cards.filter((c) => c.ready).map((c) => c.key));
    if (known.current && [...ready].some((key) => !known.current!.has(key))) onNewReady();
    known.current = ready;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the cards change
  }, [cards, lastAnswerAt === null]);

  const mark = async (ids: number[], served: boolean) => {
    for (const id of ids) await setKotServed(id, served);
  };
  const serve = async (card: ExpoCard) => {
    const ids = card.rounds.map((k) => k.id);
    const label = placeLabel(card.rounds[0]) || card.rounds[0].kot_no;
    setBusy(card.key);
    try {
      await mark(ids, true);
      toast.success(
        (t) => (
          <span>
            {label} served{" "}
            <button
              type="button"
              className="ml-2 font-bold underline"
              onClick={() => {
                toast.dismiss(t.id);
                mark(ids, false).then(reload).catch(() => toast.error("Could not bring the ticket back"));
              }}
            >
              Undo
            </button>
          </span>
        ),
        { duration: 8000 },
      );
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Not marked as served. Try again.");
    } finally {
      await reload();
      setBusy(null);
    }
  };

  return (
    <>
      {(isKdsStale(lastAnswerAt, now) || (failed && lastAnswerAt === null)) && (
        <div className="mb-4 rounded bg-red-700 px-4 py-3 text-base font-semibold" role="alert">
          No connection. Newer orders are missing on this screen. Trying again…
        </div>
      )}
      {cards.length === 0 ? (
        <div className="p-10 text-center text-neutral-400">
          {lastAnswerAt === null ? (failed ? "The orders are not loaded." : "Loading the pass…") : "Nothing on the pass."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map((card) => {
            const first = card.rounds[0];
            const mode = orderModeStyle(first);
            const notes = card.rounds.map((k) => k.narration).filter(Boolean);
            return (
              <section
                key={card.key}
                aria-label={placeLabel(first) || first.kot_no}
                className={`flex flex-col rounded-lg border-2 bg-neutral-800 p-3 shadow ${card.ready ? "border-emerald-500" : "border-neutral-600"}`}
              >
                <div className={`-mx-3 -mt-3 mb-2 flex items-center justify-between gap-2 rounded-t-md px-3 py-2 ${mode.className}`}>
                  <span className="truncate text-lg font-bold">{[mode.label, placeLabel(first)].filter(Boolean).join(" · ")}</span>
                  <span className="shrink-0 text-xs font-semibold">{card.rounds.map((k) => k.kot_no).join(", ")}</span>
                </div>
                <KdsTicketBadges flags={card.flags} />
                <div className="mb-2 flex items-center justify-between text-sm font-bold">
                  <span className="font-mono tabular-nums text-neutral-300">{formatElapsed(now - new Date(card.since).getTime())}</span>
                  <span className={card.ready ? "text-emerald-400" : "text-amber-300"}>{card.readyCount} of {card.total} ready</span>
                </div>
                {notes.map((note, i) => (
                  <div key={i} className="mb-2 rounded border-l-2 border-amber-500 bg-neutral-900/60 px-2 py-1.5 text-xs text-amber-200">{note}</div>
                ))}
                <div className="space-y-2">
                  {card.refires.map((r) => (
                    <div key={`refire-${r.id}`} className="flex items-center gap-2 rounded bg-white px-2 py-1.5 text-sm font-bold text-black">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.status === "completed" ? "bg-emerald-600" : "bg-amber-500"}`} />
                      <span className="min-w-0 flex-1">Refire: {formatLine(r)}</span>
                      <span className="text-xs">{r.status === "completed" ? "Ready" : "Cooking"}</span>
                    </div>
                  ))}
                  {card.stations.map((station) => (
                    <div key={station.name}>
                      <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">{station.name}</div>
                      {nestKotItems(station.items).map(({ line: item, isAddon }) => (
                        <div key={item.id} className={`${isAddon ? "ml-5 " : ""}mb-1 flex items-center gap-2 rounded bg-neutral-700/60 px-2 py-1.5 text-sm`}>
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[item.line_status] ?? "bg-neutral-500"}`} />
                          <span className="min-w-0 flex-1">
                            {isAddon && "+ "}{formatLine(item)}
                            {item.specification && <span className="block text-xs text-amber-300">{item.specification}</span>}
                          </span>
                          <span className="text-xs text-neutral-300">{STAGE[item.line_status] ?? item.line_status}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-auto pt-3">
                  <button
                    type="button"
                    disabled={!card.ready || busy !== null}
                    onClick={() => void serve(card)}
                    title={card.ready ? undefined : "Wait until every dish is ready"}
                    className="h-11 w-full rounded bg-emerald-700 text-sm font-bold uppercase tracking-wide hover:bg-emerald-600 disabled:bg-neutral-700 disabled:text-neutral-400"
                  >
                    Served
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

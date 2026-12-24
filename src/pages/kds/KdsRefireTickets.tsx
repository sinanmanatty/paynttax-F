// Dishes to cook a second time. They come before every new order: the guest already waited once.
import type { KotRefire } from "../../utils/kotRefire";

export type KitchenRefire = KotRefire & {
  table_name: string | null;
  order_type_name: string | null;
  order_mode?: string | null;
  order_meta_json?: { token_number?: string | null } | null;
};

type Props = {
  refires: KitchenRefire[];
  now: number;
  busyId: number | null;
  /** "3:20", the same clock as the order tickets. */
  formatElapsed: (ms: number) => string;
  formatLine: (line: { qty: number; unit: string; product_name: string }) => string;
  /** Table, or order type with its token. */
  labelOf: (refire: KitchenRefire) => string;
  onReady: (refire: KitchenRefire) => void;
};

export default function KdsRefireTickets({ refires, now, busyId, formatElapsed, formatLine, labelOf, onReady }: Props) {
  return refires.map((r) => (
    <section
      key={`refire-${r.id}`}
      aria-label={`Refire ${r.refire_no}`}
      className="flex flex-col rounded-lg border-4 border-white bg-neutral-800 p-3 shadow"
    >
      {/* White is used by nothing else on this screen: blue to pink are order types, amber and red are lateness. */}
      <div className="-mx-3 -mt-3 mb-2 flex items-center justify-between gap-2 bg-white px-3 py-2 text-black">
        <span className="truncate text-lg font-black tracking-wide">REFIRE · {r.reason.toUpperCase()}</span>
        <span className="shrink-0 text-sm font-bold">{r.refire_no}</span>
      </div>
      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
        <span className="font-mono text-lg font-bold tabular-nums text-neutral-200">
          {formatElapsed(now - new Date(r.created_at).getTime())}
        </span>
        <span className="truncate font-semibold text-neutral-200">
          {labelOf(r)} · {r.kot_no}
        </span>
      </div>
      <div className="rounded bg-neutral-700/60 px-2 py-2">
        <div className="text-lg font-bold">{formatLine(r)}</div>
        {r.specification && <div className="text-sm text-amber-300">{r.specification}</div>}
        {r.note && <div className="mt-1 text-sm font-semibold text-white">Note: {r.note}</div>}
      </div>
      <div className="mt-1.5 text-xs text-neutral-400">Cook again. Approved by {r.approved_by || "manager"}.</div>
      <div className="mt-auto pt-3">
        <button
          type="button"
          onClick={() => onReady(r)}
          disabled={busyId === r.id}
          className="h-11 w-full rounded bg-emerald-700 text-sm font-bold uppercase tracking-wide hover:bg-emerald-600 disabled:opacity-50"
        >
          Refire ready
        </button>
      </div>
    </section>
  ));
}

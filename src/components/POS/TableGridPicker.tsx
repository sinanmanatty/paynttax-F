// Shared touch-friendly table grid -- occupied (red, running KOT count +
// total) vs available (green) states. Extracted from WaiterTableGrid.tsx
// (2026-09-04) so the Cashier POS's OrderModeModal Dine In picker shows
// the exact same at-a-glance visual the waiter's /waiter table grid
// already used, instead of blind Section/Table <Select> dropdowns. Pure
// presentational -- callers own data-fetching, section filtering, and
// what happens on select (navigate for the waiter, set form.tableId for
// the cashier).
//
// 2026-09-04: added section/zone grouping (a distinct header rendered
// above each `section_name` bucket -- large floors read as "Patio" /
// "Main Hall" clusters instead of one flat wall of cards) and seat
// capacity (`number_of_chairs`, already stored on kot_tables and already
// returned by GET /tables -- just wasn't wired through to this grid or
// its callers' row-mapping until now). Each table card stays a single
// button -- no sub-buttons -- so it remains one massive touch target.
import { kotHasNoActiveItems, kotOpenAmount } from "../../utils/kotOpenAmount";
import type { LoadStatus } from "../../utils/loadStatus";
import { currencySign } from "../../utils/currency";

export type TableGridRow = {
  id: number;
  name: string;
  floor_name?: string | null;
  section_name?: string | null;
  number_of_chairs?: number | null;
  // Owning branch (null/undefined == historical unassigned table).
  branch_id?: number | null;
};

export type ActiveKot = {
  id: number;
  kot_no?: string;
  table_id: number | null;
  is_cancelled: boolean;
  merged_into_kot_id?: number | null;
  billing_state: "not_billed" | "partially_billed" | "fully_billed";
  grand_total: number;
  unbilled_grand_total?: number | null;
  // Present on the KOT list payload; used to ignore KOTs whose every line is cancelled.
  items?: Array<{ line_status?: string | null; qty?: number | string | null }>;
};

export function kotsForTable(activeKots: ActiveKot[], tableId: number) {
  return activeKots.filter(
    (k) =>
      k.table_id === tableId &&
      !k.is_cancelled &&
      k.merged_into_kot_id == null &&
      k.billing_state !== "fully_billed" &&
      !kotHasNoActiveItems(k),
  );
}

// Buckets tables by section_name, preserving first-seen order (DB/API
// order, not re-sorted alphabetically) so the grouping matches however
// the floor plan was set up in admin. Tables with no section_name land
// in a trailing "Other Tables" bucket instead of being dropped.
const UNASSIGNED_LABEL = "Other Tables";

function groupBySection(tables: TableGridRow[]) {
  const groups = new Map<string, TableGridRow[]>();
  for (const table of tables) {
    const key = table.section_name?.trim() || UNASSIGNED_LABEL;
    const bucket = groups.get(key);
    if (bucket) bucket.push(table);
    else groups.set(key, [table]);
  }
  // Push the unassigned bucket to the end regardless of when it was
  // first seen -- named sections should read first.
  const entries = Array.from(groups.entries());
  entries.sort((a, b) => {
    if (a[0] === UNASSIGNED_LABEL) return 1;
    if (b[0] === UNASSIGNED_LABEL) return -1;
    return 0;
  });
  return entries;
}

type Props = {
  tables: TableGridRow[];
  activeKots: ActiveKot[];
  // Highlights the currently-picked table (cashier use -- re-opening the
  // modal to edit covers should show which table is already chosen).
  // Waiter grid doesn't pass this since it navigates away on select.
  selectedTableId?: number | null;
  onSelectTable: (table: TableGridRow) => void;
  emptyMessage?: string;
  // Request lifecycle of `tables`. "No tables" is only shown once the request
  // succeeded ("ready"); loading and failed requests get their own message.
  status?: LoadStatus;
  onRetry?: () => void;
  className?: string;
  // Column breakpoints -- the cashier's OrderModeModal renders this inside
  // a max-w-2xl dialog (2/3/4 cols is already plenty), while the waiter's
  // full-width /waiter page has a whole phone/tablet viewport to spend, so
  // it passes a wider ladder. Callers own their own breakpoints instead of
  // this component guessing available width from a media query.
  columnsClassName?: string;
};

export default function TableGridPicker({
  tables,
  activeKots,
  selectedTableId = null,
  onSelectTable,
  emptyMessage = "No tables configured yet.",
  status = "ready",
  onRetry,
  className = "",
  columnsClassName = "grid-cols-2 sm:grid-cols-3 md:grid-cols-4",
}: Props) {
  const groups = groupBySection(tables);

  return (
    <div className={className}>
      {groups.map(([sectionName, sectionTables]) => (
        <div key={sectionName} className="mb-4 last:mb-0">
          {/* Only worth a header when there's more than one bucket --
              a single-section floor (or a caller that already filters to
              one section, e.g. OrderModeModal's pill filter) shouldn't
              show a redundant heading above every card. */}
          {groups.length > 1 && (
            <h3 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">
              {sectionName}
            </h3>
          )}
          <div className={`grid ${columnsClassName} gap-4`}>
            {sectionTables.map((table) => {
              const running = kotsForTable(activeKots, table.id);
              const occupied = running.length > 0;
              const total = running.reduce((sum, k) => sum + kotOpenAmount(k), 0);
              const selected = selectedTableId === table.id;

              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => onSelectTable(table)}
                  // 2026-09-08 restyle: white card + colored top-border +
                  // status pill instead of a solid traffic-light fill --
                  // easier on the eyes across a long shift and reads fine
                  // in a dim dining room, while the top-border still gives
                  // the at-a-glance color scan a waiter needs across a
                  // 20-table floor. Single button, no nested sub-buttons --
                  // the whole card stays one touch target.
                  // 2026-09-04: slightly denser (was min-h-112/p-3) -- more
                  // tables fit per screen on NewOrderModal.tsx's full-screen
                  // grid_cols-8 desktop layout without scrolling.
                  className={`relative flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-2xl border-t-4 bg-white p-3 text-center shadow-sm transition active:scale-95 ${
                    occupied ? "border-t-red-500" : "border-t-emerald-500"
                  } ${selected ? "ring-4 ring-[#0D47A1] ring-offset-2" : "ring-1 ring-slate-100"}`}
                >
                  <span
                    className={`absolute end-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      occupied ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${occupied ? "bg-red-500" : "bg-emerald-500"}`} />
                    {occupied ? "Occupied" : "Available"}
                  </span>
                  {/* Table number is the dominant element on the card --
                      seats/floor are secondary context, dimmed and shrunk
                      so the number wins the eye. */}
                  <span className="mt-3 text-2xl font-extrabold text-slate-900">{table.name}</span>
                  {(table.number_of_chairs != null || table.floor_name) && (
                    <span className="text-[11px] font-medium text-slate-400">
                      {table.number_of_chairs != null
                        ? `${table.number_of_chairs} Seat${table.number_of_chairs === 1 ? "" : "s"}`
                        : ""}
                      {table.number_of_chairs != null && table.floor_name ? " · " : ""}
                      {table.floor_name || ""}
                    </span>
                  )}
                  {occupied && (
                    <span className="text-xs font-semibold text-slate-500">
                      {running.length} KOT{running.length > 1 ? "s" : ""} · {currencySign()}{total.toFixed(0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {tables.length === 0 && status === "loading" && (
        <div role="status" className="p-10 text-center text-slate-400">
          Loading tables...
        </div>
      )}
      {tables.length === 0 && status === "error" && (
        <div role="alert" className="p-10 text-center text-red-600">
          <p>Could not load tables.</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 h-10 rounded-md border border-red-300 bg-red-50 px-4 text-sm font-bold text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      )}
      {tables.length === 0 && status === "ready" && (
        <div className="p-10 text-center text-slate-400">{emptyMessage}</div>
      )}
    </div>
  );
}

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
import { useEffect, useState } from "react";
import { kotHasNoActiveItems, openOrderAmount } from "../../utils/kotOpenAmount";
import type { LoadStatus } from "../../utils/loadStatus";
import { currencySign, formatMoney } from "../../utils/currency";
import { currencyDecimals } from "../../utils/money";
import { billRequested, coversOf, occupiedFor } from "../../utils/tableFloor";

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
  pos_order_id?: number | null;
  order_charges_total?: number | null;
  // Present on the KOT list payload; used to ignore KOTs whose every line is cancelled.
  items?: Array<{ line_status?: string | null; qty?: number | string | null; kitchen_id?: number | null }>;
  // Staff login that rang the order in (null for the owner account / older KOTs); drives the waiter's ready alert.
  created_by_user_id?: number | null;
  kot_date?: string | null;
  /** The waiter told the cashier that the guest wants the bill. */
  bill_requested_at?: string | null;
  order_meta_json?: { cover_count?: number | string | null; token_number?: string | null } | null;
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
  // "stacked" (default): every section is a heading above its own grid. "rail": sections become a left-hand
  // list (All + one entry per section) and the grid shows the picked section only. Only applies when there is
  // more than one section.
  sectionLayout?: "stacked" | "rail";
  // Shorter table cards (phones / dense floors). Default keeps the original card height.
  compact?: boolean;
  // table id -> number of KOTs whose food the kitchen has marked ready and the waiter has not opened yet.
  // Shows a "Food ready" tag on that table's card (waiter screen only).
  readyCountByTable?: ReadonlyMap<number, number>;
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
  sectionLayout = "stacked",
  compact = false,
  readyCountByTable,
}: Props) {
  const groups = groupBySection(tables);
  // The occupied time moves on although nothing new comes from the server.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [activeSection, setActiveSection] = useState<string>("all");
  const railMode = sectionLayout === "rail" && groups.length > 1;
  const pickedSection = railMode && groups.some(([name]) => name === activeSection) ? activeSection : "all";

  const renderTable = (table: TableGridRow) => {
              const running = kotsForTable(activeKots, table.id);
              const occupied = running.length > 0;
              const total = openOrderAmount(running);
              const selected = selectedTableId === table.id;
              const covers = coversOf(running);
              const since = occupiedFor(running, now);
              const wantsBill = billRequested(running);
              const readyCount = readyCountByTable?.get(table.id) ?? 0;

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
                  className={`relative flex flex-col items-center justify-center text-center shadow-sm transition active:scale-95 border-t-4 bg-white ${compact ? "min-h-[76px] gap-0.5 rounded-xl p-2 lg:min-h-[112px] lg:gap-1 lg:p-3.5" : "min-h-[104px] gap-1 rounded-2xl p-3"} ${
                    occupied ? "border-t-red-500" : "border-t-emerald-500"
                  } ${selected ? "ring-4 ring-[#0D47A1] ring-offset-2" : readyCount > 0 ? "ring-2 ring-emerald-500" : "ring-1 ring-slate-100"}`}
                >
                  <span
                    className={`absolute flex items-center gap-1 rounded-full font-bold ${compact ? "end-1.5 top-1.5 px-1.5 py-px text-[9px] lg:end-2 lg:top-2 lg:px-2 lg:py-0.5 lg:text-xs" : "end-2 top-2 px-2 py-0.5 text-[10px]"} ${
                      occupied ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${occupied ? "bg-red-500" : "bg-emerald-500"}`} />
                    {occupied ? "Occupied" : "Available"}
                  </span>
                  {/* Table number is the dominant element on the card --
                      seats/floor are secondary context, dimmed and shrunk
                      so the number wins the eye. */}
                  <span className={`font-extrabold text-slate-900 ${compact ? "mt-3 text-xl lg:mt-4 lg:text-[27px]" : "mt-3 text-2xl"}`}>{table.name}</span>
                  {(table.number_of_chairs != null || table.floor_name) && (
                    <span className={`font-medium text-slate-400 ${compact ? "text-[10px] lg:text-[13px]" : "text-[11px]"}`}>
                      {table.number_of_chairs != null
                        ? `${table.number_of_chairs} Seat${table.number_of_chairs === 1 ? "" : "s"}`
                        : ""}
                      {table.number_of_chairs != null && table.floor_name ? " · " : ""}
                      {table.floor_name || ""}
                    </span>
                  )}
                  {readyCount > 0 && (
                    <span
                      role="status"
                      className={`animate-pulse rounded-full bg-emerald-600 font-bold text-white ${compact ? "px-2 py-0.5 text-[10px] lg:text-xs" : "px-2.5 py-0.5 text-xs"}`}
                    >
                      Food ready{readyCount > 1 ? ` · ${readyCount}` : ""}
                    </span>
                  )}
                  {wantsBill && (
                    <span role="status" className={`rounded-full bg-amber-400 font-bold text-amber-950 ${compact ? "px-2 py-0.5 text-[10px] lg:text-xs" : "px-2.5 py-0.5 text-xs"}`}>
                      Bill requested
                    </span>
                  )}
                  {occupied && (
                    <span className={`font-semibold text-slate-500 ${compact ? "text-[11px] lg:text-[13px]" : "text-xs"}`}>
                      {running.length} KOT{running.length > 1 ? "s" : ""} · {currencySign()}{currencyDecimals() === 3 ? formatMoney(total) : total.toFixed(0)}
                    </span>
                  )}
                  {occupied && (covers || since) && (
                    <span className={`font-medium text-slate-500 ${compact ? "text-[10px] lg:text-[13px]" : "text-[11px]"}`}>
                      {[covers && `${covers} guest${covers === 1 ? "" : "s"}`, since].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </button>
              );
  };

  const railNav = (
    <nav
      aria-label="Table sections"
      className="sticky top-16 flex max-h-[calc(100dvh-5rem)] w-24 shrink-0 flex-col gap-1 self-start overflow-y-auto rounded-xl bg-white p-1.5 shadow-sm sm:w-32 md:w-40 lg:w-52 lg:p-2.5"
    >
      {[["all", "All", tables.length] as const, ...groups.map(([name, ts]) => [name, name, ts.length] as const)].map(
        ([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveSection(key)}
            className={`flex min-h-11 flex-col items-start justify-center rounded-lg px-2 py-1.5 text-left text-xs font-bold sm:text-sm lg:min-h-[60px] lg:px-3.5 lg:text-[17px] ${
              pickedSection === key ? "bg-[#0D47A1] text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span className="line-clamp-2 break-words">{label}</span>
            <span className={`text-[10px] font-semibold lg:text-[13px] ${pickedSection === key ? "text-white/80" : "text-slate-400"}`}>
              {count} table{count === 1 ? "" : "s"}
            </span>
          </button>
        ),
      )}
    </nav>
  );
  const railTables =
    pickedSection === "all"
      ? groups.flatMap(([, ts]) => ts)
      : groups.find(([name]) => name === pickedSection)?.[1] ?? [];

  if (railMode) {
    return (
      <div className={`flex items-start gap-2 ${className}`}>
        {railNav}
        <div className={`grid min-w-0 flex-1 gap-2 lg:gap-3 ${columnsClassName}`}>{railTables.map(renderTable)}</div>
      </div>
    );
  }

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
            {sectionTables.map(renderTable)}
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

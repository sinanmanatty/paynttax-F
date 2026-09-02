import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuthStore } from "../../../store/authStore";
import { Eye, Printer } from "lucide-react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import DeleteConfirmPopup from "../../../components/common/DeleteConfirmPopup";
import {
  KotCheckbox,
  KotDataTable,
  KotEmptyIllustration,
  KotFilterActions,
  KotListPageShell,
  KotPagination,
  KotSelect,
  type KotColumn,
} from "../../../components/Billing/kotMasters/KotListPageParts";
import {
  getKotById,
  getKots,
  mergeKots,
  updateKotItemStatus,
  updateKotStatus,
} from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";
import { isKotBillable as isKotBillableShared } from "../../../utils/kotBilling";
import { printKotTicket } from "../../../utils/kotPrint";
import { calcTaxLine } from "../../../utils/taxCalculation";

interface KotRow {
  id: number;
  kot_no: string;
  kot_date: string;
  status: string;

  order_type_id?: number | null;
  order_type_name?: string | null;

  customer_id?: number | null;
  customer_name?: string | null;
  phone?: string | null;
  email?: string | null;
  trn_no?: string | null;

  employee_id?: number | null;
  employee_name?: string | null;

  floor_name?: string | null;
  section_name?: string | null;
  table_id?: number | null;
  table_name?: string | null;
  table_no?: string | null;

  sub_total?: number | null;
  tax_amount?: number | null;
  grand_total?: number | null;
  tax_mode?: string | null;
  narration?: string | null;

  items?: KotItemRow[];
  merged?: boolean;
  is_merged?: boolean;
  merged_source_kot_ids?: { id: number; kot_no: string }[] | null;
  merged_into_kot_id?: number | null;

  // Cancellation is a flag now, not a status value — see the 2026-08 KOT
  // status collapse (backend: models/billing/KotModel.py).
  is_cancelled?: boolean;
  // Computed on the backend from item qty/billed_qty
  // (KotRepository.get_kot_billing_state) — never a status value either.
  billing_state?: "not_billed" | "partially_billed" | "fully_billed" | null;
}

interface KotItemRow {
  id?: number;
  product_id?: number | null;
  product_name?: string | null;
  product_code?: string | null;
  qty?: number | string | null;
  unit?: string | null;
  rate?: number | string | null;
  tax_pct?: number | string | null;
  amount?: number | string | null;
  tax_amt?: number | string | null;
  total?: number | string | null;
  specification?: string | null;
  discount_pct?: number | string | null;
  billed_qty?: number | string | null;
  line_status?: string | null;
}

type LineStatus = "pending" | "in_progress" | "completed" | "cancelled";

const LINE_STATUS_OPTIONS: { label: string; value: LineStatus }[] = [
  { label: "Pending", value: "pending" },
  { label: "InProgress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
];

// pending | completed — the only two KOT.status values as of the 2026-08
// status collapse (backend: models/billing/KotModel.py). Cancel and merge
// are no longer status values (is_cancelled / merged_into_kot_id), so
// they're not part of this type — see KotFilterValue below for how the
// "Search By" filter still lets an operator find cancelled/merged tickets.
type KotStatus = "pending" | "completed";

// "Search By" filter options. "cancelled" and "merged" aren't real
// KOT.status values anymore, but they're kept here as filter-only pseudo-
// values (see filteredRows below) since operators still think of "show me
// the cancelled ones" / "show me the merged ones" as a status-like search.
type KotFilterValue = "all" | KotStatus | "cancelled" | "merged";

type SearchFilter = KotFilterValue;

const PAGE_SIZE = 10;

export default function KOTListPage() {
  const isWaiter = useAuthStore((state) => state.staffRole === "waiter");
  const [rows, setRows] = useState<KotRow[]>([]);

  const [searchBy, setSearchBy] = useState<SearchFilter>("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [includeCancelled, setIncludeCancelled] = useState(true);
  const [mergedKots, setMergedKots] = useState(false);

  const [appliedSearchBy, setAppliedSearchBy] =
    useState<SearchFilter>("all");
  const [appliedIncludeCancelled, setAppliedIncludeCancelled] = useState(true);
  const [appliedMergedKots, setAppliedMergedKots] = useState(false);

  const [page, setPage] = useState(1);

  const [expandedKotId, setExpandedKotId] = useState<number | null>(null);
  const [detailsCache, setDetailsCache] = useState<Record<number, KotRow>>({});
  const [loadingDetailsId, setLoadingDetailsId] = useState<number | null>(null);

  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Explicit widthClassName + align per column (KotColumn — extends the
  // shared Column<T> type, see KotListPageParts.tsx). Percentages, not
  // fixed px, on purpose: fixed px on 7 columns left one column (whichever
  // had no explicit width) silently absorbing 100% of whatever was left
  // over under `table-fixed` — on a wide viewport that's a huge empty gap,
  // which is exactly the "excessive whitespace" complaint this replaces.
  // Percentages summing to 100% distribute proportionally across the full
  // table width instead, so there's no leftover to dump anywhere. Ratios
  // below are approximated from a ~110/160/110/110/100/100/120px target
  // (Kot No./Date/Status/Order Type/Employee/Tables/Net Amount) scaled to
  // sum to 100 — Date (longest fixed content, a full local timestamp) and
  // Net Amount (needs right-aligned room for larger figures) get the two
  // largest shares.
  const kotColumns: KotColumn<KotRow>[] = [
    {
      key: "kot_no",
      label: "KOT No.",
      widthClassName: "w-[10%]",
      render: (row) => (
        <div className="flex items-center gap-2">
          <span>{row.kot_no}</span>

          {row.is_merged && (
            <span
              title="Merged KOT — cannot edit"
              className="inline-flex rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700"
            >
              Merged
            </span>
          )}
        </div>
      ),
    },
    {
      key: "kot_date",
      label: "Date",
      widthClassName: "w-[16%]",
      render: (row) => formatDateTime(row.kot_date),
    },
    {
      key: "status",
      label: "Status",
      widthClassName: "w-[10%]",
      align: "center",
      render: (row) => <KotStatusBadge row={row} />,
    },
    {
      key: "order_type_name",
      label: "Order Type",
      widthClassName: "w-[12%]",
      render: (row) => row.order_type_name || "-",
    },
    {
      key: "employee_name",
      label: "Employee",
      widthClassName: "w-[12%]",
      render: (row) => row.employee_name || "-",
    },
    {
      key: "table_no",
      label: "Tables",
      widthClassName: "w-[12%]",
      render: (row) => row.table_name || row.table_no || "-",
    },
    {
      key: "grand_total",
      label: "Net Amount",
      // Explicit user spec (2026-08-24, exact percentages given): Kot No.
      // 10 / Date 16 / Status 10 / Order Type 12 / Employee 12 / Tables 12
      // / Net Amount 14 / Actions 14 — sums to 100. Actions is now also a
      // percentage column (was a fixed 80px), see KotListPageParts.tsx.
      widthClassName: "w-[14%]",
      align: "right",
      render: (row) => (
        <span className="block text-right">
          {getKotGrandTotal(row).toFixed(2)}
        </span>
      ),
    },
  ];

  // No date filter — every KOT for the tenant, unfiltered by date. Kept as
  // a function (not inlined) since it's also called after merge/status
  // actions that need a fresh list.
  const loadKots = async () => {
    try {
      const res = await getKots();
      const list = getResponseList<KotRow>(res);

      setRows(list);
    } catch (err) {
      console.log(err);
      setRows([]);
    }
  };

  useEffect(() => {
    loadKots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredRows = useMemo(() => {
    const visibleRows = rows
      .filter((row) => {
        // "cancelled" / "merged" are filter-only pseudo-values (see
        // KotFilterValue) — they read is_cancelled / merged_into_kot_id
        // directly, not row.status, since neither is a status value
        // anymore.
        if (appliedSearchBy === "cancelled") return !!row.is_cancelled;
        if (appliedSearchBy === "merged") return isMergedKot(row);

        if (appliedSearchBy === "pending" || appliedSearchBy === "completed") {
          // A cancelled or merged-away ticket keeps whatever
          // pending/completed status it had when that happened — exclude
          // both from a plain pending/completed search so they only show
          // up under their own explicit "Cancelled"/"Merged" filter.
          return (
            normalizeStatus(row.status) === appliedSearchBy &&
            !row.is_cancelled &&
            !isMergedKot(row)
          );
        }

        // "all"
        return appliedIncludeCancelled || !row.is_cancelled;
      })
      .filter((row) => {
        // Consumed/source KOTs (absorbed into another ticket by a merge)
        // are hidden from the list by default, same as mysalebooks.com —
        // the target ticket already carries their combined amount, so
        // leaving the source visible too just duplicates it in the list.
        // "Merged KOTs" checked reveals them again for audit; explicitly
        // searching by "Cancelled" or "Merged" always shows them
        // regardless of the checkbox (that's explicit intent, not the
        // default view).
        if (appliedSearchBy === "merged" || appliedSearchBy === "cancelled") return true;
        return appliedMergedKots || !isMergedKot(row);
      });

    return [...visibleRows].sort((a, b) => {
      const aTime = getTimeValue(a.kot_date);
      const bTime = getTimeValue(b.kot_date);

      return sortOrder === "asc" ? aTime - bTime : bTime - aTime;
    });
  }, [
    appliedSearchBy,
    appliedIncludeCancelled,
    appliedMergedKots,
    rows,
    sortOrder,
  ]);

  const paginatedRows = filteredRows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));

  const handleShow = () => {
    setAppliedSearchBy(searchBy);
    setAppliedIncludeCancelled(includeCancelled);
    setAppliedMergedKots(mergedKots);
    setPage(1);
    loadKots();
  };

  const handleClear = () => {
    setSearchBy("all");
    setSortOrder("desc");

    setIncludeCancelled(true);
    setMergedKots(false);

    setAppliedSearchBy("all");
    setAppliedIncludeCancelled(true);
    setAppliedMergedKots(false);

    setPage(1);
    loadKots();
  };

  const loadFullKot = async (row: KotRow) => {
    const cached = detailsCache[row.id];
    if (cached) return cached;

    const res = await getKotById(row.id);
    const fullKot = res?.data?.data ?? row;

    setDetailsCache((prev) => ({ ...prev, [row.id]: fullKot }));

    return fullKot as KotRow;
  };

  const handleExpand = async (row: KotRow) => {
    if (expandedKotId === row.id) {
      setExpandedKotId(null);
      return;
    }

    setExpandedKotId(row.id);

    if (detailsCache[row.id]) return;

    try {
      setLoadingDetailsId(row.id);

      const res = await getKotById(row.id);

      setDetailsCache((prev) => ({
        ...prev,
        [row.id]: res?.data?.data ?? row,
      }));
    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.detail || "Failed to load KOT details",
      );
      setErrorPopup(true);
    } finally {
      setLoadingDetailsId(null);
    }
  };

  const handleStatusChange = async (row: KotRow, status: KotStatus) => {
    try {
      const res = await updateKotStatus(row.id, status);
      const updated = res?.data?.data;

      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, ...updated } : item,
        ),
      );

      if (updated) {
        setDetailsCache((prev) => ({ ...prev, [row.id]: updated }));
      }

      toast.success("KOT status updated");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.detail || "Failed to update KOT status",
      );
    }
  };

  const handleItemStatusChange = async (
    row: KotRow,
    itemId: number,
    status: LineStatus,
  ) => {
    try {
      const res = await updateKotItemStatus(row.id, itemId, status);
      const updated = res?.data?.data;

      if (updated) {
        setDetailsCache((prev) => ({ ...prev, [row.id]: updated }));
        setRows((prev) =>
          prev.map((item) =>
            item.id === row.id ? { ...item, ...updated } : item,
          ),
        );
      }

      toast.success("Item status updated");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.detail || "Failed to update item status",
      );
    }
  };

  const handlePrint = async (row: KotRow) => {
    try {
      const kot = await loadFullKot(row);
      printKotTicket(kot);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to print KOT");
    }
  };

  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [merging, setMerging] = useState(false);
  const mergeInFlight = useRef(false);

  const handleConfirmMerge = async (idsToMerge: number[], targetId: number) => {
    // React state updates aren't synchronous, so `merging` (state) can't
    // guard against a double-click landing before the first call's
    // synchronous validation below has run — that's what produced the
    // duplicate toast. A ref updates immediately, so it can.
    if (mergeInFlight.current) return;
    mergeInFlight.current = true;

    const compatibilityError = getMergeCompatibilityError(
      rows.filter((row) => idsToMerge.includes(row.id)),
    );

    if (compatibilityError) {
      toast.error(compatibilityError);
      mergeInFlight.current = false;
      return;
    }

    setMerging(true);
    try {
      const res = await mergeKots(idsToMerge, targetId);
      const merged = res?.data?.data;

      toast.success("KOTs merged successfully");
      setMergeModalOpen(false);
      setDetailsCache({});

      if (merged) {
        setExpandedKotId(merged.id);
      }

      await loadKots();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to merge KOTs");
    } finally {
      setMerging(false);
      mergeInFlight.current = false;
    }
  };

  return (
    <Layout>
      <KotListPageShell
        title="KOT List"
        description="View and open kitchen order tickets for this branch."
        contentClassName="p-4"
      >
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <KotSelect
            label="Search By"
            value={searchBy}
            onChange={(value) => setSearchBy(value as SearchFilter)}
            widthClassName="w-[190px]"
            activeBorder
            options={[
              { label: "All", value: "all" },
              { label: "Pending", value: "pending" },
              { label: "Completed", value: "completed" },
              { label: "Cancelled", value: "cancelled" },
              { label: "Merged", value: "merged" },
            ]}
          />

          <KotSelect
            label="Sort by created date"
            value={sortOrder}
            onChange={(value) => setSortOrder(value as "asc" | "desc")}
            widthClassName="w-[170px]"
            options={[
              { label: "Descending", value: "desc" },
              { label: "Ascending", value: "asc" },
            ]}
          />

          <KotCheckbox
            label="Include cancelled"
            checked={includeCancelled}
            onChange={setIncludeCancelled}
          />

          <KotCheckbox
            label="Merged KOTs"
            checked={mergedKots}
            onChange={setMergedKots}
          />

          <KotFilterActions
            onShow={handleShow}
            onClear={handleClear}
            extraAction={
              // merge_kots_handler is now blocked server-side for waiter
              // (utils/roleGuard.py::no_waiter_kitchen) -- hidden here too,
              // same "block waiter" spec as POS Cancel/Settle Bill.
              !isWaiter ? (
                <button
                  type="button"
                  onClick={() => setMergeModalOpen(true)}
                  className="h-9 rounded-md bg-[#108670] px-4 text-sm font-semibold text-white hover:bg-[#0d735f]"
                >
                  Merge KOTs
                </button>
              ) : undefined
            }
          />
        </div>

        <KotDataTable
          columns={kotColumns}
          rows={paginatedRows}
          minHeightClassName="min-h-[360px]"
          emptyState={<KotEmptyIllustration heightClassName="min-h-[320px]" />}
          renderActions={(row) => (
            // Eye/Print only now (status action buttons removed
            // 2026-08-24 — see KotStatusActions below, always returns
            // null). Actions column is now w-[14%] (was a fixed 80px, see
            // KotListPageParts.tsx) with plenty of room, so icons align to
            // the right edge with a real gap instead of being centered in
            // a cramped strip.
            <div className="flex shrink-0 items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => handleExpand(row)}
                className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
                  expandedKotId === row.id
                    ? "bg-blue-50 text-[#087bc1]"
                    : "text-[#087bc1] hover:bg-blue-50"
                }`}
                title={
                  expandedKotId === row.id ? "Hide details" : "Open details"
                }
              >
                <Eye size={15} />
              </button>

              <button
                type="button"
                onClick={() => handlePrint(row)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#087bc1] hover:bg-blue-50"
                title="Print KOT"
              >
                <Printer size={14} />
              </button>

              <KotStatusActions
                row={row}
                onStatusChange={handleStatusChange}
              />
            </div>
          )}
          renderExpandedRow={(row) =>
            expandedKotId === row.id ? (
              <KotInlineDetails
                row={row}
                details={detailsCache[row.id]}
                loading={loadingDetailsId === row.id}
                onItemStatusChange={(itemId, status) =>
                  handleItemStatusChange(row, itemId, status)
                }
              />
            ) : null
          }
        />

        <KotPagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </KotListPageShell>

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />

      <MergeKotsModal
        open={mergeModalOpen}
        rows={rows.filter((row) => isKotBillable(row))}
        merging={merging}
        onCancel={() => setMergeModalOpen(false)}
        onMerge={handleConfirmMerge}
      />
    </Layout>
  );
}

function MergeKotsModal({
  open,
  rows,
  merging,
  onCancel,
  onMerge,
}: {
  open: boolean;
  rows: KotRow[];
  merging: boolean;
  onCancel: () => void;
  onMerge: (ids: number[], targetId: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [targetId, setTargetId] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setSearch("");
      setSelected([]);
      setTargetId(null);
    }
  }, [open]);

  if (!open) return null;

  const filtered = rows.filter((row) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(row.kot_no || "").toLowerCase().includes(q) ||
      String(row.table_name || row.table_no || "").toLowerCase().includes(q) ||
      String(row.order_type_name || "").toLowerCase().includes(q)
    );
  });

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = prev.includes(id)
        ? prev.filter((v) => v !== id)
        : [...prev, id];

      // Default the surviving ticket to the first one selected; keep it
      // explicit (not silently "lowest id") so the operator always knows
      // — and can change — which KOT number their combined ticket becomes.
      setTargetId((prevTarget) => {
        if (!next.includes(prevTarget as number)) {
          return next[0] ?? null;
        }
        return prevTarget;
      });

      return next;
    });
  };

  const selectedRowsForCheck = rows.filter((row) => selected.includes(row.id));

  // A row that would make the current selection incompatible (different
  // table/customer/order-type) gets disabled up front — catching this only
  // after "Merge KOTs" is clicked (a toast bounce) is a worse experience
  // than never letting the mismatched combination happen at all.
  const isRowSelectable = (row: KotRow) => {
    if (selected.includes(row.id)) return true;
    if (selectedRowsForCheck.length === 0) return true;
    return !getMergeCompatibilityError([...selectedRowsForCheck, row]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white shadow-xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Merge Kitchen Order Tickets (KOTs)
          </h3>
        </div>

        <div className="px-5 py-4">
          <input
            className="mb-3 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087bc1]"
            placeholder="Search by KOT No., Tables, or Order Type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="max-h-[45vh] overflow-y-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="w-10 px-3 py-2"></th>
                  <th className="px-3 py-2">KOT No.</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Order Type</th>
                  <th className="px-3 py-2">Tables</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2 text-center">Survives</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-5 text-center text-slate-400">
                      No mergeable KOTs found
                    </td>
                  </tr>
                ) : (
                  filtered.map((row) => {
                    const selectable = isRowSelectable(row);

                    return (
                      <tr
                        key={row.id}
                        className={`border-t border-slate-100 ${
                          selectable ? "" : "opacity-40"
                        }`}
                        title={
                          selectable
                            ? undefined
                            : "Different table/customer/order type from your current selection"
                        }
                      >
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#108670] disabled:cursor-not-allowed"
                            checked={selected.includes(row.id)}
                            disabled={!selectable}
                            onChange={() => toggle(row.id)}
                          />
                        </td>
                        <td className="px-3 py-2 font-medium">{row.kot_no}</td>
                        <td className="px-3 py-2">{formatDateTime(row.kot_date)}</td>
                        <td className="px-3 py-2">{row.order_type_name || "-"}</td>
                        <td className="px-3 py-2">{row.table_name || row.table_no || "-"}</td>
                        <td className="px-3 py-2 text-right">
                          {getKotGrandTotal(row).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="radio"
                            name="merge-target"
                            className="h-4 w-4 accent-[#108670]"
                            disabled={!selected.includes(row.id)}
                            checked={targetId === row.id}
                            onChange={() => setTargetId(row.id)}
                            title="This KOT survives as the merged ticket"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <p className="mt-2 text-xs font-semibold text-[#087bc1]">
            Selected KOTs: {selected.length} (minimum 2 required)
            {targetId
              ? ` — ${
                  rows.find((r) => r.id === targetId)?.kot_no || targetId
                } will survive as the merged ticket`
              : ""}
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selected.length < 2 || !targetId || merging}
            onClick={() => targetId && onMerge(selected, targetId)}
            className="h-9 rounded-md bg-[#108670] px-4 text-sm font-semibold text-white hover:bg-[#0d735f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {merging ? "Merging..." : "Merge KOTs"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Shows the kitchen-stage status (pending/completed). A cancelled ticket
// collapses to a single "Cancelled" pill instead of stacking the
// underlying pending/completed pill next to a separate "Cancelled" one —
// per the 2026-08 status collapse, is_cancelled is an independent flag
// from status (cancelling never rewrites status), so a KOT that was
// already "completed" before being cancelled used to render "Completed" +
// "Cancelled" side by side, which read as contradictory/confusing rather
// than as one clear end state. A KOT is always exactly one of Pending,
// Completed, or Cancelled here — no invented third label ("Void" was
// tried and reverted same day: same one-pill behavior, plain "Cancelled"
// wording instead). Merged Away stays a separate badge (orthogonal
// concept, not touched by this).
function KotStatusBadge({ row }: { row: Pick<KotRow, "status" | "is_cancelled" | "merged_into_kot_id"> }) {
  const normalized = normalizeStatus(row.status);

  const styles: Record<KotStatus, string> = {
    pending: "bg-amber-50 text-amber-700",
    completed: "bg-emerald-50 text-emerald-700",
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {row.is_cancelled ? (
        <span className="inline-flex rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
          Cancelled
        </span>
      ) : (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
            styles[normalized]
          }`}
        >
          {normalized}
        </span>
      )}

      {row.merged_into_kot_id != null && (
        <span className="inline-flex rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700">
          Merged Away
        </span>
      )}
    </div>
  );
}

// Billing progress is computed on the backend from item qty/billed_qty
// (KotRepository.get_kot_billing_state) — it's a separate concept from the
// kitchen-stage status above, shown as its own badge rather than folded
// back into it.
function KotBillingStateBadge({
  billingState,
}: {
  billingState?: KotRow["billing_state"];
}) {
  const state = billingState || "not_billed";

  const labels: Record<string, string> = {
    not_billed: "Not Billed",
    partially_billed: "Partially Billed",
    fully_billed: "Fully Billed",
  };

  const styles: Record<string, string> = {
    not_billed: "bg-slate-100 text-slate-600",
    partially_billed: "bg-orange-50 text-orange-700",
    fully_billed: "bg-indigo-50 text-indigo-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[state] || styles.not_billed
      }`}
    >
      {labels[state] || state}
    </span>
  );
}

// Manual "Mark Completed" header-level action removed 2026-08-24 (user's
// explicit call): status now auto-completes on the backend the moment a
// KOT is fully billed through POS (_auto_complete_if_fully_billed in
// KotRepository.py's mark_kots_billed) — there is no remaining
// header-level status action to render for pending/completed/cancelled/
// merged, so this always renders nothing. Kept as a component (rather
// than deleted + call site cleaned up) so `onStatusChange`/
// `handleStatusChange` — still wired for the per-item line_status flow
// elsewhere on this page — has an obvious place to reattach a button if a
// manual override is ever asked for again.
function KotStatusActions(_props: {
  row: KotRow;
  onStatusChange: (row: KotRow, status: KotStatus) => void;
}) {
  return null;
}

function KotInlineDetails({
  row,
  details,
  loading,
  onItemStatusChange,
}: {
  row: KotRow;
  details?: KotRow;
  loading: boolean;
  onItemStatusChange?: (itemId: number, status: LineStatus) => void;
}) {
  const data = details ?? row;
  const items = data.items ?? [];

  const tableText = [
    data.floor_name,
    data.section_name,
    data.table_name || data.table_no,
  ]
    .filter(Boolean)
    .join(" / ");

  return (
    <div className="border-b border-slate-200 bg-slate-50 px-6 py-5">
      {loading ? (
        <div className="text-sm font-medium text-slate-500">
          Loading KOT details...
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-5 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm text-slate-700 md:grid-cols-4">
            <DetailItem
              label="Customer"
              value={data.customer_name || "Cash Sale"}
            />
            <DetailItem label="Phone" value={data.phone || "-"} />
            <DetailItem label="Email" value={data.email || "-"} />
            <DetailItem
              label="Employee / Waiter"
              value={data.employee_name || "-"}
            />
          </div>

          <div className="grid gap-3 text-sm text-slate-700 md:grid-cols-4">
            <DetailItem label="KOT No" value={data.kot_no} />
            <DetailItem
              label="Date/Time"
              value={formatDateTime(data.kot_date)}
            />
            <DetailItem
              label="Order Type"
              value={data.order_type_name || "-"}
            />
            <DetailItem
              label="Status"
              value={<KotStatusBadge row={data} />}
            />
            <DetailItem
              label="Billing"
              value={<KotBillingStateBadge billingState={data.billing_state} />}
            />
            <DetailItem
              label="Floor / Section / Table"
              value={tableText || "-"}
            />
            <DetailItem
              label="Sub Total"
              value={Number(data.sub_total || 0).toFixed(2)}
            />
            <DetailItem
              label="Tax Amount"
              value={Number(data.tax_amount || 0).toFixed(2)}
            />
            <DetailItem
              label="Grand Total"
              value={getKotGrandTotal(data).toFixed(2)}
            />
          </div>

          <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>

              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-5 text-center text-slate-400"
                    >
                      No items found
                    </td>
                  </tr>
                ) : (
                  items.map((item, index) => (
                    <tr
                      key={item.id ?? index}
                      className="border-t border-slate-100"
                    >
                      <td className="px-4 py-3 font-medium text-slate-800">
                        <div>{item.product_name || "Item"}</div>

                        {item.product_code && (
                          <div className="mt-1 text-xs font-normal text-slate-400">
                            Code: {item.product_code}
                          </div>
                        )}

                        {item.specification && (
                          <div className="mt-1 text-xs italic text-amber-700">
                            Note: {item.specification}
                          </div>
                        )}

                        {Number(item.billed_qty || 0) > 0 && (
                          <div className="mt-1 text-xs font-normal text-orange-600">
                            Billed: {item.billed_qty} / {item.qty}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {item.qty ?? 0} {item.unit || ""}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {Number(item.rate || 0).toFixed(2)}
                      </td>

                      <td className="px-4 py-3 text-right font-semibold">
                        {Number(item.total || 0).toFixed(2)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <select
                          value={item.line_status || "pending"}
                          disabled={!onItemStatusChange || !item.id}
                          onChange={(e) =>
                            item.id &&
                            onItemStatusChange?.(
                              item.id,
                              e.target.value as LineStatus,
                            )
                          }
                          className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold capitalize outline-none focus:border-[#087bc1] disabled:opacity-50"
                        >
                          {LINE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {data.narration && (
            <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <span className="font-semibold text-slate-800">
                Narration / Note:{" "}
              </span>
              {data.narration}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-slate-400">{label}</p>
      <div className="mt-1 font-medium text-slate-800">{value || "-"}</div>
    </div>
  );
}

function normalizeStatus(status?: string | null): KotStatus {
  const value = String(status || "pending").toLowerCase();
  return value === "completed" ? "completed" : "pending";
}

// Billable = kitchen done ("completed") AND still an open tab: not
// cancelled, not merged away, and not already fully billed. Shared with
// the POS billing picker (utils/kotBilling.ts) rather than re-derived here
// — see that file for the full rationale.
const isKotBillable = isKotBillableShared;

// "Merged away" here means CONSUMED — a source KOT absorbed into another
// ticket by a merge, which is what the default view hides / what the
// merge-candidate list and KOT-billing picker must exclude (it's no
// longer billable on its own; mark_kots_billed/merge_kots in
// KotRepository.py never lets it be billed again). Keyed on
// merged_into_kot_id being set (the sole "was this merged away" signal as
// of the 2026-08 status collapse — status is left untouched by a merge
// now, so status === "merged" no longer exists to check). row.is_merged is
// a different, unrelated flag: it's set true on the surviving TARGET of a
// merge (merge_kots sets target.is_merged = True) purely so the UI can
// show an audit badge next to it (see the `row.is_merged &&` badge render
// above) — the target keeps its normal status (pending/completed) and
// stays fully billable. Treating is_merged as "hide this row" (as this
// function used to, before it was keyed on merged_into_kot_id) hid the
// target too, which broke KotBillingPickerModal's isMerged() sibling the
// same way: a merged order became permanently un-billable through POS,
// since the picker is now the only path left to bill an existing KOT.
function isMergedKot(row: KotRow) {
  return row.merged_into_kot_id != null;
}

function getKotGrandTotal(row: KotRow) {
  const savedGrandTotal = Number(row.grand_total);

  if (Number.isFinite(savedGrandTotal) && savedGrandTotal > 0) {
    return savedGrandTotal;
  }

  const itemTotal = (row.items ?? []).reduce((sum, item) => {
    const savedTotal = Number(item.total);

    if (Number.isFinite(savedTotal) && savedTotal > 0) {
      return sum + savedTotal;
    }

    return sum + calcTaxLine(
      {
        qty: item.qty,
        rate: item.rate,
        tax_pct: item.tax_pct,
      },
      "exclusive",
    ).total;
  }, 0);

  return Number.isFinite(itemTotal) ? itemTotal : 0;
}

function getMergeCompatibilityError(rows: KotRow[]) {
  const hasDifferent = (values: Array<number | string | null | undefined>) => {
    const present = values.filter(
      (value) => value !== null && value !== undefined && value !== "",
    );

    return new Set(present.map(String)).size > 1;
  };

  if (hasDifferent(rows.map((row) => row.customer_id ?? row.customer_name))) {
    return "Selected KOTs should belong to the same customer";
  }

  if (
    hasDifferent(rows.map((row) => row.order_type_id ?? row.order_type_name))
  ) {
    return "Selected KOTs should belong to the same order type";
  }

  if (
    hasDifferent(
      rows.map((row) => row.table_id ?? row.table_name ?? row.table_no),
    )
  ) {
    return "Selected KOTs should belong to the same table";
  }

  return "";
}

function formatDateTime(value?: string | null) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("en-IN");
}

function getTimeValue(value?: string | null) {
  if (!value) return 0;

  const time = new Date(value).getTime();

  return Number.isNaN(time) ? 0 : time;
}

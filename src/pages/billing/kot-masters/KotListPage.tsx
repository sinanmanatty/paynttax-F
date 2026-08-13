import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Printer } from "lucide-react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import DeleteConfirmPopup from "../../../components/common/DeleteConfirmPopup";
import type { Column } from "../../../components/Billing/NormalTable";
import {
  KotCheckbox,
  KotDataTable,
  KotEmptyIllustration,
  KotFilterActions,
  KotListPageShell,
  KotPagination,
  KotSelect,
} from "../../../components/Billing/kotMasters/KotListPageParts";
import {
  getKotById,
  getKots,
  mergeKots,
  updateKotItemStatus,
  updateKotStatus,
} from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";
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

type KotStatus =
  | "new"
  | "preparing"
  | "ready"
  | "served"
  | "partially_billed"
  | "cancelled"
  | "merged"
  | "billed";

type SearchFilter = "all" | KotStatus;

type InvoiceSourceItem = {
  product_id?: number | null;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_pct: number;
  amount?: number;
  total?: number;
  specification?: string;
  kot_item_id?: number;
  ordered_qty?: number;
  billed_qty?: number;
};

const PAGE_SIZE = 10;

export default function KOTListPage() {
  const navigate = useNavigate();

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
  const [selectedKotIds, setSelectedKotIds] = useState<number[]>([]);

  const [cancelKot, setCancelKot] = useState<KotRow | null>(null);

  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const kotColumns: Column<KotRow>[] = [
    {
      key: "kot_no",
      label: "KOT No.",
      render: (row) => {
        const selectable = isInvoiceSelectable(row);

        return (
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={selectedKotIds.includes(row.id)}
              disabled={!selectable}
              onChange={() => toggleKotSelection(row)}
              className="h-4 w-4 accent-[#087bc1] disabled:cursor-not-allowed disabled:opacity-30"
              title={
                selectable
                  ? "Select for invoice"
                  : "Only ready or served KOTs can be invoiced"
              }
            />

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
        );
      },
    },
    {
      key: "kot_date",
      label: "Date",
      render: (row) => formatDateTime(row.kot_date),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <KotStatusBadge status={row.status} />,
    },
    {
      key: "order_type_name",
      label: "Order Type",
      render: (row) => row.order_type_name || "-",
    },
    {
      key: "employee_name",
      label: "Employee",
      render: (row) => row.employee_name || "-",
    },
    {
      key: "table_no",
      label: "Tables",
      render: (row) => row.table_name || row.table_no || "-",
    },
    {
      key: "grand_total",
      label: "Net Amount",
      render: (row) => (
        <span className="block text-center">
          {getKotGrandTotal(row).toFixed(2)}
        </span>
      ),
    },
  ];

  const loadKots = async () => {
    try {
      const res = await getKots();
      const list = getResponseList<KotRow>(res);

      setRows(list);

      setSelectedKotIds((prev) =>
        prev.filter((id) =>
          list.some((row) => row.id === id && isInvoiceSelectable(row)),
        ),
      );
    } catch (err) {
      console.log(err);
      setRows([]);
    }
  };

  useEffect(() => {
    loadKots();
  }, []);

  const filteredRows = useMemo(() => {
    const visibleRows = rows
      .filter((row) => {
        const status = normalizeStatus(row.status);

        if (appliedSearchBy !== "all") {
          return status === appliedSearchBy;
        }

        return appliedIncludeCancelled || status !== "cancelled";
      })
      .filter((row) => {
        return !appliedMergedKots || isMergedKot(row);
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
  const selectedRows = rows.filter((row) => selectedKotIds.includes(row.id));
  const canCreateInvoice = selectedRows.length > 0;

  const handleShow = () => {
    setAppliedSearchBy(searchBy);
    setAppliedIncludeCancelled(includeCancelled);
    setAppliedMergedKots(mergedKots);
    setPage(1);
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
  };

  const toggleKotSelection = (row: KotRow) => {
    if (!isInvoiceSelectable(row)) return;

    setSelectedKotIds((prev) =>
      prev.includes(row.id)
        ? prev.filter((id) => id !== row.id)
        : [...prev, row.id],
    );
  };

  const loadFullKot = async (row: KotRow) => {
    const cached = detailsCache[row.id];
    if (cached) return cached;

    const res = await getKotById(row.id);
    const fullKot = res?.data?.data ?? row;

    setDetailsCache((prev) => ({ ...prev, [row.id]: fullKot }));

    return fullKot as KotRow;
  };

  const requestCancel = (row: KotRow) => {
    setCancelKot(row);
  };

  const handleConfirmCancel = async () => {
    if (!cancelKot) return;

    try {
      const res = await updateKotStatus(cancelKot.id, "cancelled");
      const updated = res?.data?.data;

      setRows((prev) =>
        prev.map((item) =>
          item.id === cancelKot.id ? { ...item, ...updated } : item,
        ),
      );

      if (updated) {
        setDetailsCache((prev) => ({ ...prev, [cancelKot.id]: updated }));
      }

      setSelectedKotIds((prev) => prev.filter((id) => id !== cancelKot.id));

      toast.success("KOT cancelled");
      setCancelKot(null);
    } catch (error: any) {
      setCancelKot(null);
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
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

      if (!isInvoiceSelectable(updated ?? { ...row, status })) {
        setSelectedKotIds((prev) => prev.filter((id) => id !== row.id));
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

  const handleCreateInvoiceFromSelected = async () => {
    const selectedRows = rows.filter((row) => selectedKotIds.includes(row.id));

    if (selectedRows.length === 0) {
      toast.error("Select at least one ready or served KOT");
      return;
    }

    try {
      const fullKots = await Promise.all(selectedRows.map(loadFullKot));
      const combinedItems = fullKots
        .flatMap((kot) => (kot.items ?? []).map(mapKotItemToInvoiceItem))
        .filter((item) => Number(item.qty || 0) > 0);

      navigate("/billing", {
        state: {
          source: "kot",
          kotIds: fullKots.map((kot) => kot.id),
          kots: fullKots,
          items: combinedItems,
        },
      });
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to open invoice");
    }
  };

  // "Pay via POS" — the return leg the POS Pay button was missing. Loads
  // POS with an Active KOT Context (ids only) instead of the /billing
  // manual-invoice screen. pos.tsx (Phase 2) re-fetches these fresh from
  // the backend on mount, so no full KOT object needs to travel in route
  // state here — just ids, same identifier-only pattern as source_ids.
  const handlePayViaPos = () => {
    const selected = rows.filter((row) => selectedKotIds.includes(row.id));

    if (selected.length === 0) {
      toast.error("Select at least one ready or served KOT");
      return;
    }

    navigate("/billing/pos", {
      state: {
        source: "kot-pay",
        kotIds: selected.map((row) => row.id),
      },
    });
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
      setSelectedKotIds([]);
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
              { label: "New", value: "new" },
              { label: "Preparing", value: "preparing" },
              { label: "Ready", value: "ready" },
              { label: "Served", value: "served" },
              { label: "Partially Billed", value: "partially_billed" },
              { label: "Billed", value: "billed" },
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canCreateInvoice}
                  onClick={handleCreateInvoiceFromSelected}
                  className="h-9 rounded-md bg-[#087bc1] px-4 text-sm font-semibold text-white hover:bg-[#066aa7] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Create Invoice from Selected KOTs
                </button>

                <button
                  type="button"
                  disabled={!canCreateInvoice}
                  onClick={handlePayViaPos}
                  className="h-9 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Pay via POS
                </button>

                <button
                  type="button"
                  onClick={() => setMergeModalOpen(true)}
                  className="h-9 rounded-md bg-[#108670] px-4 text-sm font-semibold text-white hover:bg-[#0d735f]"
                >
                  Merge KOTs
                </button>
              </div>
            }
          />
        </div>

        <KotDataTable
          columns={kotColumns}
          rows={paginatedRows}
          minHeightClassName="min-h-[360px]"
          emptyState={<KotEmptyIllustration heightClassName="min-h-[320px]" />}
          renderActions={(row) => (
            <div className="flex items-center justify-center gap-2">
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleExpand(row)}
                  className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
                    expandedKotId === row.id
                      ? "bg-blue-50 text-[#087bc1]"
                      : "text-[#087bc1] hover:bg-blue-50"
                  }`}
                  title={
                    expandedKotId === row.id ? "Hide details" : "Open details"
                  }
                >
                  <Eye size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => handlePrint(row)}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#087bc1] hover:bg-blue-50"
                  title="Print KOT"
                >
                  <Printer size={16} />
                </button>
              </div>

              <KotStatusActions
                row={row}
                onStatusChange={handleStatusChange}
                onCancel={requestCancel}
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
        open={!!cancelKot}
        title="Cancel KOT"
        message={`Are you sure you want to cancel ${
          cancelKot?.kot_no || "this KOT"
        }?`}
        onClose={() => setCancelKot(null)}
        onConfirm={handleConfirmCancel}
      />

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />

      <MergeKotsModal
        open={mergeModalOpen}
        rows={rows.filter((row) => isInvoiceSelectable(row) && !isMergedKot(row))}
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

function KotStatusBadge({ status }: { status?: string | null }) {
  const normalized = normalizeStatus(status);

  const styles: Record<KotStatus, string> = {
    new: "bg-blue-50 text-blue-700",
    preparing: "bg-amber-50 text-amber-700",
    ready: "bg-emerald-50 text-emerald-700",
    served: "bg-slate-100 text-slate-700",
    partially_billed: "bg-orange-50 text-orange-700",
    cancelled: "bg-red-50 text-red-700",
    merged: "bg-purple-50 text-purple-700",
    billed: "bg-indigo-50 text-indigo-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
        styles[normalized]
      }`}
    >
      {normalized}
    </span>
  );
}

function KotStatusActions({
  row,
  onStatusChange,
  onCancel,
}: {
  row: KotRow;
  onStatusChange: (row: KotRow, status: KotStatus) => void;
  onCancel: (row: KotRow) => void;
}) {
  const status = normalizeStatus(row.status);

  const buttonClass =
    "flex h-8 items-center justify-center rounded-md border border-[#8ebce1] px-3 text-xs font-semibold text-[#087bc1] hover:bg-blue-50";

  const cancelClass =
    "flex h-8 items-center justify-center rounded-md border border-red-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50";

  if (
    status === "cancelled" ||
    status === "merged" ||
    status === "billed" ||
    status === "served"
  ) {
    return null;
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {status === "new" && (
        <>
          <button
            type="button"
            onClick={() => onStatusChange(row, "preparing")}
            className={buttonClass}
            title="Prepare"
          >
            Prepare
          </button>

          <button
            type="button"
            onClick={() => onCancel(row)}
            className={cancelClass}
            title="Cancel"
          >
            Cancel
          </button>
        </>
      )}

      {status === "preparing" && (
        <>
          <button
            type="button"
            onClick={() => onStatusChange(row, "ready")}
            className={buttonClass}
            title="Mark ready"
          >
            Ready
          </button>

          <button
            type="button"
            onClick={() => onCancel(row)}
            className={cancelClass}
            title="Cancel"
          >
            Cancel
          </button>
        </>
      )}

      {status === "ready" && (
        <button
          type="button"
          onClick={() => onStatusChange(row, "served")}
          className={buttonClass}
          title="Mark served"
        >
          Serve
        </button>
      )}
    </div>
  );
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
              value={<KotStatusBadge status={data.status} />}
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
  const value = String(status || "new").toLowerCase();

  if (
    value === "preparing" ||
    value === "ready" ||
    value === "served" ||
    value === "partially_billed" ||
    value === "cancelled" ||
    value === "merged" ||
    value === "billed"
  ) {
    return value;
  }

  return "new";
}

function isInvoiceSelectable(row: KotRow) {
  const status = normalizeStatus(row.status);
  return status === "ready" || status === "served" || status === "partially_billed";
}

function isMergedKot(row: KotRow) {
  return (
    normalizeStatus(row.status) === "merged" ||
    Boolean(row.merged) ||
    Boolean(row.is_merged)
  );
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

function mapKotItemToInvoiceItem(item: KotItemRow): InvoiceSourceItem {
  const qty = Number(item.qty || 0);
  const billedQty = Number(item.billed_qty || 0);
  const remainingQty = Math.max(qty - billedQty, 0);

  return {
    product_id: item.product_id ?? undefined,
    product_name: item.product_name || "KOT Item",
    product_code: item.product_code || "",
    qty: remainingQty,
    unit: item.unit || "Nos",
    rate: Number(item.rate || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_pct: Number(item.tax_pct || 0),
    amount: Number(item.amount || 0),
    total: Number(item.total || 0),
    specification: item.specification || "",
    kot_item_id: item.id,
    ordered_qty: qty,
    billed_qty: billedQty,
  };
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

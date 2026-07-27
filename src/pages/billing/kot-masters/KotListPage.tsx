import { useEffect, useMemo, useState, type ReactNode } from "react";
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
  updateKotStatus,
} from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";
import { printKotTicket } from "../../../utils/kotPrint";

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
  narration?: string | null;

  items?: KotItemRow[];
  merged?: boolean;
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
}

type KotStatus =
  | "new"
  | "preparing"
  | "ready"
  | "served"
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
  const canMergeSelected = selectedRows.length >= 2;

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
      await mergeKots(selectedRows.map((row) => row.id));
      const fullKots = await Promise.all(selectedRows.map(loadFullKot));
      const combinedItems = fullKots.flatMap((kot) =>
        (kot.items ?? []).map(mapKotItemToInvoiceItem),
      );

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

  const handleCreateMergedInvoice = async () => {
    if (selectedRows.length < 2) {
      toast.error("Select at least two ready or served KOTs to merge");
      return;
    }

    const compatibilityError = getMergeCompatibilityError(selectedRows);

    if (compatibilityError) {
      toast.error(compatibilityError);
      return;
    }

    try {
      const fullKots = await Promise.all(selectedRows.map(loadFullKot));
      const combinedItems = fullKots.flatMap((kot) =>
        (kot.items ?? []).map(mapKotItemToInvoiceItem),
      );

      navigate("/billing", {
        state: {
          source: "kot-merge",
          kotIds: fullKots.map((kot) => kot.id),
          kots: fullKots,
          items: combinedItems,
        },
      });
    } catch (error: any) {
      toast.error(
        error?.response?.data?.detail || "Failed to open merged invoice",
      );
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
                  disabled={!canMergeSelected}
                  onClick={handleCreateMergedInvoice}
                  className="h-9 rounded-md bg-[#108670] px-4 text-sm font-semibold text-white hover:bg-[#0d735f] disabled:cursor-not-allowed disabled:opacity-50"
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
    </Layout>
  );
}

function KotStatusBadge({ status }: { status?: string | null }) {
  const normalized = normalizeStatus(status);

  const styles: Record<KotStatus, string> = {
    new: "bg-blue-50 text-blue-700",
    preparing: "bg-amber-50 text-amber-700",
    ready: "bg-emerald-50 text-emerald-700",
    served: "bg-slate-100 text-slate-700",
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
}: {
  row: KotRow;
  details?: KotRow;
  loading: boolean;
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
                </tr>
              </thead>

              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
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
  return status === "ready" || status === "served";
}

function isMergedKot(row: KotRow) {
  return normalizeStatus(row.status) === "merged" || Boolean(row.merged);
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

    const qty = Number(item.qty || 0);
    const rate = Number(item.rate || 0);
    const taxPct = Number(item.tax_pct || 0);
    const amount = qty * rate;

    return sum + amount + (amount * taxPct) / 100;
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
  return {
    product_id: item.product_id ?? undefined,
    product_name: item.product_name || "KOT Item",
    product_code: item.product_code || "",
    qty: Number(item.qty || 0),
    unit: item.unit || "Nos",
    rate: Number(item.rate || 0),
    discount_pct: 0,
    tax_pct: Number(item.tax_pct || 0),
    amount: Number(item.amount || 0),
    total: Number(item.total || 0),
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

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import type { Column } from "../../components/Billing/NormalTable";
import { getResponseList } from "../../utils/apiResponse";
import { fetchCompanyProfile } from "../../utils/printCompanyProfile";
import { printableDate } from "../../utils/savedInvoicePrint";
import { formatMoney } from "../../utils/currency";
import { apiErrorMessage } from "../../utils/apiError";
import {
  buildSavedNotePrintSnapshot,
  type LinkedReturn,
  type NoteKind,
  type SavedNote,
} from "../../utils/noteReprint";
import { getAllCreditNotes } from "../../services/billing/creditNoteService";
import { getAllSalesReturns } from "../../services/billing/salesReturnService";
import { getAllDebitNotes } from "../../services/inventory/debitNoteService";
import { getAllPurchaseReturns } from "../../services/inventory/purchaseReturnService";
import type { PageType } from "../../types/pageTypes";
import { useAuthStore } from "../../store/authStore";
// @ts-ignore Branch scope store is JavaScript, matching the existing frontend runtime.
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore.js";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

interface NoteReportRow {
  id: number;
  branchId?: number | null;
  voucherNo: string;
  date: string;
  partyName: string;
  sourceRef: string;
  narration: string;
  amount: number;
  status: string;
  isCancelled: boolean;
  raw: SavedNote;
  info: { label: string; value: string }[];
  details: { side: string; ledgerName: string; debit: string; credit: string; narration: string }[];
}

const columns: Column<NoteReportRow>[] = [
  { key: "date", label: "Date", sortable: true },
  { key: "voucherNo", label: "Voucher No", sortable: true },
  { key: "partyName", label: "Party", sortable: true },
  { key: "sourceRef", label: "Source Return", sortable: true },
  { key: "narration", label: "Narration", sortable: true },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    sortable: true,
    render: (row) => <span>{formatMoney(row.amount)}</span>,
    renderTotal: (total) => <span>{formatMoney(total)}</span>,
  },
  {
    key: "status",
    label: "Status",
    sortable: true,
    render: (row) => (
      <span
        className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
          row.isCancelled
            ? "bg-red-100 text-red-700"
            : "bg-emerald-100 text-emerald-700"
        }`}
      >
        {row.status}
      </span>
    ),
  },
];

export default function NoteVoucherReportPage({
  kind,
  title,
  subtitle,
  breadcrumbType,
  createRoute,
}: {
  kind: NoteKind;
  title: string;
  subtitle: string;
  breadcrumbType: PageType;
  createRoute: string;
}) {
  const tenantId = useAuthStore((state) => state.userId);
  const selectedScope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [dateFilters, setDateFilters] = useState<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const [rows, setRows] = useState<NoteReportRow[]>([]);
  const [returns, setReturns] = useState<LinkedReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [noteRes, returnRes] = await Promise.all([
        kind === "credit" ? getAllCreditNotes() : getAllDebitNotes(),
        Promise.resolve(
          kind === "credit" ? getAllSalesReturns() : getAllPurchaseReturns(),
        ).catch(() => null),
      ]);
      const list = getResponseList<SavedNote>(noteRes);
      const linked = returnRes ? getResponseList<LinkedReturn>(returnRes) : [];
      setReturns(linked);
      setRows(
        list.map((n) => {
          const status = String(n.status || "posted").toLowerCase();
          const partySide = kind === "credit" ? "Credit" : "Debit";
          const linkedRet = n.source_id
            ? linked.find((r) => r.id === n.source_id) ?? null
            : null;
          const partyFromLines = (Array.isArray(n.lines) ? n.lines : [])
            .filter((line) => line.debit_credit === partySide)
            .map((line) => line.ledger_name)
            .filter(Boolean)
            .join(", ");
          const linkedParty =
            kind === "credit" ? linkedRet?.customer_name : linkedRet?.supplier_name;
          const lines = Array.isArray(n.lines) ? n.lines : [];
          const partyName = linkedParty || partyFromLines || "-";
          const sourceRef =
            linkedRet?.return_no || n.ref_inv_no || (n.source_id ? `#${n.source_id}` : "-");
          const amount = Number(n.grand_total ?? 0);
          const formattedDate = printableDate(n.voucher_date);
          return {
            id: n.id,
            branchId: (n as any).branch_id ?? null,
            voucherNo: n.voucher_no || `#${n.id}`,
            date: formattedDate,
            partyName,
            sourceRef,
            narration: n.narration || "-",
            amount,
            status,
            isCancelled: status === "cancelled",
            raw: n,
            info: [
              { label: "Voucher No", value: n.voucher_no || `#${n.id}` },
              { label: "Date", value: formattedDate },
              { label: "Party", value: partyName },
              { label: "Source Return", value: sourceRef },
              { label: "Ref / Inv No.", value: n.ref_inv_no || "-" },
              { label: "Payment Mode", value: (n as any).payment_mode || "-" },
              { label: "Narration", value: n.narration || "-" },
              { label: "Amount", value: formatMoney(amount) },
              { label: "Status", value: status.toUpperCase() },
            ],
            details: lines.map((line: any) => ({
              side: line.debit_credit || "-",
              ledgerName: line.ledger_name || "-",
              debit: formatMoney(Number(line.debit_amount ?? (line.debit_credit === "Debit" ? line.amount : 0) ?? 0)),
              credit: formatMoney(Number(line.credit_amount ?? (line.debit_credit === "Credit" ? line.amount : 0) ?? 0)),
              narration: line.narration || "-",
            })),
          };
        }).sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.id - a.id;
        }),
      );
    } catch (error) {
      setRows([]);
      setReturns([]);
      setErrorMessage(apiErrorMessage(error, `Failed to load ${title.toLowerCase()}`));
    } finally {
      setLoading(false);
    }
  }, [kind, title]);

  useEffect(() => {
    load();
  }, [load]);

  const buildPrintData = async (row: NoteReportRow) => {
    try {
      const profile = await fetchCompanyProfile();
      const linked = row.raw.source_id
        ? returns.find((r) => r.id === row.raw.source_id) ?? null
        : null;
      return buildSavedNotePrintSnapshot(kind, row.raw, profile, linked);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load note for printing"));
      throw error;
    }
  };

  const visibleRows = useMemo(() => {
    const from = dateFilters?.fromDate || "";
    const to = dateFilters?.toDate || "";
    return rows.filter((row) => {
      if (typeof selectedScope === "number" && row.branchId != null && Number(row.branchId) !== selectedScope) {
        return false;
      }
      if (!from && !to) return true;
      if (!row.date || row.date === "-") return false;
      if (from && row.date < from) return false;
      if (to && row.date > to) return false;
      return true;
    });
  }, [rows, dateFilters, selectedScope]);

  const config: ReportPageConfig = {
    breadcrumbType,
    title,
    subtitle: selectedScope === "all" ? "All branches" : subtitle,
    subtitleSingle: `Selected ${kind === "credit" ? "credit" : "debit"} note`,
    columns,
    data: visibleRows,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["amount"],
    totalKeys: ["amount"],
    excludeFromTotals: (row) => Boolean(row.isCancelled),
    initialFilters,
    serverDateFilter: true,
    onFilterChange: (filters) => setDateFilters(filters ?? null),
    filtersSlot: <AdminBranchSelector />,
    expandable: true,
    loading,
    loadingMessage: `Loading ${title.toLowerCase()}...`,
    errorMessage,
    createRoute,
    actions: { print: true },
    buildPrintData,
  };

  return <ReportListPage config={config} />;
}

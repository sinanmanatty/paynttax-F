import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import type { Column } from "../../components/Billing/NormalTable";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import { useAuthStore } from "../../store/authStore";
import { canWrite, hasPermission } from "../../utils/permissionAliases";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { fetchCompanyProfile } from "../../utils/printCompanyProfile";
import { printableDate } from "../../utils/savedInvoicePrint";
import { formatMoney } from "../../utils/currency";
import { apiErrorMessage } from "../../utils/apiError";
import {
  buildSavedVoucherPrintSnapshot,
  type BankDetailsOption,
  type VoucherKind,
} from "../../utils/voucherReprint";
import {
  cancelAccountingVoucher,
  getAccountingVoucherById,
  getAccountingVouchers,
  type AccountingVoucherRecord,
} from "../../services/accounting/voucherService";
import { getBanks } from "../../services/creations/bankService";
import type { PageType } from "../../types/pageTypes";

interface AccountingVoucherReportRow {
  id: number;
  voucherNo: string;
  date: string;
  reference: string;
  debitLedgers: string;
  creditLedgers: string;
  amount: number;
  status: string;
  isCancelled: boolean;
  canCancel: boolean;
  raw: AccountingVoucherRecord;
}

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const ledgerNames = (v: AccountingVoucherRecord, entry: "Debit" | "Credit") =>
  (Array.isArray(v.lines) ? v.lines : [])
    .filter((l) => l.entry_type === entry)
    .map((l) => l.ledger_name)
    .filter(Boolean)
    .join(", ") || "-";

const columns: Column<AccountingVoucherReportRow>[] = [
  { key: "date", label: "Date" },
  { key: "voucherNo", label: "Voucher No" },
  { key: "reference", label: "Reference" },
  { key: "debitLedgers", label: "Debit" },
  { key: "creditLedgers", label: "Credit" },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    render: (row) => <span>{formatMoney(row.amount)}</span>,
    renderTotal: (total) => <span>{formatMoney(total)}</span>,
  },
  {
    key: "status",
    label: "Status",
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

export default function AccountingVoucherReportPage({
  voucherType,
  title,
  subtitle,
  breadcrumbType,
  createRoute,
  permission,
}: {
  voucherType: VoucherKind;
  title: string;
  subtitle: string;
  breadcrumbType: PageType;
  createRoute: string;
  permission: string;
}) {
  const role = useAuthStore((s) => s.role);
  const permissions = useAuthStore((s) => s.permissions);
  const isAdmin = role === "admin";
  const canCancel =
    isAdmin ||
    hasPermission(permissions, "JOURNAL") ||
    canWrite(role, permissions, permission);

  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [dateFilters, setDateFilters] = useState<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const [rows, setRows] = useState<AccountingVoucherReportRow[]>([]);
  const [banks, setBanks] = useState<BankDetailsOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AccountingVoucherReportRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [voucherRes, bankRes] = await Promise.all([
        getAccountingVouchers(voucherType),
        Promise.resolve(getBanks()).catch(() => null),
      ]);
      const list = getResponseList<AccountingVoucherRecord>(voucherRes);
      setRows(
        list.map((v) => {
          const status = String(v.status || "posted").toLowerCase();
          const isCancelled = status === "cancelled" || status === "reversed";
          return {
            id: v.id,
            voucherNo: v.voucher_no || `#${v.id}`,
            date: printableDate(v.voucher_date),
            reference: v.ref_no || v.cheque_number || "-",
            debitLedgers: ledgerNames(v, "Debit"),
            creditLedgers: ledgerNames(v, "Credit"),
            amount: Number(v.grand_total ?? v.debit_total ?? 0),
            status,
            isCancelled,
            canCancel: canCancel && !isCancelled,
            raw: v,
          };
        }),
      );
      setBanks(bankRes ? getResponseList<BankDetailsOption>(bankRes) : []);
    } catch (error) {
      setRows([]);
      setErrorMessage(apiErrorMessage(error, `Failed to load ${title.toLowerCase()}`));
    } finally {
      setLoading(false);
    }
  }, [voucherType, title, canCancel]);

  useEffect(() => {
    load();
  }, [load]);

  const buildPrintData = async (row: AccountingVoucherReportRow) => {
    try {
      const [detailRes, profile] = await Promise.all([
        getAccountingVoucherById(row.id),
        fetchCompanyProfile(),
      ]);
      const full = getResponseObject<AccountingVoucherRecord>(detailRes, row.raw);
      return buildSavedVoucherPrintSnapshot(full, profile, banks);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load voucher for printing"));
      throw error;
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelAccountingVoucher(cancelTarget.id);
      toast.success(`${cancelTarget.voucherNo} cancelled`);
      setCancelTarget(null);
      await load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to cancel voucher"));
    } finally {
      setCancelling(false);
    }
  };

  const visibleRows = useMemo(() => {
    const from = dateFilters?.fromDate || "";
    const to = dateFilters?.toDate || "";
    if (!from && !to) return rows;
    return rows.filter((row) => {
      if (!row.date || row.date === "-") return false;
      if (from && row.date < from) return false;
      if (to && row.date > to) return false;
      return true;
    });
  }, [rows, dateFilters]);

  const config: ReportPageConfig = {
    breadcrumbType,
    title,
    subtitle,
    subtitleSingle: `Selected ${title.toLowerCase().replace(/ report$/i, "")}`,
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
    loading,
    loadingMessage: `Loading ${title.toLowerCase()}...`,
    errorMessage,
    createRoute,
    actions: { print: true, cancel: canCancel },
    buildPrintData,
    onActionClick: (type, row) => {
      if (type === "cancel") setCancelTarget(row);
    },
  };

  return (
    <>
      <ReportListPage config={config} />
      <DeleteConfirmPopup
        open={Boolean(cancelTarget)}
        title={`Cancel ${cancelTarget?.voucherNo ?? "voucher"}?`}
        message="This reverses the ledger entries for this voucher and cannot be undone."
        confirmLoading={cancelling}
        onClose={() => !cancelling && setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import type { Column } from "../../components/Billing/NormalTable";
import CancelVoucherDialog from "../../components/common/CancelVoucherDialog";
import VoucherRowDetails from "../../components/reports/VoucherRowDetails";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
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
import {
  cancelPayment,
  cancelReceipt,
  getPayments,
  getReceipts,
} from "../../services/billing/ledgerService";
import { getBanks } from "../../services/creations/bankService";
import type { PageType } from "../../types/pageTypes";

interface AccountingVoucherReportRow {
  id: number;
  rawId: number;
  source: "voucher" | "billwise";
  voucherNo: string;
  date: string;
  reference: string;
  debitLedgers: string;
  creditLedgers: string;
  amount: number;
  status: string;
  isCancelled: boolean;
  canCancel: boolean;
  raw: any;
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
  { key: "date", label: "Date", sortable: true },
  { key: "voucherNo", label: "Voucher No" },
  { key: "reference", label: "Reference" },
  { key: "debitLedgers", label: "Debit" },
  { key: "creditLedgers", label: "Credit" },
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
  // Same rule as the backend (require_financial_cancellation_authority): admin, or ACCOUNTS plus the
  // document permission. Bill settlements need the report's permission, voucher entries need JOURNAL.
  const hasAccounts = hasPermission(permissions, "ACCOUNTS");
  const canCancelBillwise = isAdmin || (hasAccounts && hasPermission(permissions, permission));
  const canCancelVoucher = isAdmin || (hasAccounts && hasPermission(permissions, "JOURNAL"));
  const canCancel = canCancelBillwise || canCancelVoucher;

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
      const [voucherRes, billwiseRes, bankRes] = await Promise.all([
        getAccountingVouchers(voucherType),
        voucherType === "payment" && typeof getPayments === "function"
          ? Promise.resolve(getPayments({ include_cancelled: true })).catch(() => null)
          : voucherType === "receipt" && typeof getReceipts === "function"
            ? Promise.resolve(getReceipts({ include_cancelled: true })).catch(() => null)
            : Promise.resolve(null),
        Promise.resolve(getBanks()).catch(() => null),
      ]);
      const list = getResponseList<AccountingVoucherRecord>(voucherRes);
      const voucherRows: AccountingVoucherReportRow[] = list.map((v) => {
        const status = String(v.status || "posted").toLowerCase();
        const isCancelled = status === "cancelled" || status === "reversed";
        return {
          id: v.id,
          rawId: v.id,
          source: "voucher",
          voucherNo: v.voucher_no || `#${v.id}`,
          date: printableDate(v.voucher_date),
          reference: v.ref_no || v.cheque_number || "-",
          debitLedgers: ledgerNames(v, "Debit"),
          creditLedgers: ledgerNames(v, "Credit"),
          amount: Number(v.grand_total ?? v.debit_total ?? 0),
          status,
          isCancelled,
          // Vouchers raised by another document are cancelled from that document; the backend refuses them here.
          canCancel: canCancelVoucher && !isCancelled && !v.is_system_generated && v.source_id == null,
          raw: v,
        };
      });
      const billwiseList = billwiseRes ? getResponseList<any>(billwiseRes) : [];
      const billwiseRows: AccountingVoucherReportRow[] = billwiseList.map((entry) => {
        const status = String(entry.status || "Completed").toLowerCase();
        const isCancelled = status === "cancelled" || status === "reversed";
        const modeLabel = entry.payment_type === "Cash" ? "Cash" : entry.bank_name || entry.payment_type || "-";
        const isPayment = voucherType === "payment";
        const partyLabel = isPayment
          ? entry.supplier_name || `Supplier #${entry.supplier_id}`
          : entry.customer_name || `Customer #${entry.customer_id}`;
        return {
          id: -Number(entry.id),
          rawId: Number(entry.id),
          source: "billwise",
          voucherNo: (isPayment ? entry.payment_no : entry.receipt_no) || `#${entry.id}`,
          date: printableDate(entry.payment_date),
          reference: (isPayment ? entry.bill_no : entry.invoice_no) || entry.cheque_number || entry.payment_type || "-",
          debitLedgers: isPayment ? partyLabel : modeLabel,
          creditLedgers: isPayment ? modeLabel : partyLabel,
          amount: Number(entry.amount ?? 0),
          status,
          isCancelled,
          canCancel: canCancelBillwise && !isCancelled,
          raw: entry,
        };
      });
      const merged = [...voucherRows, ...billwiseRows].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.voucherNo.localeCompare(a.voucherNo);
      });
      setRows(merged);
      setBanks(bankRes ? getResponseList<BankDetailsOption>(bankRes) : []);
    } catch (error) {
      setRows([]);
      setErrorMessage(apiErrorMessage(error, `Failed to load ${title.toLowerCase()}`));
    } finally {
      setLoading(false);
    }
  }, [voucherType, title, canCancelBillwise, canCancelVoucher]);

  useEffect(() => {
    load();
  }, [load]);

  const buildPrintData = async (row: AccountingVoucherReportRow) => {
    try {
      if (row.source === "billwise") {
        const profile = await fetchCompanyProfile();
        const raw = row.raw || {};
        const synthetic = {
          id: row.rawId,
          voucher_no: row.voucherNo,
          voucher_type: voucherType,
          voucher_date: raw.payment_date || row.date,
          ref_no: row.reference,
          narration: raw.remarks || "",
          grand_total: row.amount,
          debit_total: row.amount,
          credit_total: row.amount,
          bank_id: raw.bank_id ?? null,
          cheque_number: raw.cheque_number ?? null,
          cheque_date: raw.cheque_date ?? null,
          pdc_cheque: Boolean(raw.pdc_cheque),
          status: row.status,
          lines: [
            { ledger_id: 0, ledger_name: row.debitLedgers, entry_type: "Debit" as const, amount: row.amount },
            { ledger_id: 0, ledger_name: row.creditLedgers, entry_type: "Credit" as const, amount: row.amount },
          ],
        } as unknown as AccountingVoucherRecord;
        return buildSavedVoucherPrintSnapshot(synthetic, profile, banks);
      }
      const [detailRes, profile] = await Promise.all([
        getAccountingVoucherById(row.rawId),
        fetchCompanyProfile(),
      ]);
      const full = getResponseObject<AccountingVoucherRecord>(detailRes, row.raw);
      return buildSavedVoucherPrintSnapshot(full, profile, banks);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load voucher for printing"));
      throw error;
    }
  };

  const handleConfirmCancel = async (reason: string) => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      if (cancelTarget.source === "billwise") {
        if (voucherType === "payment") {
          await cancelPayment(cancelTarget.rawId, reason);
        } else {
          await cancelReceipt(cancelTarget.rawId, reason);
        }
      } else {
        await cancelAccountingVoucher(cancelTarget.rawId, reason);
      }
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
    expandable: true,
    renderExpanded: (row) => <VoucherRowDetails row={row} />,
    onActionClick: (type, row) => {
      if (type === "cancel") setCancelTarget(row);
    },
  };

  return (
    <>
      <ReportListPage config={config} />
      {cancelTarget && (
        <CancelVoucherDialog
          voucherNo={cancelTarget.voucherNo}
          busy={cancelling}
          onClose={() => !cancelling && setCancelTarget(null)}
          onConfirm={handleConfirmCancel}
        />
      )}
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import ReportListPage, {
  type ReportPageConfig,
} from "../../components/reports/ReportListPage";
import CancelTransactionModal from "../../components/common/CancelTransactionModal";
import DepositChequesModal, { type DepositChequeItem } from "../../components/common/DepositChequesModal";
import DepositSlipHistoryModal from "../../components/common/DepositSlipHistoryModal";
import ClearChequeModal, { type ClearChequeModalItem } from "../../components/common/ClearChequeModal";
import UnclearChequeModal, { type UnclearChequeModalItem } from "../../components/common/UnclearChequeModal";
import {
  createDepositSlip,
  markPaymentPresented,
  clearIncomingCheque,
  unclearIncomingCheque,
  clearOutgoingCheque,
  unclearOutgoingCheque,
} from "../../services/accounting/chequeDepositService";
import { cancelReceipt, cancelPayment } from "../../services/billing/ledgerService";
import { cancelVoucher } from "../../services/accounting/voucherService";
import {
  chequeRegisterColumns,
  pdcReportColumns,
} from "../../components/reports/chequeReportColumns";
import {
  getChequeRegisterReport,
  getPdcReport,
  getReportErrorMessage,
} from "../../services/reports/reportsService";
import { computeDirectionTotals } from "../../utils/tableTotals";
import { getTenantCurrency } from "../../utils/printCompanyProfile";
import { useAuthStore } from "../../store/authStore";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";
import { hasPermission } from "../../utils/permissionAliases";
import { currencyCode } from "../../utils/currency";
import { formatMoney } from "../../utils/currency";

type ChequeReportKind = "cheque-register" | "pdc";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};


const buildInfo = (row: any, currency: string = currencyCode()) => [
  { label: "Cheque No", value: row.chequeNo || "-" },
  { label: "Cheque Date", value: row.chequeDate || "-" },
  { label: "Party Name", value: row.partyName || "-" },
  { label: "Bank", value: row.bankName || "-" },
  { label: "Type", value: row.type || "-" },
  { label: "Amount", value: `${formatMoney(row.amount)} ${currency}` },
  { label: "Status", value: row.status || "-" },
  { label: "Cleared Date", value: row.clearedDate || "-" },
  { label: "Lifecycle State", value: row.lifecycleStatus || "-" },
  { label: "Deposit Slip", value: row.depositSlipNo || "-" },
  { label: "Deposit Date", value: row.depositDate || "-" },
  { label: "Presented Date", value: row.presentedDate || "-" },
  { label: "Due In", value: row.dueIn || "-" },
  { label: "Voucher No", value: row.voucherNo || "-" },
  { label: "Voucher Date", value: row.voucherDate || "-" },
  { label: "Voucher Type", value: row.voucherType || "-" },
  { label: "Reference No", value: row.referenceNo || "-" },
  { label: "Payment Mode", value: row.paymentMode || "-" },
  { label: "Source Type", value: row.sourceType || "-" },
  { label: "PDC Cheque", value: row.pdcCheque ? "Yes" : "No" },
  { label: "Created Date", value: row.createdDate || "-" },
  { label: "Created Time", value: row.createdTime || "-" },
  { label: "Created By", value: row.createdBy || "-" },
  { label: "Created Role", value: row.createdByRole || "-" },
  { label: "Narration", value: row.narration || "-" },
];

const buildDetails = (row: any) =>
  (Array.isArray(row.lines) ? row.lines : []).map((line: any, index: number) => ({
    slNo: index + 1,
    ledgerName: line.ledgerName || "-",
    entryType: line.entryType || "-",
    debit: formatMoney(line.debit),
    credit: formatMoney(line.credit),
    narration: line.narration || "-",
  }));

const mapRows = (rows: any[], currency: string = currencyCode()) =>
  rows.map((row) => ({
    ...row,
    info: buildInfo(row, currency),
    details: buildDetails(row),
  }));

export default function ChequeReportPage({ kind }: { kind: ChequeReportKind }) {
  const isPdc = kind === "pdc";
  const role = useAuthStore((s) => s.role);
  const permissions = useAuthStore((s) => s.permissions);
  const hasAccounts = hasPermission(permissions, "ACCOUNTS");
  const canCancel =
    role === "admin" ||
    (hasAccounts &&
      (hasPermission(permissions, "RECEIPT") ||
        hasPermission(permissions, "PAYMENT") ||
        hasPermission(permissions, "JOURNAL")));
  const canDeposit = role === "admin" || (hasAccounts && hasPermission(permissions, "RECEIPT"));
  const canPresent = role === "admin" || (hasAccounts && hasPermission(permissions, "PAYMENT"));
  const canClearReceipt = role === "admin" || (hasAccounts && hasPermission(permissions, "RECEIPT"));
  const canClearPayment = role === "admin" || (hasAccounts && hasPermission(permissions, "PAYMENT"));
  const canViewDepositSlips =
    role === "admin" ||
    hasPermission(permissions, "CHEQUE_REGISTER_REPORT") ||
    hasPermission(permissions, "REPORT");
  const today = localDate(new Date());
  const futureDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return localDate(d);
  };
  const [initialFilters] = useState(() => ({
    fromDate: today,
    toDate: isPdc ? futureDate() : today,
  }));
  const [currency, setCurrency] = useState(currencyCode());
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancelRow, setCancelRow] = useState<any | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [depositCheques, setDepositCheques] = useState<DepositChequeItem[]>([]);
  const [depositing, setDepositing] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Clearance modal states
  const [clearRow, setClearRow] = useState<ClearChequeModalItem | null>(null);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  const [unclearRow, setUnclearRow] = useState<UnclearChequeModalItem | null>(null);
  const [unclearing, setUnclearing] = useState(false);
  const [unclearError, setUnclearError] = useState<string | null>(null);

  const handleConfirmDeposit = async (depositDate: string, remarks?: string) => {
    if (depositCheques.length === 0) return;
    setDepositing(true);
    setDepositError(null);
    try {
      const bankId = depositCheques[0].bankId;
      const receiptIds = depositCheques.map((c) => c.rawId);
      const res = await createDepositSlip({
        bank_id: bankId,
        deposit_date: depositDate,
        receipt_ids: receiptIds,
        remarks,
      });
      toast.success(res?.message || "Deposit slip created successfully");
      setDepositCheques([]);
      loadReport();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to create deposit slip";
      setDepositError(msg);
      toast.error(msg);
    } finally {
      setDepositing(false);
    }
  };

  const handleConfirmClear = async (clearedDate: string) => {
    if (!clearRow) return;
    setClearing(true);
    setClearError(null);
    try {
      const isReceipt = clearRow.type === "Received";
      let res;
      if (isReceipt) {
        res = await clearIncomingCheque(clearRow.rawId, clearedDate);
      } else {
        res = await clearOutgoingCheque(clearRow.rawId, clearedDate);
      }
      toast.success(res?.message || "Cheque cleared successfully");
      setClearRow(null);
      loadReport();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to clear cheque";
      setClearError(msg);
      toast.error(msg);
    } finally {
      setClearing(false);
    }
  };

  const handleConfirmUnclear = async () => {
    if (!unclearRow) return;
    setUnclearing(true);
    setUnclearError(null);
    try {
      const isReceipt = unclearRow.type === "Received";
      let res;
      if (isReceipt) {
        res = await unclearIncomingCheque(unclearRow.rawId);
      } else {
        res = await unclearOutgoingCheque(unclearRow.rawId);
      }
      toast.success(res?.message || "Cheque clearance reversed successfully");
      setUnclearRow(null);
      loadReport();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to un-clear cheque";
      setUnclearError(msg);
      toast.error(msg);
    } finally {
      setUnclearing(false);
    }
  };

  const handleConfirmCancel = async (reason: string) => {
    if (!cancelRow) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const rawId = cancelRow.id;
      if (typeof rawId === "string" && rawId.startsWith("receipt-")) {
        const receiptId = parseInt(rawId.replace("receipt-", ""), 10);
        await cancelReceipt(receiptId, reason);
      } else if (typeof rawId === "string" && rawId.startsWith("payment-")) {
        const paymentId = parseInt(rawId.replace("payment-", ""), 10);
        await cancelPayment(paymentId, reason);
      } else if (cancelRow.sourceType === "Customer Receipt") {
        await cancelReceipt(Number(rawId), reason);
      } else if (cancelRow.sourceType === "Supplier Payment") {
        await cancelPayment(Number(rawId), reason);
      } else {
        await cancelVoucher(Number(rawId));
      }
      toast.success("Transaction cancelled successfully");
      setCancelRow(null);
      loadReport();
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to cancel transaction";
      setCancelError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    getTenantCurrency()
      .then((curr) => {
        if (mounted && curr) setCurrency(curr);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const branchScope = useStatementBranchScope();
  const lastFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadReport = (filters?: { fromDate?: string; toDate?: string } | null, currSymbol?: string) => {
    lastFilters.current = filters ?? null;
    setErrorMessage(null);
    setLoading(true);
    const loader = isPdc ? getPdcReport : getChequeRegisterReport;
    loader({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, branchScope)
      .then((rows) => setData(mapRows(rows || [], currSymbol || currency)))
      .catch((error) => {
        setData([]);
        setErrorMessage(
          getReportErrorMessage(
            error,
            isPdc ? "Failed to load PDC report" : "Failed to load cheque register",
          ),
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport(initialFilters, currency);
  }, [initialFilters, isPdc]);

  // The admin picked another branch: the same dates again, for that branch's books.
  const scopeShown = useRef(branchScope);
  useEffect(() => {
    if (scopeShown.current === branchScope) return;
    scopeShown.current = branchScope;
    loadReport(lastFilters.current, currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

  useEffect(() => {
    setData((prev) => mapRows(prev, currency));
  }, [currency]);

  const renderSummaryCards = (rows: any[]) => {
    const dirTotals = computeDirectionTotals(
      rows,
      (row: any) =>
        row.status === "Cancelled" ||
        row.status === "reversed" ||
        row.isCancelled === true,
    );
    return (
      <div className="flex flex-wrap items-center gap-4 py-1">
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs shadow-sm">
          <span className="font-semibold text-emerald-800">Total Received:</span>
          <span className="font-bold text-emerald-900">{formatMoney(dirTotals.totalReceived)} {currency}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs shadow-sm">
          <span className="font-semibold text-blue-800">Total Issued:</span>
          <span className="font-bold text-blue-900">{formatMoney(dirTotals.totalIssued)} {currency}</span>
        </div>
        {canViewDepositSlips && (
          <button
            type="button"
            onClick={() => setHistoryModalOpen(true)}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
          >
            <span>📋</span> Deposit Slips
          </button>
        )}
      </div>
    );
  };

  const config: ReportPageConfig = {
    breadcrumbType: isPdc ? "pdc_report" : "cheque_register_report",
    title: isPdc ? "PDC Report" : "Cheque Register",
    subtitle: isPdc
      ? "Post-dated cheques for the selected period"
      : "Received and issued cheques for the selected period",
    subtitleSingle: isPdc ? "Selected PDC" : "Selected cheque",
    columns: isPdc ? pdcReportColumns : chequeRegisterColumns,
    data,
    dateKey: "chequeDate",
    dateColumnKey: "chequeDate",
    amountKeys: ["amount"],
    totalKeys: ["amount"],
    excludeFromTotals: (row: any) =>
      row.status === "Cancelled" ||
      row.status === "reversed" ||
      row.isCancelled === true,
    filtersSlot: (rows: any[]) => (
      <div className="space-y-2">
        <AdminBranchSelector />
        {renderSummaryCards(rows)}
      </div>
    ),
    computeCustomTotals: (rows: any[]) => {
      const dirTotals = computeDirectionTotals(
        rows,
        (row: any) =>
          row.status === "Cancelled" ||
          row.status === "reversed" ||
          row.isCancelled === true,
      );
      return {
        amount: `Rec: ${formatMoney(dirTotals.totalReceived)} | Iss: ${formatMoney(dirTotals.totalIssued)}`,
      };
    },
    expandable: true,
    actions: {
      print: true,
      cancel: canCancel,
      deposit: canDeposit,
      present: canPresent,
      clearCheque: canClearReceipt || canClearPayment,
      unclearCheque: canClearReceipt || canClearPayment,
    },
    onActionClick: async (type: string, row: any) => {
      if (type === "deposit") {
        if (!canDeposit) {
          toast.error("You do not have permission to deposit cheques.");
          return;
        }
        const rawId = row.rawId || (typeof row.id === "string" ? parseInt(row.id.replace("receipt-", ""), 10) : Number(row.id));
        setDepositCheques([
          {
            id: row.id,
            rawId,
            chequeNo: row.chequeNo,
            chequeDate: row.chequeDate,
            partyName: row.partyName,
            bankName: row.bankName,
            bankId: row.bankId,
            amount: Number(row.amount) || 0,
            currency,
          },
        ]);
        setDepositError(null);
        return;
      }
      if (type === "present") {
        if (!canPresent) {
          toast.error("You do not have permission to mark cheques presented.");
          return;
        }
        if (row.chequeDate && row.chequeDate > today) {
          toast.error(`Cheque dated ${row.chequeDate} cannot be presented before its cheque date.`);
          return;
        }
        const paymentId = row.rawId || (typeof row.id === "string" ? parseInt(row.id.replace("payment-", ""), 10) : Number(row.id));
        try {
          await markPaymentPresented(paymentId);
          toast.success("Cheque marked as Presented successfully");
          loadReport();
        } catch (err: any) {
          const msg = err?.response?.data?.detail || err?.message || "Failed to mark cheque presented";
          toast.error(msg);
        }
        return;
      }
      if (type === "clearCheque") {
        const isReceipt =
          (typeof row.id === "string" && row.id.startsWith("receipt-")) ||
          row.type === "Received" ||
          row.sourceType === "Customer Receipt";
        const allowed = isReceipt ? canClearReceipt : canClearPayment;
        if (!allowed) {
          toast.error(`You do not have permission to clear this ${isReceipt ? "receipt" : "payment"} cheque.`);
          return;
        }
        const rawId =
          row.rawId ||
          (typeof row.id === "string"
            ? parseInt(row.id.replace("receipt-", "").replace("payment-", ""), 10)
            : Number(row.id));
        setClearRow({
          id: row.id,
          rawId,
          chequeNo: row.chequeNo,
          chequeDate: row.chequeDate,
          partyName: row.partyName,
          bankName: row.bankName,
          bankId: row.bankId,
          amount: Number(row.amount) || 0,
          currency,
          type: row.type,
          lifecycleStatus: row.lifecycleStatus,
          status: row.status,
        });
        setClearError(null);
        return;
      }
      if (type === "unclearCheque") {
        const isReceipt =
          (typeof row.id === "string" && row.id.startsWith("receipt-")) ||
          row.type === "Received" ||
          row.sourceType === "Customer Receipt";
        const allowed = isReceipt ? canClearReceipt : canClearPayment;
        if (!allowed) {
          toast.error(`You do not have permission to un-clear this ${isReceipt ? "receipt" : "payment"} cheque.`);
          return;
        }
        const rawId =
          row.rawId ||
          (typeof row.id === "string"
            ? parseInt(row.id.replace("receipt-", "").replace("payment-", ""), 10)
            : Number(row.id));
        setUnclearRow({
          id: row.id,
          rawId,
          chequeNo: row.chequeNo,
          chequeDate: row.chequeDate,
          partyName: row.partyName,
          bankName: row.bankName,
          bankId: row.bankId,
          amount: Number(row.amount) || 0,
          currency,
          type: row.type,
          lifecycleStatus: row.lifecycleStatus,
          status: row.status,
          clearedDate: row.clearedDate,
        });
        setUnclearError(null);
        return;
      }
      if (type === "cancel") {
        if (!canCancel) return;
        const isReceipt =
          (typeof row.id === "string" && row.id.startsWith("receipt-")) ||
          row.sourceType === "Customer Receipt";
        const isPayment =
          (typeof row.id === "string" && row.id.startsWith("payment-")) ||
          row.sourceType === "Supplier Payment";
        const allowed =
          role === "admin" ||
          (hasAccounts &&
            ((isReceipt && hasPermission(permissions, "RECEIPT")) ||
              (isPayment && hasPermission(permissions, "PAYMENT")) ||
              (!isReceipt && !isPayment && hasPermission(permissions, "JOURNAL"))));
        if (!allowed) {
          toast.error("You do not have permission to cancel this transaction.");
          return;
        }
        setCancelRow(row);
        setCancelError(null);
      }
    },
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadReport,
    loading,
    loadingMessage: isPdc ? "Loading PDC report..." : "Loading cheque register...",
    errorMessage,
  };

  return (
    <>
      <ReportListPage config={config} />
      <CancelTransactionModal
        open={Boolean(cancelRow)}
        onClose={() => {
          if (!cancelling) {
            setCancelRow(null);
            setCancelError(null);
          }
        }}
        onConfirm={handleConfirmCancel}
        item={cancelRow ? { ...cancelRow, currency } : null}
        loading={cancelling}
        errorMessage={cancelError}
      />
      <DepositChequesModal
        open={depositCheques.length > 0}
        onClose={() => {
          if (!depositing) {
            setDepositCheques([]);
            setDepositError(null);
          }
        }}
        onConfirm={handleConfirmDeposit}
        cheques={depositCheques}
        loading={depositing}
        errorMessage={depositError}
      />
      <DepositSlipHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        currency={currency}
        canVoid={canDeposit}
        canClear={canClearReceipt}
        onSlipVoided={() => loadReport()}
      />
      <ClearChequeModal
        open={Boolean(clearRow)}
        onClose={() => {
          if (!clearing) {
            setClearRow(null);
            setClearError(null);
          }
        }}
        onConfirm={handleConfirmClear}
        item={clearRow}
        loading={clearing}
        errorMessage={clearError}
      />
      <UnclearChequeModal
        open={Boolean(unclearRow)}
        onClose={() => {
          if (!unclearing) {
            setUnclearRow(null);
            setUnclearError(null);
          }
        }}
        onConfirm={handleConfirmUnclear}
        item={unclearRow}
        loading={unclearing}
        errorMessage={unclearError}
      />
    </>
  );
}

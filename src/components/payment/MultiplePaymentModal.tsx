import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import CommonModal from "../POS/CommonModal";
import Select from "../common/Select";
import { activePaymentModes, isRetiredPaymentMode } from "../../services/billing/paymentModes";
import { customerLedgerBalanceTone, formatCustomerLedgerBalance, type CustomerLedgerBalance } from "../Billing/useCustomers";
import { defaultPaymentAmount, remainingPaymentAmount } from "./paymentAmountDefaults";
import { formatMoney } from "../../utils/currency";
import { currencyDecimals, moneyTolerance, paymentSlack } from "../../utils/money";

export interface PaymentEntry {
  id: number;
  mode: string;
  amount: number;
  // Which specific Bank this row settles through, when mode === "BANK"
  // (a fixed payment mode, never a bank's own name). Undefined/null for
  // CASH/CREDIT rows. Defaults to this admin's Primary eligible bank;
  // overridable per-row via the inline Change control. Without this a
  // BANK-mode split had no way to say WHICH bank once 2+ exist — the
  // backend either guessed wrong (credited the Supplier) or hard-failed.
  // See paynttax-B/migrations/versions/20260819c_add_bank_id_to_purchase_payments.py.
  bank_id?: number | null;
  uses_existing_ledger_credit?: boolean;
}

interface BankOption {
  id?: number;
  bank_id?: number;
  name?: string;
  is_primary?: boolean;
}

interface PaymentModeModalProps {
  open: boolean;
  onClose: () => void;
  onDone: (payments: PaymentEntry[]) => void;
  onPaymentsPreview?: (payments: PaymentEntry[]) => void;
  saleTotal?: number;
  paymentModes?: string[];
  initialPayments?: PaymentEntry[];
  // Banks eligible for payment mode (List in Payment Mode ON + BANK
  // ACCOUNTS group) — already filtered by PaymentSection. "BANK" is a
  // fixed mode, never a bank name; picking it defaults to defaultBankId
  // (this admin's Primary among these), with a per-row Change to override
  // for this one split only.
  eligibleBanks?: BankOption[];
  defaultBankId?: number | null;
  customerBalance?: CustomerLedgerBalance;
  currency?: string;
  billingPaymentUi?: boolean;
  partyLabel?: "customer" | "supplier";
  // Shown under Credit when no balance is passed (POS): who will owe it.
  partyName?: string;
}

const defaultModes = ["Cash", "Credit"];
const formatAmount = (value: number) => formatMoney(Number(value || 0));
const isBankMode = (mode: string) => mode.trim().toUpperCase() === "BANK";

export function PaymentModeModal({
  open,
  onClose,
  onDone,
  onPaymentsPreview,
  saleTotal = 0,
  paymentModes = defaultModes,
  initialPayments = [],
  eligibleBanks = [],
  defaultBankId = null,
  customerBalance,
  currency = "",
  billingPaymentUi = false,
  partyLabel = "customer",
  partyName,
}: PaymentModeModalProps) {
  const [payments, setPayments] = useState<PaymentEntry[]>(initialPayments);
  const [mode, setMode] = useState("");
  const [amount, setAmount] = useState("");
  // Which bank the row-being-added will use, when mode === "BANK". Defaults
  // to defaultBankId whenever BANK is (re)selected; "Change" lets the user
  // override it for THIS split only, same as the single-mode Change button.
  const [pendingBankId, setPendingBankId] = useState<number | null>(defaultBankId);
  const [error, setError] = useState("");
  const [applyExistingCredit, setApplyExistingCredit] = useState(false);
  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);

  const getBankId = (bank: BankOption) => bank.id ?? bank.bank_id ?? null;
  const bankName = (id: number | null | undefined) =>
    eligibleBanks.find((bank) => getBankId(bank) === id)?.name;

  useEffect(() => {
    if (open) {
      setPayments(initialPayments);
      setMode("");
      setAmount("");
      setPendingBankId(defaultBankId);
      setError("");
      setApplyExistingCredit(false);
      setAmountManuallyEdited(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => { setApplyExistingCredit(false); }, [customerBalance?.customerId]);

  const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
  const balance = remainingPaymentAmount(saleTotal, payments);
  const isPaid = Math.abs(balance) <= paymentSlack();
  const availableCredit = customerBalance?.status === "ready"
    ? Math.max(0, -(customerBalance.amount ?? 0)) : 0;
  const allocatedCredit = payments.reduce((sum, payment) =>
    sum + (payment.uses_existing_ledger_credit ? payment.amount : 0), 0);

  const handleAdd = () => {
    setError("");

    if (!mode) {
      setError("Please select payment mode");
      return;
    }

    const fallbackAmount = !billingPaymentUi && balance > 0 ? balance : 0;
    const nextAmount = amount.trim() ? parseFloat(amount) : fallbackAmount;
    const paymentAmount = Number((nextAmount || 0).toFixed(currencyDecimals()));

    if (paymentAmount <= 0) {
      setError("Enter a valid amount");
      return;
    }

    if (paymentAmount > balance + paymentSlack()) {
      setError("Amount cannot be more than balance");
      return;
    }

    if (isRetiredPaymentMode(mode)) {
      setError("This historical payment method is no longer available for new payments.");
      return;
    }

    if (applyExistingCredit && mode.trim().toUpperCase() === "CREDIT") {
      if (customerBalance?.status !== "ready" || !customerBalance.customerId) {
        setError("Customer balance is not available. Try again after it loads.");
        return;
      }
      if (paymentAmount + allocatedCredit > availableCredit + Math.min(0.001, moneyTolerance())) {
        setError("Existing customer ledger credit is insufficient");
        return;
      }
    }

    // BANK carries the resolved bank_id (defaultBankId, or whatever the
    // user picked via the inline Change control below) — never the bank's
    // name as the mode string. CASH/CREDIT/other modes carry no bank_id.
    if (isBankMode(mode) && !pendingBankId) {
      setError("No eligible bank to use — enable 'List in Payment Mode' on a bank's ledger, or choose one below.");
      return;
    }
    const bank_id = isBankMode(mode) ? pendingBankId : null;

    const nextPayments = [
      ...payments,
      { id: Date.now(), mode: mode.toUpperCase(), amount: paymentAmount, bank_id,
        uses_existing_ledger_credit: mode.trim().toUpperCase() === "CREDIT" && applyExistingCredit },
    ];
    setPayments(nextPayments);
    onPaymentsPreview?.(nextPayments);
    setMode("");
    setAmount("");
    setApplyExistingCredit(false);
    setAmountManuallyEdited(false);
  };

  const handleRemove = (id: number) => {
    const remainingPayments = payments.filter((p) => p.id !== id);
    setPayments(remainingPayments);
    onPaymentsPreview?.(remainingPayments);
    if (billingPaymentUi && mode && !amountManuallyEdited) {
      setAmount(defaultPaymentAmount(remainingPaymentAmount(saleTotal, remainingPayments)));
    }
    setError("");
  };

  const handleEdit = (payment: PaymentEntry) => {
    const remainingPayments = payments.filter((row) => row.id !== payment.id);
    setPayments(remainingPayments);
    onPaymentsPreview?.(remainingPayments);
    setMode(payment.mode);
    setAmount(payment.amount.toFixed(currencyDecimals()));
    setAmountManuallyEdited(true);
    setPendingBankId(payment.bank_id ?? defaultBankId);
    setApplyExistingCredit(Boolean(payment.uses_existing_ledger_credit));
    setError("");
  };

  const handleDone = () => {
    if (payments.length === 0) {
      setError("Add at least one payment");
      return;
    }

    if (!isPaid) {
      setError(`Payments must match ${partyLabel === "supplier" ? "purchase" : "sale"} total`);
      return;
    }

    onDone(payments);
    onClose();
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Payment Mode" width="max-w-xl">
      <div className="space-y-4">
        <Select
          value={mode}
          onChange={(event) => {
            setMode(event.target.value);
            setError("");
            setApplyExistingCredit(false);
            if (isBankMode(event.target.value)) setPendingBankId(defaultBankId);
            if (billingPaymentUi && !amountManuallyEdited) setAmount(payments.length > 0 ? defaultPaymentAmount(balance) : "");
          }}
          className="h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#1f2d5a] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]"
        >
          <option value="">Payment Mode</option>
          {activePaymentModes(paymentModes).map((paymentMode) => (
            <option key={paymentMode} value={paymentMode}>
              {paymentMode.toUpperCase()}
            </option>
          ))}
        </Select>

        {mode.trim().toUpperCase() === "CREDIT" && (
          <div className={billingPaymentUi ? "text-xs" : "rounded-md bg-slate-100 px-2.5 py-2 text-xs text-[#1f2d5a]"}>
            <span className={`font-semibold ${customerBalance ? customerLedgerBalanceTone(customerBalance) : "text-slate-600"}`}>
              {customerBalance && customerBalance.customerId
                ? formatCustomerLedgerBalance(customerBalance, currency)
                : partyName || `Select ${partyLabel}`}
            </span>
          </div>
        )}

        {isBankMode(mode) && (
          <div className="flex items-center justify-between rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-[#1f2d5a]">
            <span className="truncate">
              {bankName(pendingBankId) ?? "No eligible bank"}
            </span>
            {eligibleBanks.length > 1 && (
              <Select
                value={pendingBankId ?? ""}
                onChange={(event) =>
                  setPendingBankId(event.target.value ? Number(event.target.value) : null)
                }
                className="ml-2 h-7 rounded-md border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-[#0b74c4]"
                title="Use a different bank for this split only"
              >
                {eligibleBanks.map((bank) => (
                  <option key={getBankId(bank)} value={getBankId(bank) ?? ""}>
                    {bank.name} {bank.is_primary ? "(Primary)" : ""}
                  </option>
                ))}
              </Select>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-5">
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setAmountManuallyEdited(true);
              setError("");
            }}
            placeholder="Amount"
            className="h-11 flex-1 rounded-md border border-gray-300 px-4 text-sm outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="h-11 w-full sm:w-44 rounded-md bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f]"
          >
            Add
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        <div className="min-h-[145px] max-h-[220px] space-y-2 overflow-y-auto">
          {payments.map((payment) => (
            <div
              key={payment.id}
              className="flex h-11 items-center justify-between bg-gray-200 px-3 text-sm font-bold text-[#1f2d5a]"
            >
              <span className="min-w-0 truncate">
                {payment.mode.toUpperCase()}
                {!billingPaymentUi && (isBankMode(payment.mode) && payment.bank_id
                  ? ` (${bankName(payment.bank_id) ?? `bank #${payment.bank_id}`})`
                  : partyLabel === "supplier" ? "" : payment.uses_existing_ledger_credit ? " (existing ledger Cr)" :
                    payment.mode.toUpperCase() === "CREDIT" ? " (unpaid)" : "")}{" "}
                - {currency ? `${currency} ` : ""}{formatAmount(payment.amount)}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {billingPaymentUi && (
                  <button type="button" onClick={() => handleEdit(payment)}
                    className="h-8 rounded px-2 text-xs text-blue-700 hover:bg-blue-50"
                    aria-label="Edit payment">Edit</button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(payment.id)}
                  className="flex h-8 w-8 items-center justify-center rounded text-red-600 transition hover:bg-red-50"
                  aria-label="Remove payment"
                >
                  <Trash2 size={17} />
                </button>
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-y-3 text-sm font-bold text-[#1f2d5a]">
          <>
            <span className={`col-span-2 ${isPaid ? "text-green-600" : "text-red-600"}`}>
              Remaining: {currency ? `${currency} ` : ""}{formatAmount(Math.max(balance, 0))}
            </span>
          </>
          <span>{partyLabel === "supplier" ? "Purchase Total" : "Sale Total"}: {currency ? `${currency} ` : ""}{formatAmount(saleTotal)}</span>
          <span className="text-right">Total: {currency ? `${currency} ` : ""}{formatAmount(paidTotal)}</span>
        </div>
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-5 border-t border-gray-200 px-5 py-3">
        <button
          type="button"
          onClick={() => {
            setPayments(initialPayments);
            onClose();
          }}
          className="h-10 w-24 rounded-md bg-red-500 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-10 w-20 rounded-md bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f]"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}

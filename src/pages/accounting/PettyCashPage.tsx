import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";
import { formatDisplayDate } from "../../utils/localDate";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRightLeft, Plus } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CommonModal from "../../components/POS/CommonModal";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getAccountGroups } from "../../services/creations/accountGroupService";
import {
  cancelExpense,
  createExpense,
  getExpenses,
  getPettyCashFunds,
  type Expense,
  type PettyCashFund,
} from "../../services/billing/shiftService";
import SearchableSelect from "../../components/common/SearchableSelect";
import Select from "../../components/common/Select";
import { useAuthStore } from "../../store/authStore";
import { currencySign, formatMoney } from "../../utils/currency";
import { moneyStep } from "../../utils/money";

// Same "which Chart-of-Accounts groups count as Expense" rule the backend
// enforces (ShiftRepository._resolve_expense_ledger) and ShiftModal.tsx's
// Payout dropdown mirrors -- kept identical in both places so a cashier's
// POS Pay Out and a back-office manager's Petty Cash Book entry offer the
// exact same category list.
type ExpenseLedgerOption = { id: number; name: string };

// Expense ledgers that can never be paid out of the cash drawer (non-cash
// accounting entries, stock/COGS, tax, rounding). Backend still only requires
// EXPENSE type; this just keeps routine petty cash pickers short.
const NON_CASH_EXPENSE = /depreciation|amortiz|amortis|bad debt|provision|write.?off|cost of goods|cogs|purchase|round.?off|discount|tax|gst|tds|stock|inventory|opening|closing|exchange (gain|loss)|forex/i;

// A back-office expense carries its business date (midnight); a POS drawer payout the moment it was paid.
const expenseWhen = (value: string) =>
  /T00:00(:00(\.0+)?)?(Z|\+00:?00)?$/.test(String(value))
    ? formatDisplayDate(value)
    : formatDateTimeInTenantTz(value);

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const today = () => formatLocalDate(new Date());

const firstDayOfMonth = () => {
  const now = new Date();
  return formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1));
};

const money = (value: unknown) => `${currencySign()}${formatMoney(Number(value || 0))}`;

const labelClass = "mb-1 block text-xs font-medium text-slate-600";
const inputClass =
  "h-10 w-full rounded-md border border-[#B8C7DD] bg-white px-3 text-sm text-[#0d254b] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
const thClass =
  "border-r border-[#2f66bd] px-3 py-2 text-left text-xs font-medium uppercase text-white last:border-r-0";
const tdClass = "border-r border-gray-300 px-3 py-2 text-[#0d254b] last:border-r-0";

const errorTextClass = "mt-1 text-xs text-red-600";
const invalidInputClass = "border-red-500 focus:border-red-500 focus:ring-red-500";
type FormErrors = { amount?: string; category?: string; reason?: string; form?: string };

const errMsg = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.response?.data?.detail || fallback;

export default function PettyCashPage() {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === "admin";
  const [fromDate, setFromDate] = useState(firstDayOfMonth());
  const [toDate, setToDate] = useState(today());
  const [expenses, setExpenses] = useState<Expense[]>([]);
  // Start true: first fetch runs on mount, so never flash the empty state.
  const [loading, setLoading] = useState(true);
  const [funds, setFunds] = useState<PettyCashFund[]>([]);
  const [selectedFundId, setSelectedFundId] = useState<string>("");
  const [cancelTarget, setCancelTarget] = useState<Expense | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Same-tick guard (state updates are async) + the key of the current attempt: it is kept across
  // an uncertain network failure and replaced as soon as the entered expense changes or is saved.
  const submitInFlight = useRef(false);
  const expenseAttempt = useRef<{ sig: string; key: string }>({ sig: "", key: "" });
  const [ledgers, setLedgers] = useState<ExpenseLedgerOption[]>([]);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [expenseAccountId, setExpenseAccountId] = useState("");
  const [date, setDate] = useState(today());
  const [errors, setErrors] = useState<FormErrors>({});
  const loadExpenses = async () => {
    // A date input reports "" while it is cleared or half typed.
    if (!fromDate || !toDate) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      // toDate is a date-only input -- widen it to end-of-day so an
      // expense logged any time ON that day is included, not just ones at
      // exactly midnight.
      const res = await getExpenses({
        date_from: `${fromDate}T00:00:00`,
        date_to: `${toDate}T23:59:59`,
        limit: 200,
        fund: "backoffice", // all back-office Petty Cash / Cash in Hand expenses; POS drawer payouts stay out
      });
      const data = res?.data?.data ?? res?.data ?? [];
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(errMsg(err, "Failed to load expenses"));
    } finally {
      setLoading(false);
    }
  };

  const pickPreferredFundId = (fundList: PettyCashFund[]) => {
    const def = fundList.find((f) => f.is_default);
    if (def && Number(def.balance || 0) > 0) return String(def.id);
    const funded = fundList.find((f) => f.kind === "fund" && Number(f.balance || 0) > 0);
    if (funded) return String(funded.id);
    const general = fundList.find((f) => f.kind === "general");
    if (general) return String(general.id);
    return def ? String(def.id) : fundList[0] ? String(fundList[0].id) : "";
  };

  const loadFunds = async () => {
    try {
      const res = await getPettyCashFunds();
      const data = res?.data?.data ?? [];
      const list = Array.isArray(data) ? data : [];
      setFunds(list);
      setSelectedFundId((prev) =>
        prev && list.some((f) => String(f.id) === prev) ? prev : pickPreferredFundId(list),
      );
      return list;
    } catch (err: any) {
      toast.error(errMsg(err, "Failed to load petty cash funds"));
      return [];
    }
  };

  useEffect(() => {
    loadExpenses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate]);

  useEffect(() => {
    loadFunds();
  }, []);

  // One default "Petty Cash" ledger per company.
  const defaultFund = funds.find((f) => f.is_default);
  const selectedFund =
    funds.find((f) => String(f.id) === String(selectedFundId)) ?? defaultFund;

  const openModal = async () => {
    setModalOpen(true);
    setAmount("");
    setReason("");
    setExpenseAccountId("");
    setDate(today());
    setErrors({});
    loadFunds().then((list) => {
      if (list.length > 0) setSelectedFundId(pickPreferredFundId(list));
    });
    try {
      const [ledgerRes, groupRes] = await Promise.all([getAllLedgers(), getAccountGroups()]);
      const rawLedgers = ledgerRes?.data?.data ?? ledgerRes?.data ?? [];
      const groups = groupRes?.data?.data ?? groupRes?.data ?? [];
      const expenseGroupNames = new Set(
        groups
          .filter((g: any) => (g.account_type || "").trim().toUpperCase() === "EXPENSE")
          .map((g: any) => (g.name || "").trim().toUpperCase()),
      );
      const options = rawLedgers
        .filter((l: any) => expenseGroupNames.has((l.account_group || "").trim().toUpperCase()))
        .filter((l: any) => !NON_CASH_EXPENSE.test(l.ledger_name || ""))
        .map((l: any) => ({ id: l.id, name: l.ledger_name }));
      setLedgers(options);
    } catch {
      // Non-fatal -- the Log Expense button below just stays disabled
      // (no categories to pick) if this fails.
    }
  };

  const handleLogExpense = async () => {
    const parsedAmount = parseFloat(amount);
    const next: FormErrors = {};
    if (isNaN(parsedAmount) || parsedAmount <= 0) next.amount = "Enter an amount greater than 0.";
    if (!expenseAccountId) next.category = "Expense Category is required.";
    if (!reason.trim()) next.reason = "Reason / Narration is required.";
    if (!next.amount && selectedFund?.kind === "fund" && selectedFund.balance != null && parsedAmount > selectedFund.balance) {
      next.amount = `Insufficient ${selectedFund.name} balance: ${money(selectedFund.balance)} available.${isAdmin ? " Replenish it first." : " Choose Cash in Hand (general) or ask an administrator to replenish it."}`;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setSubmitting(true);
    try {
      const body = {
        amount: parsedAmount,
        reason: reason.trim(),
        expense_account_id: Number(expenseAccountId),
        ...(selectedFund ? { fund_ledger_id: selectedFund.id } : {}),
        date: date ? `${date}T00:00:00` : undefined,
      };
      const sig = JSON.stringify(body);
      if (expenseAttempt.current.sig !== sig) {
        expenseAttempt.current = {
          sig,
          key:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`,
        };
      }
      await createExpense({ ...body, idempotency_key: expenseAttempt.current.key });
      expenseAttempt.current = { sig: "", key: "" };
      toast.success("Expense logged");
      setModalOpen(false);
      await Promise.all([loadExpenses(), loadFunds()]);
    } catch (err: any) {
      // Keep the modal open and show the backend's reason (e.g. date-aware
      // insufficient-funds) inline, next to the form.
      setErrors({ form: errMsg(err, "Failed to log expense") });
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  const handleCancelExpense = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelExpense(cancelTarget.id);
      toast.success("Expense cancelled");
      setCancelTarget(null);
      await Promise.all([loadExpenses(), loadFunds()]);
    } catch (err: any) {
      toast.error(errMsg(err, "Failed to cancel expense"));
    } finally {
      setCancelling(false);
    }
  };

  const total = expenses
    .filter((e) => e.status !== "cancelled")
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-2">
        <Breadcrumb type="petty_cash" />
        <ModuleTabs type="accounting" />
        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-lg font-semibold text-[#102c57]">Petty Cash Book</h1>
                <p className="text-xs text-slate-500">
                  Expenses paid from the Petty Cash ledger. POS drawer payouts are not included.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate("/accounting/contra", {
                        state: {
                          source: "petty-cash",
                          narration: "Petty Cash Replenishment",
                          addBlankCreditRow: true,
                          selectedLedger: defaultFund
                            ? { ledgerId: defaultFund.id, ledgerName: defaultFund.name, amount: 0 }
                            : undefined,
                        },
                      })
                    }
                    title="Opens a Contra voucher with Petty Cash as the debit ledger. Choose the Bank or Cash in Hand ledger to credit."
                    className="flex h-10 sm:h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#0146AD] bg-white px-3 text-sm font-bold text-[#0146AD] transition-colors hover:bg-[#EFF6FF]"
                  >
                    <ArrowRightLeft size={16} /> Replenish Fund
                  </button>
                )}
                <button
                  type="button"
                  onClick={openModal}
                  className="flex h-10 sm:h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]"
                >
                  <Plus size={16} /> Add Expense
                </button>
              </div>
            </div>

            {defaultFund && (
              <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
                <div className="min-w-[160px] rounded-md bg-slate-50 px-4 py-2 text-xs">
                  <div className="text-slate-500">{defaultFund.name} balance</div>
                  <div className={`text-sm font-bold ${Number(defaultFund.balance) < 0 ? "text-red-600" : "text-[#081b3f]"}`}>
                    {money(defaultFund.balance)}
                  </div>
                </div>
                {!isAdmin && Number(defaultFund.balance || 0) <= 0 && (
                  <p className="text-xs text-amber-700">
                    Replenishing Petty Cash is administrator-only; select <b>Cash in Hand (general)</b> in Add Expense or ask an administrator to replenish it.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 items-end gap-3 border-b border-slate-200 px-4 py-4 sm:flex sm:flex-wrap sm:px-5">
              <div className="min-w-0 sm:w-40">
                <label className={labelClass}>From</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="min-w-0 sm:w-40">
                <label className={labelClass}>To</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="col-span-2 rounded-md bg-slate-50 px-4 py-2 text-right text-xs sm:col-span-1 sm:ml-auto">
                <div className="text-slate-500">Expenses (selected period)</div>
                <div className="text-sm font-bold text-[#081b3f]">{money(total)}</div>
              </div>
            </div>

            <div className="m-2 sm:m-4 min-h-0 flex-1 overflow-hidden rounded-lg border border-gray-300 bg-white">
              <div className="h-full overflow-auto">
              <table className="rt-cards w-full min-w-[860px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#0146AD]">
                  <tr>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Source</th>
                    <th className={thClass}>Fund</th>
                    <th className={thClass}>Expense Category</th>
                    <th className={thClass}>Reason / Narration</th>
                    <th className={thClass}>Amount</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td className="py-16 text-center text-sm text-slate-400" colSpan={8}>
                        Loading…
                      </td>
                    </tr>
                  ) : expenses.length === 0 ? (
                    <tr>
                      <td className="py-16 text-center text-sm text-slate-400" colSpan={8}>
                        No Petty Cash expenses in this date range.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((e) => (
                      <tr
                        key={e.id}
                        className={`border-b border-gray-300 hover:bg-gray-50 ${e.status === "cancelled" ? "text-slate-400 line-through" : ""}`}
                      >
                        <td className={tdClass}>{expenseWhen(e.created_at)}</td>
                        <td className={tdClass}>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              e.source === "pos" ? "bg-[#EFF6FF] text-[#0146AD]" : "bg-[#FEF3C7] text-[#92400E]"
                            }`}
                          >
                            {e.source === "pos" ? "POS Drawer" : "Back Office"}
                          </span>
                        </td>
                        <td className={tdClass}>{e.source === "pos" ? "Cash in Hand (general)" : e.fund_ledger_name || "Cash in Hand (general)"}</td>
                        <td className={tdClass}>{e.expense_ledger_name || "—"}</td>
                        <td className={tdClass}>{e.reason || "—"}</td>
                        <td className={tdClass}>{money(e.amount)}</td>
                        <td className={tdClass}>{e.status === "cancelled" ? "Cancelled" : "Posted"}</td>
                        <td className={tdClass}>
                          {e.source === "backoffice" && e.status !== "cancelled" ? (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(e)}
                              className="rounded border border-red-300 px-2 py-0.5 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </div>
            </div>
          </div>
        </MineWhiteBody>
      </div>

      <CommonModal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Expense" width="max-w-md">
        <div className="space-y-3">
          <div>
            <label className={labelClass}>Amount</label>
            <input
              type="number"
              min="0"
              step={moneyStep()}
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => { if (e.target.value.startsWith("-")) return; setAmount(e.target.value); setErrors((x) => ({ ...x, amount: undefined, form: undefined })); }}
              className={`${inputClass} ${errors.amount ? invalidInputClass : ""}`}
              aria-invalid={!!errors.amount}
              autoFocus
            />
            {errors.amount && <p role="alert" className={errorTextClass}>{errors.amount}</p>}
          </div>
          <div>
            <label htmlFor="petty-cash-paid-from" className={labelClass}>Paid From</label>
            {funds.length > 0 ? (
              <Select
                id="petty-cash-paid-from"
                value={selectedFund ? String(selectedFund.id) : ""}
                onChange={(e) => {
                  setSelectedFundId(e.target.value);
                  setErrors((x) => ({ ...x, amount: undefined, form: undefined }));
                }}
                className={inputClass}
              >
                {funds.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    {f.kind === "fund" && f.balance != null
                      ? `${f.name} — ${money(f.balance)} available`
                      : f.name}
                  </option>
                ))}
              </Select>
            ) : (
              <input
                type="text"
                readOnly
                value="Petty Cash"
                className={`${inputClass} bg-slate-50`}
              />
            )}
          </div>
          <div>
            <label className={labelClass}>Expense Category</label>
            <SearchableSelect
              options={ledgers.map((l) => ({ value: String(l.id), label: l.name }))}
              value={expenseAccountId || null}
              placeholder="Search category…"
              onChange={(v) => { setExpenseAccountId(String(v)); setErrors((x) => ({ ...x, category: undefined, form: undefined })); }}
            />
            {errors.category && <p role="alert" className={errorTextClass}>{errors.category}</p>}
          </div>
          <div>
            <label className={labelClass}>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Reason / Narration</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => { setReason(e.target.value); setErrors((x) => ({ ...x, reason: undefined, form: undefined })); }}
              className={`${inputClass} ${errors.reason ? invalidInputClass : ""}`}
              aria-invalid={!!errors.reason}
              placeholder="e.g. Water delivery, courier charges"
            />
            {errors.reason && <p role="alert" className={errorTextClass}>{errors.reason}</p>}
          </div>
          {errors.form && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{errors.form}</p>}
          <button
            type="button"
            onClick={handleLogExpense}
            disabled={submitting}
            className="h-11 w-full rounded-md bg-[#0146AD] text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Logging…" : "Log Expense"}
          </button>
        </div>
      </CommonModal>

      <CommonModal
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Cancel Expense"
        width="max-w-md"
      >
        <div className="space-y-3 text-sm text-[#0d254b]">
          <p>
            Cancel this expense of <b>{money(cancelTarget?.amount)}</b>
            {cancelTarget?.expense_ledger_name ? ` (${cancelTarget.expense_ledger_name})` : ""}? A reversing entry is
            posted and the amount returns to {cancelTarget?.fund_ledger_name || "Petty Cash"}. The original stays on
            record.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="h-10 flex-1 rounded-md border border-slate-300 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={handleCancelExpense}
              disabled={cancelling}
              className="h-10 flex-1 rounded-md bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cancelling ? "Cancelling…" : "Cancel Expense"}
            </button>
          </div>
        </div>
      </CommonModal>
    </Layout>
  );
}

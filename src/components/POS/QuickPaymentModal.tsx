import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import CommonModal from "./CommonModal";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { createAccountingVoucher } from "../../services/accounting/voucherService";
import { todayLocalDate } from "../../utils/localDate";
import { getTenantCurrency } from "../../utils/printCompanyProfile";
import Select from "../common/Select";
import { currencyCode } from "../../utils/currency";
import { roundNearest } from "../../utils/money";

// Same expense-side account groups used by the app's Chart of Accounts
// (services/seedAccountGroups.py) -- anything under these is a valid
// "reason" for a cash-out (petty cash / supplier / delivery payment).
const EXPENSE_GROUPS = [
  "direct expense",
  "indirect expense",
  "manufacturing expense",
  "purchase account",
  "depreciation",
];

const CASH_GROUPS = ["cash-in-hand", "cash in hand"];

type LedgerOption = {
  id: number;
  ledger_name: string;
  account_group?: string;
  status?: string;
};

interface QuickPaymentModalProps {
  open: boolean;
  onClose: () => void;
}

export default function QuickPaymentModal({ open, onClose }: QuickPaymentModalProps) {
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);
  const [loadingLedgers, setLoadingLedgers] = useState(false);
  const [expenseLedgerId, setExpenseLedgerId] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [refNo, setRefNo] = useState("");
  const [narration, setNarration] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoadingLedgers(true);
    getAllLedgers()
      .then((res: any) => {
        const list: LedgerOption[] = res?.data?.data ?? res?.data ?? [];
        setLedgers(list);
      })
      .catch(() => toast.error("Failed to load ledgers"))
      .finally(() => setLoadingLedgers(false));
  }, [open]);

  const resetForm = () => {
    setExpenseLedgerId("");
    setAmount("");
    setRefNo("");
    setNarration("");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const expenseLedgers = ledgers.filter(
    (l) =>
      l.status !== "Suspended" &&
      EXPENSE_GROUPS.includes(String(l.account_group || "").trim().toLowerCase()),
  );

  const handleSubmit = async () => {
    const amt = Number(amount);
    if (!expenseLedgerId) {
      toast.error("Choose an expense ledger");
      return;
    }
    if (!amt || amt <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    const expenseLedger = ledgers.find((l) => String(l.id) === expenseLedgerId);
    if (!expenseLedger) {
      toast.error("Selected ledger not found");
      return;
    }
    const cashLedger = ledgers.find((l) =>
      CASH_GROUPS.includes(String(l.account_group || "").trim().toLowerCase()),
    );
    if (!cashLedger) {
      toast.error("No Cash-in-Hand ledger found. Create one in Ledger Master first.");
      return;
    }

    const roundedAmt = roundNearest(amt);

    try {
      setSaving(true);
      const res = await createAccountingVoucher({
        voucher_type: "payment",
        voucher_date: `${todayLocalDate()}T00:00:00`,
        // Was hardcoded "INR" for every tenant -- now the tenant's own
        // resolved currency (backend derives/validates it too as a
        // safety net, see utils.countryConfig.resolve_tenant_currency).
        currency: await getTenantCurrency(),
        ref_no: refNo || null,
        narration: narration || null,
        payment_mode: "CASH",
        debit_total: roundedAmt,
        credit_total: roundedAmt,
        grand_total: roundedAmt,
        lines: [
          {
            ledger_id: expenseLedger.id,
            ledger_name: expenseLedger.ledger_name,
            entry_type: "Debit",
            debit_amount: roundedAmt,
            credit_amount: 0,
            narration: narration || null,
          },
          {
            ledger_id: cashLedger.id,
            ledger_name: cashLedger.ledger_name,
            entry_type: "Credit",
            debit_amount: 0,
            credit_amount: roundedAmt,
            narration: narration || null,
          },
        ],
      });
      const voucherNo = res?.data?.data?.voucher_no || "";
      toast.success(voucherNo ? `Cash out saved -- ${voucherNo}` : "Cash out saved");
      handleClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || "Failed to save payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <CommonModal open={open} onClose={handleClose} title="Quick Payment / Cash Out">
      <div className="space-y-3">
        <div className="relative border border-gray-200 rounded px-3 pt-4 pb-2">
          <label className="absolute -top-2.5 left-3 bg-white px-1 text-xs text-gray-500">
            Expense Ledger / Reason
          </label>
          <Select
            value={expenseLedgerId}
            onChange={(e) => setExpenseLedgerId(e.target.value)}
            className="w-full text-sm focus:outline-none bg-transparent"
            disabled={loadingLedgers}
          >
            <option value="">{loadingLedgers ? "Loading..." : "Select ledger"}</option>
            {expenseLedgers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.ledger_name}
              </option>
            ))}
          </Select>
        </div>

        <div className="relative border border-gray-200 rounded px-3 pt-4 pb-2">
          <label className="absolute -top-2.5 left-3 bg-white px-1 text-xs text-gray-500">
            Amount ({currencyCode()})
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full text-sm focus:outline-none"
            placeholder="0.00"
            min="0"
          />
        </div>

        <div className="relative border border-gray-200 rounded px-3 pt-4 pb-2">
          <label className="absolute -top-2.5 left-3 bg-white px-1 text-xs text-gray-500">
            Ref / Bill No
          </label>
          <input
            type="text"
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            className="w-full text-sm focus:outline-none"
            placeholder="Optional"
          />
        </div>

        <div className="relative border border-gray-200 rounded px-3 pt-4 pb-2">
          <label className="absolute -top-2.5 left-3 bg-white px-1 text-xs text-gray-500">
            Narration / Note
          </label>
          <input
            type="text"
            value={narration}
            onChange={(e) => setNarration(e.target.value)}
            className="w-full text-sm focus:outline-none"
            placeholder="e.g. Water pack delivery"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={handleClose}
          className="px-5 py-1.5 border border-gray-300 text-sm text-gray-700 rounded hover:bg-gray-50 transition"
          disabled={saving}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          className="px-6 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition disabled:opacity-60"
          disabled={saving}
        >
          {saving ? "Saving..." : "Pay Cash Out"}
        </button>
      </div>
    </CommonModal>
  );
}

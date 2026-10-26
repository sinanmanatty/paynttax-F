import { useMemo, useRef, useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import AccountingVoucherHistory from "../../components/Accounting/AccountingVoucherHistory";
import {
  createContraVoucher,
  getContraLedgers,
} from "../../services/accounting/voucherService";
import { contraSignature, validateContraRows } from "./contraValidation";

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

// Contra reuses the Journal voucher layout (VoucherPage) -- Debit/Credit rows,
// searchable ledger select, totals, Back / Save & Print / Save -- restricted to
// Cash/Bank ledgers. The backend re-validates every rule.
export default function ContraVoucherPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  // Idempotency key per submission attempt: reused while the payload is
  // unchanged (a retry after a timeout cannot double-post), renewed on any
  // edit, cleared after a successful save.
  const attempt = useRef<{ sig: string; key: string }>({ sig: "", key: "" });

  const config = useMemo<VoucherPageConfig>(() => ({
    voucherType: "contra",
    breadcrumbType: "contra",
    title: "Contra",
    subtitle: "To manage all Cash / Bank transfers",
    defaultSeries: "CONTRA",
    seriesOptions: ["CONTRA"],
    initialRowType: "Debit",
    grandTotalSource: "debit",
    allowRemoveRow: true,
    newLedgerGroup: "CASH-IN-HAND",
    ledgersFn: async () => {
      const res = await getContraLedgers();
      const list = res?.data?.data ?? [];
      return {
        data: {
          data: list.map((l: any) => ({
            id: l.id,
            ledger_name: l.ledger_name,
            ledger_code: l.ledger_code || l.ledger_name,
            account_group: l.kind === "bank" ? "BANK ACCOUNTS" : "CASH-IN-HAND",
            status: l.status === "Inactive" ? "Suspended" : "Active",
          })),
        },
      };
    },
    validateRows: validateContraRows,
    saveFn: async (p) => {
      const sig = contraSignature(p);
      if (attempt.current.sig !== sig) attempt.current = { sig, key: newKey() };
      const res = await createContraVoucher({
        voucher_date: p.voucher_date ?? null,
        employee: p.employee ?? null,
        ref_no: p.ref_inv_no ?? null,
        narration: p.narration ?? null,
        lines: p.lines.map((l) => ({
          ledger_id: Number(l.ledger_id),
          entry_type: l.debit_credit,
          debit_amount: l.debit_credit === "Debit" ? Number(l.debit_amount).toFixed(2) : "0",
          credit_amount: l.debit_credit === "Credit" ? Number(l.credit_amount).toFixed(2) : "0",
          narration: l.narration ?? null,
        })),
        idempotency_key: attempt.current.key,
      });
      attempt.current = { sig: "", key: "" };
      return res;
    },
    onSaved: () => setRefreshKey((k) => k + 1),
    afterForm: <AccountingVoucherHistory voucherType="contra" refreshKey={refreshKey} />,
  }), [refreshKey]);

  return <VoucherPage config={config} />;
}

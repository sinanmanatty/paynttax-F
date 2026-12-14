import { useLanguage } from "../../i18n";
import { formatMoney } from "../../utils/currency";
import { printableDate } from "../../utils/savedInvoicePrint";

type Line = { entry: "Debit" | "Credit"; ledger: string; amount: number; narration?: string };

// Down-arrow panel of the Payment / Receipt report: everything saved on the row.
export default function VoucherRowDetails({ row }: { row: any }) {
  const { t } = useLanguage();
  const raw = row.raw || {};
  const billwise = row.source === "billwise";

  const lines: Line[] = billwise
    ? [
        { entry: "Debit", ledger: row.debitLedgers, amount: row.amount },
        { entry: "Credit", ledger: row.creditLedgers, amount: row.amount },
      ]
    : (Array.isArray(raw.lines) ? raw.lines : []).map((l: any) => ({
        entry: l.entry_type,
        ledger: l.ledger_name,
        amount: Number((l.entry_type === "Debit" ? l.debit_amount : l.credit_amount) ?? 0),
        narration: l.narration,
      }));

  const fields: [string, unknown][] = [
    ["Type", !billwise ? "Voucher entry" : raw.bill_no || raw.invoice_no ? "Bill settlement" : "On account"],
    ["Bill / Invoice No", billwise ? raw.bill_no || raw.invoice_no : undefined],
    ["Reference", billwise ? undefined : raw.ref_no],
    ["Payment mode", raw.payment_type || raw.payment_mode],
    ["Bank", raw.bank_name],
    ["Cheque No", raw.cheque_number],
    ["Cheque date", raw.cheque_date ? printableDate(raw.cheque_date) : undefined],
    ["Created by", raw.created_by],
    ["Narration", billwise ? raw.remarks : raw.narration],
    ["Cancellation", raw.cancellation_note],
  ];

  return (
    <div className="space-y-3 text-xs text-gray-700">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
        {fields
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="font-medium text-gray-500">{t(label)}</dt>
              <dd className="whitespace-pre-line break-words">{String(value)}</dd>
            </div>
          ))}
      </dl>
      <table className="w-full max-w-2xl border border-gray-200">
        <thead className="bg-slate-100">
          <tr>
            <th className="px-2 py-1 text-left">{t("Ledger")}</th>
            <th className="px-2 py-1 text-right">{t("Debit")}</th>
            <th className="px-2 py-1 text-right">{t("Credit")}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={index} className="border-t border-gray-200">
              <td className="px-2 py-1">
                {line.ledger}
                {line.narration ? <span className="block text-gray-500">{line.narration}</span> : null}
              </td>
              <td className="px-2 py-1 text-right">{line.entry === "Debit" ? formatMoney(line.amount) : ""}</td>
              <td className="px-2 py-1 text-right">{line.entry === "Credit" ? formatMoney(line.amount) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

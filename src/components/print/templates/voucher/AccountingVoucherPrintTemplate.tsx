import { printTaxNumberLabel } from "../../../../utils/taxLabels";
import { numberLocale } from "../../../../utils/currency";
import { moneyDigits } from "../../../../utils/money";

export type VoucherLedgerEntry = {
  id?: number | string;
  ledgerId?: number | null;
  ledgerName: string;
  entryType: "Debit" | "Credit";
  debitAmount: number;
  creditAmount: number;
  narration?: string | null;
};

export type AccountingVoucherPrintProps = {
  companyName?: string;
  companyAddress?: string;
  companyPhone?: string;
  trn?: string;
  country?: string | null;
  currencySymbol?: string;

  voucherType?: string;
  documentTitle?: string;
  numberLabel?: string;
  invoiceNo?: string;
  invoiceDate?: string;
  dueDate?: string;
  referenceLabel?: string;
  referenceNo?: string;
  documentStatus?: string;

  partyLabel?: string;
  customerName?: string;
  receivingAccount?: string;
  payingAccount?: string;
  sourceAccount?: string;
  destinationAccount?: string;

  paymentMode?: string;
  chequeNumber?: string;
  chequeDate?: string;
  salesman?: string;
  terms?: string;

  ledgerEntries?: VoucherLedgerEntry[];
  totalDebit?: number;
  totalCredit?: number;
  subtotal?: number;
  total?: number;

  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    iban?: string;
    swift?: string;
    branch?: string;
  } | null;

  items?: Array<{
    name?: string;
    description?: string;
    qty?: number;
    price?: number;
    tax?: number;
    total?: number;
  }>;
};

const formatAmount = (val: number | undefined | null) => {
  const num = Number(val || 0);
  return num.toLocaleString(numberLocale(), moneyDigits());
};

/**
 * Dedicated accounting voucher print layout for Journal, Receipt, Payment, and Contra vouchers.
 * Replaces invoice-centric columns (Qty, Rate, Tax, Discount) with double-entry accounting presentation:
 * Particulars | Debit | Credit
 */
export default function AccountingVoucherPrintTemplate(
  props: AccountingVoucherPrintProps,
) {
  const currency = props.currencySymbol || "";
  const vType = String(props.voucherType || "").trim().toLowerCase();
  const isJournal = vType === "journal";
  const isReceipt = vType === "receipt";
  const isPayment = vType === "payment";
  const isContra = vType === "contra";

  // Derive ledger entries from structured ledgerEntries or fallback to items
  const entries: VoucherLedgerEntry[] =
    props.ledgerEntries && props.ledgerEntries.length > 0
      ? props.ledgerEntries
      : (props.items || []).map((item, idx) => {
          const desc = item.description || "";
          const isDebit = desc.startsWith("Dr") || !desc.startsWith("Cr");
          const amount = Number(item.price ?? item.total ?? 0);
          return {
            id: idx,
            ledgerName: item.name || "-",
            entryType: isDebit ? "Debit" : "Credit",
            debitAmount: isDebit ? amount : 0,
            creditAmount: !isDebit ? amount : 0,
            narration: desc.replace(/^(Dr|Cr)\s*(-|:)?\s*/i, "") || null,
          };
        });

  const totalDebit =
    props.totalDebit ??
    entries.reduce((sum, e) => sum + (Number(e.debitAmount) || 0), 0);
  const totalCredit =
    props.totalCredit ??
    entries.reduce((sum, e) => sum + (Number(e.creditAmount) || 0), 0);

  const title = props.documentTitle || "VOUCHER";
  const numberLabel = props.numberLabel || "Voucher No";

  return (
    <div
      data-testid="accounting-voucher-layout"
      className="voucher-print-root min-h-[760px] print:min-h-0 w-full bg-white p-8 text-[12px] text-black"
    >
      {/* Header */}
      <div className="flex justify-between border-b border-gray-400 pb-4">
        <div>
          <h1 className="text-2xl font-bold">{props.companyName}</h1>
          {props.companyAddress && <p>{props.companyAddress}</p>}
          {props.companyPhone && <p>{props.companyPhone}</p>}
          {props.trn && (
            <p>
              {printTaxNumberLabel(props.country)}: {props.trn}
            </p>
          )}
        </div>

        <div className="text-right">
          <h2 className="text-2xl font-bold text-blue-700 uppercase">{title}</h2>
          <p>
            <span className="font-semibold">{numberLabel}:</span>{" "}
            {props.invoiceNo || "-"}
          </p>
          <p>
            <span className="font-semibold">Date:</span>{" "}
            {props.invoiceDate || "-"}
          </p>
          {props.referenceNo && (
            <p>
              <span className="font-semibold">
                {props.referenceLabel || "Reference"}:
              </span>{" "}
              {props.referenceNo}
            </p>
          )}
        </div>
      </div>

      {/* Voucher-Specific Context Information */}
      {isReceipt && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded border border-gray-300 p-3">
            <h3 className="text-xs font-bold uppercase text-gray-700">Receipt Details</h3>
            {props.customerName && (
              <p className="mt-1">
                <span className="font-semibold">Received From:</span> {props.customerName}
              </p>
            )}
            {props.receivingAccount && (
              <p className="mt-0.5">
                <span className="font-semibold">Receiving Account:</span> {props.receivingAccount}
              </p>
            )}
          </div>
          <div className="rounded border border-gray-300 p-3">
            <h3 className="text-xs font-bold uppercase text-gray-700">Payment Details</h3>
            {props.paymentMode && (
              <p className="mt-1">
                <span className="font-semibold">Payment Mode:</span> {props.paymentMode}
              </p>
            )}
            {props.referenceNo && (
              <p className="mt-0.5">
                <span className="font-semibold">{props.referenceLabel || "Reference"}:</span> {props.referenceNo}
              </p>
            )}
          </div>
        </div>
      )}

      {isPayment && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded border border-gray-300 p-3">
            <h3 className="text-xs font-bold uppercase text-gray-700">Payment Details</h3>
            {props.customerName && (
              <p className="mt-1">
                <span className="font-semibold">Paid To:</span> {props.customerName}
              </p>
            )}
            {props.payingAccount && (
              <p className="mt-0.5">
                <span className="font-semibold">Payment Account:</span> {props.payingAccount}
              </p>
            )}
          </div>
          <div className="rounded border border-gray-300 p-3">
            <h3 className="text-xs font-bold uppercase text-gray-700">Transaction Details</h3>
            {props.paymentMode && (
              <p className="mt-1">
                <span className="font-semibold">Payment Mode:</span> {props.paymentMode}
              </p>
            )}
            {props.referenceNo && (
              <p className="mt-0.5">
                <span className="font-semibold">{props.referenceLabel || "Reference"}:</span> {props.referenceNo}
              </p>
            )}
          </div>
        </div>
      )}

      {isContra && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded border border-gray-300 p-3">
            <h3 className="text-xs font-bold uppercase text-gray-700">Transfer Accounts</h3>
            {props.sourceAccount && (
              <p className="mt-1">
                <span className="font-semibold">Source Account (From):</span> {props.sourceAccount}
              </p>
            )}
            {props.destinationAccount && (
              <p className="mt-0.5">
                <span className="font-semibold">Destination Account (To):</span> {props.destinationAccount}
              </p>
            )}
          </div>
          <div className="rounded border border-gray-300 p-3">
            <h3 className="text-xs font-bold uppercase text-gray-700">Reference Details</h3>
            {props.referenceNo ? (
              <p className="mt-1">
                <span className="font-semibold">{props.referenceLabel || "Reference"}:</span> {props.referenceNo}
              </p>
            ) : (
              <p className="mt-1 text-gray-500">Cash / Bank Transfer</p>
            )}
          </div>
        </div>
      )}

      {isJournal && (props.customerName || props.referenceNo) && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          {props.customerName ? (
            <div className="rounded border border-gray-300 p-3">
              <h3 className="text-xs font-bold uppercase text-gray-700">Party</h3>
              <p className="mt-1">{props.customerName}</p>
            </div>
          ) : null}
          {props.referenceNo ? (
            <div className="rounded border border-gray-300 p-3">
              <h3 className="text-xs font-bold uppercase text-gray-700">Reference</h3>
              <p className="mt-1">
                <span className="font-semibold">{props.referenceLabel || "Reference"}:</span> {props.referenceNo}
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* Ledger Entries Table: Particulars | Debit | Credit */}
      <table className="mt-5 w-full border-collapse border border-gray-300">
        <thead>
          <tr className="bg-gray-100 text-gray-800">
            <th className="border border-gray-300 px-3 py-2 text-left font-semibold">
              Particulars
            </th>
            <th className="border border-gray-300 px-3 py-2 text-right font-semibold w-40">
              Debit {currency ? `(${currency})` : ""}
            </th>
            <th className="border border-gray-300 px-3 py-2 text-right font-semibold w-40">
              Credit {currency ? `(${currency})` : ""}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr>
              <td
                colSpan={3}
                className="border border-gray-300 px-3 py-4 text-center text-gray-500"
              >
                No ledger entries
              </td>
            </tr>
          ) : (
            entries.map((entry, idx) => {
              const debitText =
                entry.debitAmount > 0 ? formatAmount(entry.debitAmount) : "-";
              const creditText =
                entry.creditAmount > 0 ? formatAmount(entry.creditAmount) : "-";

              return (
                <tr key={entry.id ?? idx} className="border-b border-gray-200">
                  <td className="border border-gray-300 px-3 py-2 text-left align-top">
                    <div className="font-semibold text-gray-900">{entry.ledgerName}</div>
                    {entry.narration && (
                      <div className="text-[11px] text-gray-600 italic mt-0.5">
                        {entry.narration}
                      </div>
                    )}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-right align-top font-mono">
                    {debitText}
                  </td>
                  <td className="border border-gray-300 px-3 py-2 text-right align-top font-mono">
                    {creditText}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
        <tfoot>
          <tr className="bg-gray-100 font-bold text-gray-900">
            <td className="border border-gray-300 px-3 py-2 text-left">
              Total
            </td>
            <td className="border border-gray-300 px-3 py-2 text-right font-mono">
              {formatAmount(totalDebit)}
            </td>
            <td className="border border-gray-300 px-3 py-2 text-right font-mono">
              {formatAmount(totalCredit)}
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Narration / Remarks */}
      {props.terms && (
        <div className="mt-4 rounded border border-gray-300 p-3">
          <h4 className="text-xs font-bold uppercase text-gray-700">Narration / Remarks</h4>
          <p className="mt-1 text-gray-800 whitespace-pre-wrap">{props.terms}</p>
        </div>
      )}

      {/* Bank Details */}
      {props.bankDetails && (
        <div className="mt-4 rounded border border-gray-300 p-3">
          <h4 className="text-xs font-bold uppercase text-gray-700">Bank Details</h4>
          <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
            {props.bankDetails.bankName && (
              <p>
                <span className="font-semibold">Bank:</span> {props.bankDetails.bankName}
              </p>
            )}
            {props.bankDetails.accountName && (
              <p>
                <span className="font-semibold">Account Name:</span> {props.bankDetails.accountName}
              </p>
            )}
            {props.bankDetails.accountNumber && (
              <p>
                <span className="font-semibold">Account Number:</span> {props.bankDetails.accountNumber}
              </p>
            )}
            {props.bankDetails.branch && (
              <p>
                <span className="font-semibold">Branch:</span> {props.bankDetails.branch}
              </p>
            )}
            {props.bankDetails.iban && (
              <p>
                <span className="font-semibold">IBAN:</span> {props.bankDetails.iban}
              </p>
            )}
            {props.bankDetails.swift && (
              <p>
                <span className="font-semibold">SWIFT:</span> {props.bankDetails.swift}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Signatures */}
      <div className="mt-12 grid grid-cols-3 gap-6 pt-6 text-center text-xs">
        <div>
          <div className="mx-auto w-36 border-t border-gray-400 pt-1 font-semibold text-gray-700">
            Prepared By
          </div>
        </div>
        <div>
          <div className="mx-auto w-36 border-t border-gray-400 pt-1 font-semibold text-gray-700">
            Verified By
          </div>
        </div>
        <div>
          <div className="mx-auto w-36 border-t border-gray-400 pt-1 font-semibold text-gray-700">
            Authorized Signature
          </div>
        </div>
      </div>
    </div>
  );
}

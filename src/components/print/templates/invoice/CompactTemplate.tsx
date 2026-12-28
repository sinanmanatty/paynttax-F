import UnitLines from "../UnitLines";
import { finalTotalLabel } from "../../../../utils/printTotalLabel";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";
import { formatMoney, formatTaxCellLines } from "./invoiceTemplateTypes";
import { RestaurantOrderRows, RestaurantItemNotes } from "./restaurantBillBlocks";
import { billPaymentLabel, isRestaurantBill, showPaymentBreakdown } from "../../../../utils/restaurantBillRows";
import { printTaxNumberLabel } from "../../../../utils/taxLabels";
import { showDiscountRow, showTaxRow } from "../../../../utils/printSummaryRows";
import { dueDateRow } from "../../../../utils/printDocumentFields";
import { formatMoney as groupedAmount } from "../../../../utils/currency";

export default function CompactTemplate(props: Partial<InvoiceTemplateProps>) {
  const currency = props.currencySymbol;
  const due = props.dueDateLabel === undefined ? null : dueDateRow(props);
  return (
    <div className="invoice-print-root min-h-[760px] print:min-h-0 w-full bg-white p-6 text-[11px] text-black">
      <div className="border border-black p-4">
        <div className="text-center">
          <h1 className="text-xl font-bold">{props.companyName}</h1>
          <p>{props.companyAddress}</p>
          <p>
            {props.companyPhone} | {printTaxNumberLabel(props.country)}: {props.trn}
          </p>
          <h2 className="mt-2 border-y border-black py-1 text-lg font-bold">
            {props.documentTitle ?? "TAX INVOICE"}
          </h2>
        </div>

        <div className="mt-3 grid grid-cols-2 border border-black">
          <div className="border-r border-black p-2">
            <p>
              <b>{props.partyLabel === "Supplier" ? "Supplier:" : "Customer:"}</b> {props.customerName}
            </p>
            {props.customerAddress && <p>{props.customerAddress}</p>}
            {props.customerPhone && <p>{props.customerPhone}</p>}
            {props.customerTaxId && (
              <p>{printTaxNumberLabel(props.country)}: {props.customerTaxId}</p>
            )}
          </div>

          <div className="p-2">
            <p>
              <b>{props.numberLabel ?? "Invoice"}:</b> {props.invoiceNo}
            </p>
            <p>
              <b>Date:</b> {props.invoiceDate}
            </p>
            {props.referenceNo && (
              <p>
                <b>{props.referenceLabel ?? "Reference"}:</b> {props.referenceNo}
                {props.referenceDate ? ` (${props.referenceDate})` : ""}
              </p>
            )}
            {props.paymentMode && (
              <p>
                <b>Payment:</b> {billPaymentLabel(props.paymentMode, isRestaurantBill(props))}
              </p>
            )}
            {due && (
              <p>
                <b>{due.label}:</b> {due.value}
              </p>
            )}
            {props.payments && showPaymentBreakdown(props.payments, isRestaurantBill(props)) && (
              <div className="text-[11px] text-slate-600 pl-2">
                {props.payments.map((p, i) => (
                  <span key={i} className="mr-2">{billPaymentLabel(p.mode, isRestaurantBill(props))}: {props.currencySymbol} {groupedAmount(Number(p.amount || 0), props.currencySymbol)}</span>
                ))}
              </div>
            )}
            <RestaurantOrderRows {...props} />
          </div>
        </div>

        {props.bankDetails && (
          <BankDetailsBox bankDetails={props.bankDetails} />
        )}

        <table className="mt-3 w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-black">
              <th className="px-1 py-1 text-left">Item</th>
              <th className="px-1 py-1 text-right">Qty</th>
              <th className="px-1 py-1 text-right">Rate</th>
              <th className="px-1 py-1 text-right">Tax</th>
              <th className="px-1 py-1 text-right">
                Total
              </th>
            </tr>
          </thead>

          <tbody>
            {(props.items ?? []).map((item, index) => (
              <tr key={index} className="border-b border-black break-inside-avoid">
                <td className="break-words px-1 py-1 align-top">
                  {item.name}
                  <UnitLines item={item} className="text-[11px]" />
                  <div className="text-[11px] text-gray-700">{item.description}</div>
                  <RestaurantItemNotes item={item} currency={currency} />
                </td>
                <td className="px-1 py-1 text-right align-top whitespace-nowrap">
                  {item.qty}
                </td>
                <td className="px-1 py-1 text-right align-top whitespace-nowrap">
                  {formatMoney(item.price, currency)}
                </td>
                <td className="px-1 py-1 text-right align-top whitespace-nowrap">
                  {formatTaxCellLines(item).map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </td>
                <td className="px-1 py-1 text-right align-top whitespace-nowrap">
                  {formatMoney(item.total, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 grid grid-cols-2 gap-3 break-inside-avoid">
          {props.amountInWords && (
            <div className="border border-black p-2">
              <b>Amount In Words</b>
              <p>{props.amountInWords}</p>
            </div>
          )}

          <div className="border border-black p-2">
            <Line label="Subtotal" value={props.subtotal} currency={currency} />
            {showDiscountRow(props) && (
              <Line label="Discount" value={props.discount} currency={currency} />
            )}
            {showTaxRow(props) && (
              <Line label="Tax" value={props.taxAmount} currency={currency} />
            )}
            {Number(props.adjustment) !== 0 && props.adjustment !== undefined && (
              <Line label="Adjustment" value={props.adjustment} currency={currency} />
            )}
            <div className="mt-1 flex justify-between border-t border-black pt-1 font-bold">
              <span>{finalTotalLabel(props)}</span>
              <span>{formatMoney(props.total, currency)}</span>
            </div>
          </div>
        </div>

        {props.terms && (
          <p className="mt-3 border-b border-black pb-1 text-[11px] break-inside-avoid">{props.terms}</p>
        )}
      </div>
    </div>
  );
}

function BankDetailsBox({
  bankDetails,
}: {
  bankDetails: NonNullable<Partial<InvoiceTemplateProps>["bankDetails"]>;
}) {
  const rows = [
    ["Bank", bankDetails.bankName],
    ["Account Name", bankDetails.accountName],
    ["Account No", bankDetails.accountNumber],
    ["IBAN", bankDetails.iban],
    ["SWIFT", bankDetails.swift],
    ["Branch", bankDetails.branch],
  ].filter(([, value]) => value);

  if (!rows.length) return null;

  return (
    <div className="mt-3 border border-black p-2">
      <b>Bank Details</b>
      <div className="mt-1 grid grid-cols-2 gap-x-4">
        {rows.map(([label, value]) => (
          <p key={label}>
            <b>{label}:</b> {value}
          </p>
        ))}
      </div>
    </div>
  );
}

function Line({
  label,
  value,
  currency,
}: {
  label: string;
  value: number | undefined;
  currency?: string;
}) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span className="whitespace-nowrap">{formatMoney(value, currency)}</span>
    </div>
  );
}

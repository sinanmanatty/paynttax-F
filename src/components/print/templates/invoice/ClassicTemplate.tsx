import UnitLines from "../UnitLines";
import { finalTotalLabel } from "../../../../utils/printTotalLabel";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";
import { formatMoney, formatTaxCellLines } from "./invoiceTemplateTypes";
import { RestaurantOrderRows, RestaurantItemNotes } from "./restaurantBillBlocks";
import { billPaymentLabel, isRestaurantBill, showPaymentBreakdown } from "../../../../utils/restaurantBillRows";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";
import { showDiscountRow, showTaxRow } from "../../../../utils/printSummaryRows";
import { dueDateRow } from "../../../../utils/printDocumentFields";
import { formatMoney as groupedAmount } from "../../../../utils/currency";

export default function ClassicTemplate(props: Partial<InvoiceTemplateProps>) {
  const currency = props.currencySymbol;
  const taxProfile = getTaxProfile(props.country);
  const due = dueDateRow(props);
  return (
    <div className="invoice-print-root min-h-[760px] print:min-h-0 w-full bg-white p-8 text-[12px] text-black">
      <div className="flex justify-between border-b border-gray-400 pb-4">
        <div>
          <h1 className="text-3xl font-bold leading-tight">{props.companyName}</h1>
          <p>{props.companyAddress}</p>
          <p>{props.companyPhone}</p>
          <p>{printTaxNumberLabel(props.country)}: {props.trn}</p>
        </div>

        <div className="text-right">
          <h2 className="text-xl font-bold uppercase tracking-wide text-blue-700">{props.documentTitle ?? "TAX INVOICE"}</h2>
          <p>{props.numberLabel ?? "Invoice No"}: {props.invoiceNo}</p>
          <p>Date: {props.invoiceDate}</p>
          {props.referenceNo && (
            <p>
              {props.referenceLabel ?? "Reference"}: {props.referenceNo}
              {props.referenceDate ? ` (${props.referenceDate})` : ""}
            </p>
          )}
          {due && <p>{due.label}: {due.value}</p>}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <div className="border border-gray-300 p-3">
          <h3 className="font-bold">{props.partyLabel === "Supplier" ? "Supplier" : "Bill To"}</h3>
          <p>{props.customerName}</p>
          {props.customerAddress && <p>{props.customerAddress}</p>}
          {props.customerPhone && <p>{props.customerPhone}</p>}
          {props.customerTaxId && (
            <p>{printTaxNumberLabel(props.country)}: {props.customerTaxId}</p>
          )}
        </div>

        <div className="border border-gray-300 p-3">
          <h3 className="font-bold">{props.detailsTitle ?? "Invoice Details"}</h3>
          {props.paymentMode && <p>Payment Mode: {billPaymentLabel(props.paymentMode, isRestaurantBill(props))}</p>}
          {props.payments && showPaymentBreakdown(props.payments, isRestaurantBill(props)) && (
            <div className="text-xs text-slate-600 pl-2">
              {props.payments.map((p, i) => (
                <span key={i} className="mr-3">{billPaymentLabel(p.mode, isRestaurantBill(props))}: {props.currencySymbol} {groupedAmount(Number(p.amount || 0), props.currencySymbol)}</span>
              ))}
            </div>
          )}
          {props.salesman && <p>Salesman: {props.salesman}</p>}
          <RestaurantOrderRows {...props} />
          {taxProfile.key === "uae" && <p>Place of Supply: UAE</p>}
        </div>
      </div>

      {props.bankDetails && (
        <BankDetailsBlock bankDetails={props.bankDetails} />
      )}

      <table className="mt-5 w-full border-collapse">
        <thead>
          <tr className="bg-blue-700 text-white">
            <th className="px-2 py-2 text-left">Item</th>
            <th className="px-2 py-2 text-left">Description</th>
            <th className="px-2 py-2 text-right">Qty</th>
            <th className="px-2 py-2 text-right">Price</th>
            <th className="px-2 py-2 text-right">Tax</th>
            <th className="px-2 py-2 text-right">Total</th>
          </tr>
        </thead>

        <tbody>
          {(props.items ?? []).map((item, index) => (
            <tr key={index} className="border-b border-gray-200 break-inside-avoid">
              <td className="break-words px-2 py-2 align-top">{item.name}<UnitLines item={item} className="text-[11px]" /></td>
              <td className="break-words px-2 py-2 align-top">
                {item.description}
                <RestaurantItemNotes item={item} currency={currency} />
              </td>
              <td className="px-2 py-2 text-right align-top whitespace-nowrap">{item.qty}</td>
              <td className="px-2 py-2 text-right align-top whitespace-nowrap">
                {formatMoney(item.price, currency)}
              </td>
              <td className="px-2 py-2 text-right align-top whitespace-nowrap">
                {formatTaxCellLines(item).map((line) => (
                  <div key={line}>{line}</div>
                ))}
              </td>
              <td className="px-2 py-2 text-right align-top whitespace-nowrap">
                {formatMoney(item.total, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-between gap-6 break-inside-avoid">
        <div className="w-1/2">
          {props.amountInWords && (
            <>
              <h3 className="font-bold">Amount In Words</h3>
              <p className="mt-1 border-b border-gray-300 pb-1">
                {props.amountInWords}
              </p>
            </>
          )}

          {props.terms && (
            <>
              <h3 className="mt-4 font-bold">Terms & Conditions</h3>
              <p className="mt-1 border-b border-gray-300 pb-1">{props.terms}</p>
            </>
          )}
        </div>

        <div className="w-72 space-y-1">
          <Summary label="Subtotal" value={props.subtotal} currency={currency} />
          {showDiscountRow(props) && (
            <Summary label="Discount" value={props.discount} currency={currency} />
          )}
          {showTaxRow(props) && (
            <Summary label="Tax" value={props.taxAmount} currency={currency} />
          )}
          {Number(props.adjustment) !== 0 && props.adjustment !== undefined && (
            <Summary label="Adjustment" value={props.adjustment} currency={currency} />
          )}

          <div className="flex justify-between bg-blue-700 px-3 py-2 text-lg font-bold text-white">
            <span>{finalTotalLabel(props)}</span>
            <span>{formatMoney(props.total, currency)}</span>
          </div>
        </div>
      </div>

      <div className="mt-8 flex justify-between text-center break-inside-avoid">
        <Signature
          label={
            props.partyLabel === "Supplier"
              ? "Supplier Signature"
              : "Customer Signature"
          }
        />
        <Signature label="Authorized Signature" />
      </div>
    </div>
  );
}

function BankDetailsBlock({
  bankDetails,
}: {
  bankDetails: NonNullable<Partial<InvoiceTemplateProps>["bankDetails"]>;
}) {
  const rows = [
    ["Bank Name", bankDetails.bankName],
    ["Account Name", bankDetails.accountName],
    ["Account Number", bankDetails.accountNumber],
    ["IBAN", bankDetails.iban],
    ["SWIFT", bankDetails.swift],
    ["Branch", bankDetails.branch],
  ].filter(([, value]) => value);

  if (!rows.length) return null;

  return (
    <div className="mt-4 border border-gray-300 p-3">
      <h3 className="mb-2 font-bold">Bank Details</h3>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
        {rows.map(([label, value]) => (
          <p key={label} className="grid grid-cols-[110px_1fr] gap-2">
            <span>{label}:</span>
            <b>{value}</b>
          </p>
        ))}
      </div>
    </div>
  );
}

function Summary({
  label,
  value,
  currency,
}: {
  label: string;
  value: number | undefined;
  currency?: string;
}) {
  return (
    <div className="flex justify-between border-b py-1">
      <span>{label}</span>
      <span className="whitespace-nowrap">{formatMoney(value, currency)}</span>
    </div>
  );
}

function Signature({ label }: { label: string }) {
  return (
    <div>
      <div className="mb-2 h-10" />
      <div className="border-t border-gray-500 px-8 pt-1">{label}</div>
    </div>
  );
}

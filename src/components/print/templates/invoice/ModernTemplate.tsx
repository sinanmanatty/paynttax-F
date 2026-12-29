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

export default function ModernTemplate(props: Partial<InvoiceTemplateProps>) {
  const currency = props.currencySymbol;
  const due = dueDateRow(props);
  return (
    <div className="invoice-print-root min-h-[760px] print:min-h-0 w-full bg-white text-[12px] text-slate-900">
      <div className="bg-blue-700 p-8 text-white">
        <div className="flex justify-between">
          <div>
            <h1 className="text-3xl font-bold">{props.companyName}</h1>
            <p>{props.companyAddress}</p>
            <p>{props.companyPhone}</p>
            <p>{printTaxNumberLabel(props.country)}: {props.trn}</p>
          </div>

          <div className="text-right">
            <h2 className="text-2xl font-bold">{props.documentTitle ?? "INVOICE"}</h2>
            <p>
              {props.numberLabel ? `${props.numberLabel}: ` : ""}
              {props.invoiceNo}
            </p>
            <p>{props.invoiceDate}</p>
            {props.referenceNo && (
              <p>
                {props.referenceLabel ?? "Reference"}: {props.referenceNo}
                {props.referenceDate ? ` (${props.referenceDate})` : ""}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="p-8">
        <div className="grid grid-cols-2 gap-4">
          <InfoCard title={props.partyLabel === "Supplier" ? "Supplier" : "Bill To"}>
            <p>{props.customerName}</p>
            {props.customerAddress && <p>{props.customerAddress}</p>}
            {props.customerPhone && <p>{props.customerPhone}</p>}
            {props.customerTaxId && (
              <p>{printTaxNumberLabel(props.country)}: {props.customerTaxId}</p>
            )}
          </InfoCard>

          <InfoCard title={props.detailsTitle ?? "Payment"}>
            {props.paymentMode && <p>Mode: {billPaymentLabel(props.paymentMode, isRestaurantBill(props))}</p>}
            {props.payments && showPaymentBreakdown(props.payments, isRestaurantBill(props)) && (
              <div className="text-xs text-slate-600 pl-2">
                {props.payments.map((p, i) => (
                  <span key={i} className="mr-3">{billPaymentLabel(p.mode, isRestaurantBill(props))}: {props.currencySymbol} {groupedAmount(Number(p.amount || 0), props.currencySymbol)}</span>
                ))}
              </div>
            )}
            {props.salesman && <p>Salesman: {props.salesman}</p>}
            <RestaurantOrderRows {...props} />
            {due && <p>{due.label === "Due Date" ? "Due" : due.label}: {due.value}</p>}
          </InfoCard>
        </div>

        {props.bankDetails && (
          <InfoCard title="Bank Details">
            <BankDetailsRows bankDetails={props.bankDetails} />
          </InfoCard>
        )}

        <table className="mt-6 w-full border-collapse">
          <thead>
            <tr className="bg-slate-100">
              <th className="px-3 py-3 text-left">Product</th>
              <th className="px-3 py-3 text-right">Qty</th>
              <th className="px-3 py-3 text-right">Price</th>
              <th className="px-3 py-3 text-right">Tax</th>
              <th className="px-3 py-3 text-right">Total</th>
            </tr>
          </thead>

          <tbody>
            {(props.items ?? []).map((item, index) => (
              <tr key={index} className="border-b break-inside-avoid">
                <td className="break-words px-3 py-3 align-top">
                  <div className="font-semibold">{item.name}</div>
                  <UnitLines item={item} className="text-[11px]" />
                  <div className="text-slate-500">{item.description}</div>
                  <RestaurantItemNotes item={item} currency={currency} />
                </td>
                <td className="px-3 py-3 text-right align-top whitespace-nowrap">{item.qty}</td>
                <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                  {formatMoney(item.price, currency)}
                </td>
                <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                  {formatTaxCellLines(item).map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </td>
                <td className="px-3 py-3 text-right align-top whitespace-nowrap font-semibold">
                  {formatMoney(item.total, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end break-inside-avoid">
          <div className="w-80 rounded-xl bg-slate-50 p-5">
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
            <div className="mt-3 flex justify-between border-t pt-3 text-xl font-bold">
              <span>{finalTotalLabel(props)}</span>
              <span>{formatMoney(props.total, currency)}</span>
            </div>
          </div>
        </div>

        {props.amountInWords && (
          <div className="mt-3 text-sm break-inside-avoid">
            <b>Amount In Words: </b>
            {props.amountInWords}
          </div>
        )}

        {props.terms && (
          <div className="mt-6 rounded-xl bg-blue-50 p-4 break-inside-avoid">
            <h3 className="font-bold">Terms</h3>
            <p>{props.terms}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function BankDetailsRows({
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
    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
      {rows.map(([label, value]) => (
        <p key={label}>
          <span className="text-slate-500">{label}: </span>
          <b>{value}</b>
        </p>
      ))}
    </div>
  );
}

function InfoCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <h3 className="mb-2 font-bold">{title}</h3>
      {children}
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
    <div className="flex justify-between py-1">
      <span>{label}</span>
      <span className="whitespace-nowrap">{formatMoney(value, currency)}</span>
    </div>
  );
}

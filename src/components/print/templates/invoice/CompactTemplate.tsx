import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";
import { formatMoney, formatTaxCellLines } from "./invoiceTemplateTypes";

export default function CompactTemplate(props: Partial<InvoiceTemplateProps>) {
  return (
    <div className="min-h-[760px] w-full bg-white p-6 text-[11px] text-black">
      <div className="border border-black p-4">
        <div className="text-center">
          <h1 className="text-xl font-bold">{props.companyName}</h1>
          <p>{props.companyAddress}</p>
          <p>
            {props.companyPhone} | TRN: {props.trn}
          </p>
          <h2 className="mt-2 border-y border-black py-1 text-lg font-bold">
            {props.documentTitle ?? "TAX INVOICE"}
          </h2>
        </div>

        <div className="mt-3 grid grid-cols-2 border border-black">
          <div className="border-r border-black p-2">
            <p>
              <b>Customer:</b> {props.customerName}
            </p>
            <p>{props.customerAddress}</p>
            <p>{props.customerPhone}</p>
          </div>

          <div className="p-2">
            <p>
              <b>Invoice:</b> {props.invoiceNo}
            </p>
            <p>
              <b>Date:</b> {props.invoiceDate}
            </p>
            <p>
              <b>Payment:</b> {props.paymentMode}
            </p>
          </div>
        </div>

        {props.bankDetails && (
          <BankDetailsBox bankDetails={props.bankDetails} />
        )}

        <table className="mt-3 w-full border-collapse">
          <thead>
            <tr>
              <th className="border border-black px-1 py-1 text-left">Item</th>
              <th className="border border-black px-1 py-1 text-right">Qty</th>
              <th className="border border-black px-1 py-1 text-right">Rate</th>
              <th className="border border-black px-1 py-1 text-right">Tax</th>
              <th className="border border-black px-1 py-1 text-right">
                Total
              </th>
            </tr>
          </thead>

          <tbody>
            {(props.items ?? []).map((item) => (
              <tr key={item.name}>
                <td className="border border-black px-1 py-1">
                  {item.name}
                  <div className="text-[10px]">{item.description}</div>
                </td>
                <td className="border border-black px-1 py-1 text-right">
                  {item.qty}
                </td>
                <td className="border border-black px-1 py-1 text-right">
                  {formatMoney(item.price)}
                </td>
                <td className="border border-black px-1 py-1 text-right">
                  {formatTaxCellLines(item).map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </td>
                <td className="border border-black px-1 py-1 text-right">
                  {formatMoney(item.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="border border-black p-2">
            <b>Amount In Words</b>
            <p>{props.amountInWords}</p>
          </div>

          <div className="border border-black p-2">
            <Line label="Subtotal" value={props.subtotal} />
            <Line label="Discount" value={props.discount} />
            <Line label="Tax" value={props.taxAmount} />
            <div className="mt-1 flex justify-between border-t border-black pt-1 font-bold">
              <span>Total</span>
              <span>{formatMoney(props.total)}</span>
            </div>
          </div>
        </div>

        <p className="mt-3 border border-black p-2">{props.terms}</p>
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

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span>{formatMoney(value)}</span>
    </div>
  );
}

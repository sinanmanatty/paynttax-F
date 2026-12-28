import UnitLines from "../UnitLines";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { formatMoney } from "../invoice/invoiceTemplateTypes";
import { printTaxNumberLabel } from "../../../../utils/taxLabels";

export default function ThermalTemplate(props: InvoiceTemplateProps) {
  const currency = props.currencySymbol;
  return (
    <div className="min-h-[760px] w-[320px] bg-white p-4 text-center text-[11px] text-black">
      <h1 className="text-lg font-bold">{props.companyName}</h1>
      <p>{props.companyAddress}</p>
      <p>{props.companyPhone}</p>
      <p>{printTaxNumberLabel(props.country)}: {props.trn}</p>

      <div className="my-3 border-y border-dashed border-black py-2">
        <h2 className="font-bold">{props.documentTitle ?? "TAX INVOICE"}</h2>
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

      <div className="text-left">
        <p>
          <b>Customer:</b> {props.customerName}
        </p>
        <p>{props.customerPhone}</p>
        <p>
          <b>Payment:</b> {props.paymentMode}
        </p>
        <p>
          <b>Salesman:</b> {props.salesman}
        </p>
      </div>

      <div className="my-3 border-t border-dashed border-black" />

      <table className="w-full text-left">
        <thead>
          <tr>
            <th>Item</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Total</th>
          </tr>
        </thead>

        <tbody>
          {props.items.map((item) => (
            <tr key={item.name}>
              <td className="py-1">
                {item.name}
                <UnitLines item={item} className="text-[10px]" />
                <div className="text-[10px]">{item.description}</div>
              </td>
              <td className="py-1 text-right">{item.qty}</td>
              <td className="py-1 text-right">{formatMoney(item.total, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="my-3 border-t border-dashed border-black" />

      <div className="space-y-1 text-left">
        <Line label="Subtotal" value={props.subtotal} currency={currency} />
        <Line label="Discount" value={props.discount} currency={currency} />
        <Line label="Tax" value={props.taxAmount} currency={currency} />
        <div className="flex justify-between border-t border-dashed border-black pt-2 text-base font-bold">
          <span>Total</span>
          <span>{formatMoney(props.total, currency)}</span>
        </div>
      </div>

      <p className="mt-4 text-[10px]">{props.terms}</p>
      <p className="mt-4 font-bold">Thank You</p>
    </div>
  );
}

function Line({
  label,
  value,
  currency,
}: {
  label: string;
  value: number;
  currency?: string;
}) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span>{formatMoney(value, currency)}</span>
    </div>
  );
}

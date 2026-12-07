import type { InvoiceOut } from "../../services/billing/invoiceService";
import { historicalInvoiceRows } from "../../pages/billing/invoiceEditSafety";
import { formatMoney } from "../../utils/currency";

export default function HistoricalInvoiceRows({ invoice, columns }: {
  invoice: InvoiceOut;
  columns: { key: string; isAction?: boolean; isSelect?: boolean; inputType?: string }[];
}) {
  return <>{historicalInvoiceRows(invoice).map((row, index) => {
    const saved = invoice.items[index];
    const reward = saved.promotion_snapshot?.is_reward;
    const offers = saved.promotion_snapshot?.promotions || (saved.promotion_snapshot ? [saved.promotion_snapshot] : []);
    return <tr key={saved.id} className={reward ? "bg-green-50" : "bg-white"}>
      <td className="px-3 py-1 border-b border-r border-gray-200">{index + 1}</td>
      {columns.filter((column) => !column.isAction && !column.isSelect).map((column) => {
        const value = row[column.key as keyof typeof row];
        return <td key={column.key} className="px-2 py-1 border-b border-r border-gray-200">
          {column.inputType === "product" ? <>
            <span>{saved.product_name} {saved.product_code ? `- ${saved.product_code}` : ""}</span>
            {reward && <span className="ml-2 text-green-700 font-semibold">FREE reward</span>}
            {saved.bundle_name && <div className="text-xs">Historical Combo: {saved.bundle_name} · {saved.bundle_instance_id}</div>}
            {offers.length > 0 && <details className="text-xs">
              <summary>Historical applied offers</summary>
              {offers.map((offer, position) => <div key={position}>
                {String(offer.campaign_name || offer.promotion_type || "Saved promotion")}
              </div>)}
              <div>Saved discount: {formatMoney(saved.discount_amt)} · Tax: {formatMoney(saved.tax_amt)}</div>
            </details>}
          </> : typeof value === "number" ? <span className={reward && ["rate", "amount"].includes(column.key) ? "line-through" : ""}>
            {["qty", "tax_pct", "dis_pct"].includes(column.key) ? value : formatMoney(value)}
          </span> : String(value ?? "")}
        </td>;
      })}
      <td className="px-2 py-1 border-b border-gray-200" />
    </tr>;
  })}</>;
}

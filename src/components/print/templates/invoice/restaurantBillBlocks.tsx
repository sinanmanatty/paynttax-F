import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";
import { formatMoney } from "./invoiceTemplateTypes";
import { restaurantExtraRows } from "../../../../utils/restaurantBillRows";

/** Restaurant order rows for the A4 templates' details box. Renders nothing
 *  unless the snapshot carries restaurant fields, so retail is unchanged. */
export function RestaurantOrderRows(props: Partial<InvoiceTemplateProps>) {
  if (!props.orderTypeLabel) return null;
  return (
    <>
      <p>Order Type: {props.orderTypeLabel}</p>
      {props.tableName && <p>Table: {props.tableName}</p>}
      {props.orderTypeLabel === "Dine In" && Number(props.coverCount) > 0 && <p>Covers: {props.coverCount}</p>}
      {props.tokenNumber && <p>Token: {props.tokenNumber}</p>}
      {restaurantExtraRows(props).map((r) => (
        <p key={r.key}>{r.label}: {r.value}</p>
      ))}
    </>
  );
}

/** Combo membership + persisted line discount under an item. Null for
 *  ordinary lines. */
export function RestaurantItemNotes({
  item,
  currency,
}: {
  item: InvoiceTemplateProps["items"][number];
  currency?: string;
}) {
  const discount = Number(item.discountAmount ?? 0);
  if (!item.comboName && !(discount > 0)) return null;
  return (
    <>
      {item.comboName && <div className="text-[10px] text-slate-500">Combo: {item.comboName}</div>}
      {discount > 0 && (
        <div className="text-[10px] text-slate-500">Discount: -{formatMoney(discount, currency)}</div>
      )}
    </>
  );
}

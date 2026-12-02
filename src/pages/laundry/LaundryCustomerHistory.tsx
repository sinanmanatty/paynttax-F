// "Laundry history" section in the existing Customers page expanded row (spec v5 section 2.4).
// Rendered only for LAUNDRY companies; balances are per order, from the order invoices.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { longDate, printTokenSlip } from "../../utils/laundryPrint";
import { Empty, PaymentBadge, StatusBadge, btnSecondary, tdCls, thCls } from "./LaundryCommon";
import { money, shortDateTime } from "./laundryFormat";
import { posOrdersPath } from "./laundryOrderActions";

async function reprintToken(id: number) {
  try {
    const payload = await laundryApi.printPayload(id, "receipt");
    const ok = await printTokenSlip(payload, "browser", true);
    await laundryApi.printEvent(id, { kind: payload?.token_mode === "single" ? "tags" : "slip", result: ok ? "browser" : "failed", reprint: true });
    if (!ok) toast.error("Printing failed.");
  } catch (error) {
    toast.error(apiErrorMessage(error, "Could not load the print data."));
  }
}

function OrdersTable({ rows, onOpen }: { rows: LaundryAny[]; onOpen: (id: number) => void }) {
  if (!rows.length) return <Empty>No orders found.</Empty>;
  const showBranch = new Set(rows.map((o) => o.branch_id)).size > 1;
  const heads = ["Token", "Order no.", "Customer", "Status", "Payment", "Pieces ready", "Delivery", "Balance", ""];
  if (showBranch) heads.splice(3, 0, "Branch");
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[820px]">
        <thead>
          <tr>{heads.map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(o.id)}>
              <td className={tdCls}>
                <div className="text-base font-bold leading-tight text-[#102c57]">{o.token_display ?? "—"}</div>
                <div className="text-[11px] text-slate-500">{longDate(o.token_date)}</div>
              </td>
              <td className={`${tdCls} font-medium`}>{o.order_no}</td>
              <td className={tdCls}>
                <div className="font-medium text-slate-800">{o.customer_name}</div>
                <div className="text-[11px] text-slate-500">{o.customer_mobile}</div>
              </td>
              {showBranch ? <td className={tdCls}>{o.branch_name ?? "-"}</td> : null}
              <td className={tdCls}><StatusBadge status={o.status} /></td>
              <td className={tdCls}><PaymentBadge status={o.payment_status} /></td>
              <td className={tdCls}>{o.pieces_ready} of {o.pieces_total}</td>
              <td className={tdCls}>{shortDateTime(o.promised_at)}</td>
              <td className={`${tdCls} text-right font-semibold`}>
                {o.balance === undefined ? "-" : money(o.balance)}
                <div className="text-[11px] font-normal text-slate-400">of {money(o.grand_total)}</div>
              </td>
              <td className={`${tdCls} text-right`} onClick={(e) => e.stopPropagation()}>
                <span className="flex justify-end gap-1">
                  <button type="button" className={`${btnSecondary} h-7 px-2 text-xs`} onClick={() => onOpen(o.id)}>Open</button>
                  {!o.is_cancelled ? (
                    <button type="button" className={`${btnSecondary} h-7 px-2 text-xs`} title="Reprint customer token"
                      onClick={() => void reprintToken(o.id)}>{o.token_display ? "Token" : "Slip"}</button>
                  ) : null}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


export default function LaundryCustomerHistory({ customerId }: { customerId: number }) {
  const navigate = useNavigate();
  const [data, setData] = useState<LaundryAny>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    laundryApi.customerSummary(customerId).then(setData).catch(() => setFailed(true));
  }, [customerId]);

  if (failed) return null;
  return (
    <div className="mt-3 border-t border-slate-200 pt-3">
      <div className="mb-2 flex flex-wrap gap-4 text-sm text-[#102c57]">
        <span className="font-semibold">Laundry history</span>
        {data ? (
          <>
            <span>{data.pending_orders} pending</span>
            <span>{data.ready_orders} with ready pieces</span>
            <span>Balance {money(data.balance)}</span>
          </>
        ) : <span className="text-slate-500">Loading…</span>}
      </div>
      {data ? <OrdersTable rows={data.orders || []} onOpen={(id) => navigate(posOrdersPath({ order: id, tab: "all" }))} /> : null}
    </div>
  );
}

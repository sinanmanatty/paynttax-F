// "Laundry history" section in the existing Customers page expanded row (spec v5 section 2.4).
// Rendered only for LAUNDRY companies; balances are per order, from the order invoices.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { OrdersTable } from "./LaundryOrdersPage";
import { money } from "./laundryFormat";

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
      {data ? <OrdersTable rows={data.orders || []} onOpen={(id) => navigate(`/laundry/orders/${id}`)} /> : null}
    </div>
  );
}

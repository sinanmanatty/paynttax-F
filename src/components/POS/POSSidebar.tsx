import { ShoppingCart, X } from "lucide-react";
import CartItemCard from "./CartItemCard";

interface Props {
  cart: any[];
  total: number;
  updateQty: (lineKey: string, type: string) => void;
  onEditItem: (item: any) => void;

  selectedCustomer?: any;
  selectedEmployee?: any;
  discount?: {
    percent: number;
    amount: number;
  };

  onCustomerClick: () => void;
  onEmployeeClick: () => void;
  onMoreInfoClick?: () => void;
  onHoldClick: () => void;
  onRecallClick: () => void;
  recallCount?: number;
  onPayClick: () => void;
  // Creates a brand-new KOT (kitchen ticket) from the current cart —
  // order-taking. Billing an already-existing KOT now lives on the action
  // rail's "Create Invoice" icon (mysalebooks.com layout), not here.
  onNewKotClick?: () => void;
  kotSaving?: boolean;
}

export default function POSSidebar({
  cart,
  total,
  updateQty,
  onEditItem,
  selectedCustomer,
  selectedEmployee,
  onCustomerClick,
  onEmployeeClick,
  onMoreInfoClick,
  onHoldClick,
  onRecallClick,
  recallCount = 0,
  onPayClick,
  onNewKotClick,
  kotSaving = false,
}: Props) {
  const customerName = selectedCustomer?.name || "Cash Sale";
  const invoiceDate = new Date().toLocaleDateString("en-GB").replace(/\//g, "-");

  return (
    <aside className="h-full w-[560px] shrink-0 border-l border-slate-300 bg-white p-2">
      <div className="flex h-full flex-col rounded-md bg-white">
        <div className="px-1 pb-3 pt-1 text-base text-[#081b3f]">
          <div className="flex items-center justify-between">
            <span>
              Invoice No : <b>2</b>
            </span>
            <span>
              Date :<b>{invoiceDate}</b>
            </span>
          </div>

          <p className="mt-2">
            Customer Name :<b>{customerName}</b>
          </p>

          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={onCustomerClick}
              className="h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98]"
            >
              Customer
            </button>

            <button
              type="button"
              onClick={onEmployeeClick}
              className="h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98]"
              title={selectedEmployee?.name || "Employee"}
            >
              Employee
            </button>

            <button
              type="button"
              onClick={onMoreInfoClick}
              className="ml-auto h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98]"
            >
              More Info
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-1 py-2">
          {cart.length === 0 ? (
            <div className="flex h-full items-start justify-center pt-10 text-center">
              <div className="relative text-cyan-400">
                <ShoppingCart size={112} strokeWidth={2.8} />
                <X
                  size={22}
                  strokeWidth={3.5}
                  className="absolute left-[58px] top-[33px]"
                />
              </div>
            </div>
          ) : (
            cart.map((item, index) => (
              <CartItemCard
                key={item.line_key ?? `${item.id}::none`}
                item={item}
                index={index}
                updateQty={updateQty}
                onEdit={onEditItem}
              />
            ))
          )}
        </div>

        <div className="mx-1 mb-6 rounded-md border border-slate-300 bg-white px-3 py-3">
          <div className="flex items-center justify-between text-base">
            <span className="font-bold text-[#081b3f]">Grand Total:</span>
            <span className="font-bold text-[#081b3f]">
              INR {total.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_1fr_.85fr_1.5fr] gap-3 px-1 pb-1">
          <button
            type="button"
            onClick={onNewKotClick}
            disabled={!onNewKotClick || kotSaving}
            title="New KOT — send current cart to the kitchen"
            className="h-11 rounded-md bg-[#820911] text-sm font-bold text-white transition hover:bg-[#67080d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {kotSaving ? "Saving..." : "KOT"}
          </button>

          <button
            type="button"
            onClick={onHoldClick}
            className="h-11 rounded-md bg-[#ffa31a] text-sm font-bold text-white transition hover:bg-[#ee9410]"
          >
            Hold
          </button>

          <div className="relative">
            {recallCount > 0 && (
              <span className="absolute -right-2 -top-3 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                {recallCount}
              </span>
            )}
            <button
              type="button"
              onClick={onRecallClick}
              className="h-11 w-full rounded-md bg-[#4aa6df] text-sm font-bold text-white transition hover:bg-[#378fc5]"
            >
              Recall
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={onPayClick}
              className="h-11 w-full rounded-md bg-[#0146AD] text-sm font-bold text-white transition hover:bg-[#003f98]"
            >
              Pay
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

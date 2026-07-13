import CartItemCard from "./CartItemCard";

interface Props {
  cart: any[];
  total: number;
  updateQty: (id: number, type: string) => void;

  selectedCustomer?: any;
  selectedEmployee?: any;
  discount?: {
    percent: number;
    amount: number;
  };

  onCustomerClick: () => void;
  onEmployeeClick: () => void;
  onMoreInfoClick?: () => void;

  // HOLD
  onHoldClick: () => void;

  // RECALL
  onRecallClick: () => void;

  // PAYMENT
  onPayClick: () => void;

  // KOT
  onKotClick?: () => void;
  kotSaving?: boolean;
}

export default function POSSidebar({
  cart,
  total,
  updateQty,
  onCustomerClick,
  onEmployeeClick,
  onMoreInfoClick,
  onHoldClick,
  onRecallClick,
  onPayClick,
  onKotClick,
  kotSaving = false,
}: Props) {
  return (
    <div className="w-[400px] bg-gray-100 p-2">
      <div className="bg-white rounded-lg p-2 h-full flex flex-col">
        {/* HEADER */}
        <div className="text-xs mb-2">
          {/* TOP ROW */}
          <div className="flex justify-between items-center">
            <span>
              Invoice No : <b>2</b>
            </span>

            <span>Date : 13-05-2026</span>
          </div>

          {/* CUSTOMER */}
          <p className="mt-1">
            Customer Name : <b>Cash Sale</b>
          </p>

          {/* BUTTONS */}
          <div className="flex gap-2 mt-2">
            <button
              onClick={onCustomerClick}
              className="bg-[#0146AD] text-white px-3 py-1 rounded text-xs hover:bg-blue-700 transition"
            >
              Customer
            </button>

            <button
              onClick={onEmployeeClick}
              className="bg-[#0146AD] text-white px-3 py-1 rounded text-xs hover:bg-blue-700 transition"
            >
              Employee
            </button>

            <button
              onClick={onMoreInfoClick}
              className="ml-auto rounded border border-[#7f0d14] px-3 py-1 text-xs font-semibold text-[#7f0d14] transition hover:bg-red-50"
            >
              More Info
            </button>
          </div>

        </div>

        {/* CART ITEMS */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-300 text-sm">
              No items added
            </div>
          ) : (
            cart.map((item, i) => (
              <CartItemCard
                key={item.id}
                item={item}
                index={i}
                updateQty={updateQty}
              />
            ))
          )}
        </div>

        {/* TOTAL */}
        <div className="mt-2 border-t border-gray-200 pt-2">
          <div className="flex justify-between items-center text-sm">
            <span className="font-medium text-gray-700">Grand Total:</span>

            <span className="font-bold text-base">INR {total.toFixed(2)}</span>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {/* HOLD */}
          <button
            onClick={onHoldClick}
            className="rounded-md bg-orange-500 py-2 text-sm font-medium text-white transition hover:bg-orange-600"
          >
            Hold
          </button>

          {/* RECALL */}
          <button
            onClick={onRecallClick}
            className="rounded-md bg-blue-500 py-2 text-sm font-medium text-white transition hover:bg-blue-600"
          >
            Recall
          </button>

          {/* KOT */}
          <button
            onClick={onKotClick}
            disabled={!onKotClick || kotSaving}
            className="rounded-md bg-[#7f0d14] py-2 text-sm font-medium text-white transition hover:bg-[#67080d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {kotSaving ? "Saving..." : "KOT"}
          </button>

          {/* PAY */}
          <button
            onClick={onPayClick}
            className="rounded-md bg-green-600 py-2 text-sm font-medium text-white transition hover:bg-green-700"
          >
            Pay
          </button>
        </div>
      </div>
    </div>
  );
}

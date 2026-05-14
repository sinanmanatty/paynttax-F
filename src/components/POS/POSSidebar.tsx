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

  // HOLD
  onHoldClick: () => void;

  // RECALL
  onRecallClick: () => void;

  // PAYMENT
  onPayClick: () => void;
}

export default function POSSidebar({
  cart,
  total,
  updateQty,
  onCustomerClick,
  onEmployeeClick,
  onHoldClick,
  onRecallClick,
  onPayClick,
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

            <span>
              Date : 13-05-2026
            </span>
          </div>

          {/* CUSTOMER */}
          <p className="mt-1">
            Customer Name :{" "}
            <b>
              Cash Sale
            </b>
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
            <span className="font-medium text-gray-700">
              Grand Total:
            </span>

            <span className="font-bold text-base">
              INR {total.toFixed(2)}
            </span>
          </div>

        </div>

        {/* ACTION BUTTONS */}
        <div className="flex gap-2 mt-3">

          {/* HOLD */}
          <button
            onClick={onHoldClick}
            className="bg-orange-500 hover:bg-orange-600 transition text-white flex-1 py-2 rounded-md text-sm font-medium"
          >
            Hold
          </button>

          {/* RECALL */}
          <button
            onClick={onRecallClick}
            className="bg-blue-500 hover:bg-blue-600 transition text-white flex-1 py-2 rounded-md text-sm font-medium"
          >
            Recall
          </button>

          {/* PAY */}
          <button
            onClick={onPayClick}
            className="bg-green-600 hover:bg-green-700 transition text-white flex-1 py-2 rounded-md text-sm font-medium"
          >
            Pay
          </button>

        </div>

      </div>

    </div>
  );
}
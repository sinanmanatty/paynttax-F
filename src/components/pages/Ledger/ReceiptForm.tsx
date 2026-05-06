type Props = {
  type: "customer" | "supplier";
  data?: any;
};

export default function LedgerForm({ type, data }: Props) {
  const isCustomer = type === "customer";

  return (
    <div className="p-4 space-y-4">

      {/* TITLE */}
      <h2 className="text-center font-semibold text-lg">
        Ledger Fund | {isCustomer ? "Customer | Receipt" : "Supplier | Payment"}
      </h2>

      <div className="border-t border-gray-300 pt-4 grid grid-cols-2 gap-4">

        {/* NAME */}
        <div>
          <label className="text-xs font-medium">
            {isCustomer ? "CUSTOMER NAME" : "SUPPLIER NAME"}
          </label>
          <input
            value={data?.name || ""}
            disabled
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100"
          />
        </div>

        {/* TOTAL DUE */}
        <div>
          <label className="text-xs font-medium">TOTAL DUE</label>
          <input
            value={data?.balance || 0}
            disabled
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100"
          />
        </div>

        {/* INVOICE SELECT */}
        <div>
          <label className="text-xs font-medium">
            {isCustomer ? "SELECT INVOICE NO" : "BILL NO"}
          </label>
          <select className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            <option>
              {isCustomer ? "Select Transaction ID" : "Select Invoice No"}
            </option>
          </select>
        </div>

        {/* INVOICE DUE */}
        <div>
          <label className="text-xs font-medium">INVOICE DUE</label>
          <input
            disabled
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100"
          />
        </div>

        {/* AMOUNT */}
        <div>
          <label className="text-xs font-medium">AMOUNT</label>
          <input
            placeholder="AMOUNT"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
          />
        </div>

        {/* PAYMENT TYPE */}
        <div>
          <label className="text-xs font-medium">PAYMENT TYPE</label>
          <select className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            <option>Select Payment Option</option>
            <option>Cash</option>
            <option>Bank Transfer</option>
            <option>Cheque</option>
            <option>Online</option>
          </select>
        </div>

      </div>

      {/* REMARKS */}
      <div>
        <label className="text-xs font-medium">REMARKS</label>
        <textarea
          placeholder="Enter Remarks"
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
        />
      </div>

      {/* SUBMIT */}
      <div className="flex justify-center">
        <button className="bg-[#0146AD] text-white px-6 py-2 rounded text-sm">
          SUBMIT
        </button>
      </div>

    </div>
  );
}
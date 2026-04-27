export default function CustomerForm() {
  return (
    <div className="space-y-4 text-xs">

      {/* 🔹 BASIC INFO */}
      <div className="space-y-3">

        <div>
          <p className="text-gray-600 mb-1">Ledger Name</p>
          <input className="input" placeholder="Ledger Name" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Ledger Code</p>
          <input className="input" placeholder="Ledger Code" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Ledger Local Name</p>
          <input className="input" placeholder="Ledger Local Name" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Account Group</p>
          <select className="input">
            <option>SUNDRY DEBTORS</option>
          </select>
        </div>

      </div>

      {/* 🔹 CHECKBOX */}
      <div className="space-y-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" />
          Maintain BillWise Details
        </label>

        <label className="flex items-center gap-2">
          <input type="checkbox" />
          This customer is also a vendor
        </label>
      </div>

      {/* 🔹 OPENING BALANCE */}
      <div className="space-y-2">
        <p className="text-gray-600">Opening Balance</p>

        <div className="flex gap-2">
          <select className="input flex-1 w-[120px]">
            <option>Credit</option>
            <option>Debit</option>
          </select>

          <input className="input flex-1" placeholder="Opening Balance" />
        </div>
      </div>

      {/* 🔹 CONTACT */}
      <div className="space-y-3">

        <div>
          <p className="text-gray-600 mb-1">Phone Number</p>
          <input className="input" placeholder="Phone Number" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Pricelist</p>
          <select className="input">
            <option>Select Pricelist</option>
          </select>
        </div>

        <label className="flex items-center gap-2">
          <input type="checkbox" />
          Sub Ledger
        </label>

      </div>

      {/* 🔹 TABS */}
      <div className="flex gap-2 pt-2">
        <button className="bg-[#0146AD] text-white px-3 py-1 rounded text-xs">
          ADD/VIEW ADDRESS
        </button>
        <button className="border px-3 py-1 rounded text-xs">
          ADDITIONAL INFO
        </button>
      </div>

      {/* 🔹 ADDRESS */}
      <div className="space-y-3  ">

        <div>
          <p className="text-gray-600 mb-1">Address</p>
          <textarea className="input" placeholder="Address" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Local Address</p>
          <textarea className="input" placeholder="Local Address" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">TRN / VAT No</p>
          <input className="input" placeholder="TRN / VAT No" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">ZipCode</p>
          <input className="input" placeholder="ZipCode" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Phone</p>
          <input className="input" placeholder="Phone" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Mobile</p>
          <input className="input" placeholder="Mobile" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Email</p>
          <input className="input" placeholder="Email" />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Country</p>
          <select className="input">
            <option>Select Country</option>
          </select>
        </div>

        <div>
          <p className="text-gray-600 mb-1">State</p>
          <select className="input">
            <option>Select State</option>
          </select>
        </div>

      </div>

      {/* 🔹 FOOTER */}
      <div className="flex gap-2 pt-3">

        <button className="btn-blue w-full h-10">
          CREATE
        </button>

        <button className="bg-gray-300 text-gray-700 w-full rounded-md h-10 text-xs">
          CANCEL
        </button>

      </div>

    </div>
  );
}
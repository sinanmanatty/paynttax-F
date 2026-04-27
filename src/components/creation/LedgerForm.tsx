import { useState } from "react";

export default function LedgerForm() {
  const [form, setForm] = useState({
    name: "",
    code: "",
    localName: "",
    group: "",
    taxable: false,
    openingType: "Debit",
    openingAmount: "",
    subLedger: false,
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const target = e.target;

    setForm({
      ...form,
      [target.name]:
        target instanceof HTMLInputElement && target.type === "checkbox"
          ? target.checked
          : target.value,
    });
  };

  return (
    <div className="flex flex-col h-full">

      {/* FORM */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">

        <div>
          <label>Ledger Name</label>
          <input name="name" className="input" placeholder="Enter ledger name" onChange={handleChange} />
        </div>

        <div>
          <label>Ledger Code</label>
          <input name="code" className="input" placeholder="e.g LG-001" onChange={handleChange} />
        </div>

        <div>
          <label>Ledger Local Name</label>
          <input name="localName" className="input" placeholder="Optional local identifier" onChange={handleChange} />
        </div>

        <div>
          <label>Account Group</label>
          <select name="group" className="input" onChange={handleChange}>
            <option value="">Select account group</option>
            <option>Current Liabilities</option>
            <option>Direct Income</option>
            <option>Expenses</option>
          </select>
        </div>

        {/* Checkbox */}
        <div className="flex items-center gap-2 text-xs">
          <input type="checkbox" name="taxable" onChange={handleChange} />
          Taxable
        </div>

        {/* Opening Balance */}
        <div>
          <label>Opening Balance</label>

          <div className="flex gap-2">
            <select
              name="openingType"
              className="input w-28"
              onChange={handleChange}
            >
              <option>Debit</option>
              <option>Credit</option>
            </select>

            <input
              name="openingAmount"
              className="input"
              placeholder="$ 0"
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Checkbox */}
        <div className="flex items-center gap-2 text-xs">
          <input type="checkbox" name="subLedger" onChange={handleChange} />
          Sub Ledger
        </div>

      </div>

      {/* BUTTONS */}
      <div className="p-4 border-t bg-white flex gap-3">
        <button className="flex-1 bg-blue-700 text-white py-2 rounded-md">
          CREATE
        </button>
        <button className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md">
          CANCEL
        </button>
      </div>

    </div>
  );
}
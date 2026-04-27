import { useState } from "react";

export default function WarehouseForm() {
  const [form, setForm] = useState({
    name: "",
    code: "",
    localName: "",
    location: "",
    category: "",
    additionalInfo: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="flex flex-col h-full">

      {/* FORM */}
      <div className="flex-1 overflow-y-auto space-y-4 text-sm">

        <div>
          <label className="label">Warehouse Name</label>
          <input name="name" className="input" placeholder="Enter Warehouse name" onChange={handleChange} />
        </div>

        <div>
          <label className="label">Warehouse Code</label>
          <input name="code" className="input" placeholder="e.g. WH-001" onChange={handleChange} />
        </div>

        <div>
          <label className="label">Warehouse Local Name</label>
          <input name="localName" className="input" placeholder="Enter Warehouse Local name" onChange={handleChange} />
        </div>

        <div>
          <label className="label">Location</label>
          <input name="location" className="input" placeholder="Enter Location" onChange={handleChange} />
        </div>

        <div>
          <label className="label">Category</label>
          <select name="category" className="input" onChange={handleChange}>
            <option>Select Category</option>
            <option>Storage</option>
            <option>Distribution</option>
          </select>
        </div>

        <div>
          <label className="label">Additional Info</label>
          <textarea name="additionalInfo" className="input h-20" placeholder="Enter any additional details" onChange={handleChange} />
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
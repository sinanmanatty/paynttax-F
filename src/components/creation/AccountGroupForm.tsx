import { useState } from "react";

export default function AccountGroupForm() {
  const [form, setForm] = useState({
    name: "",
    localName: "",
    parent: "",
    isDefault: false,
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

        {/* Name */}
        <div>
          <label className="block mb-1">
            ACCOUNT GROUP NAME <span className="text-red-500">*</span>
          </label>
          <input
            name="name"
            className="input"
            placeholder="Enter group name"
            onChange={handleChange}
          />
        </div>

        {/* Local Name */}
        <div>
          <label className="block mb-1">
            LOCAL ACCOUNT GROUP NAME <span className="text-red-500">*</span>
          </label>
          <input
            name="localName"
            className="input"
            placeholder="Enter local group name"
            onChange={handleChange}
          />
        </div>

        {/* Checkbox */}
        <div className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            name="isDefault"
            onChange={handleChange}
          />
          Default
        </div>

        {/* Parent */}
        <div>
          <label className="block mb-1">
            PARENT GROUP <span className="text-red-500">*</span>
          </label>
          <select
            name="parent"
            className="input"
            onChange={handleChange}
          >
            <option value="">Select Parent Group</option>
            <option value="Assets">Assets</option>
            <option value="Liabilities">Liabilities</option>
            <option value="Revenue">Revenue</option>
          </select>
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
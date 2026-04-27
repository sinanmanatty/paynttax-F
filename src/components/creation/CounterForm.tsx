import { useState } from "react";

export default function CounterForm() {
  const [form, setForm] = useState({
    name: "",
    localName: "",
    displayOrder: "1",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="flex flex-col h-full">

      {/* FORM */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">

        <div>
          <label className="label">Counter Name</label>
          <input
            name="name"
            className="input"
            placeholder="e.g. Main Registry Alpha"
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Counter Local Name</label>
          <input
            name="localName"
            className="input"
            placeholder="e.g. Counter-01"
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Display Order</label>
          <input
            name="displayOrder"
            className="input"
            value={form.displayOrder}
            onChange={handleChange}
          />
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
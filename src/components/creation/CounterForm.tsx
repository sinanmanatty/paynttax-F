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

    

    </div>
  );
}
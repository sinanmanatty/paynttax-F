import { useState } from "react";

export default function UnitForm() {
  const [form, setForm] = useState({
    name: "",
    short: "",
    altName: "",
    parent: "",
    conversion: "",
  });

  const [error, setError] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    // remove error when typing
    if (e.target.name === "conversion") {
      setError(false);
    }
  };

  const handleSubmit = () => {
    if (!form.conversion) {
      setError(true);
      return;
    }

    console.log("Form Data:", form);
  };

  return (
    <div className="flex flex-col h-full">

      {/* 🔥 FORM */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">

        {/* Unit Name */}
        <div>
          <label className="block mb-1">Unit Name</label>
          <input
            name="name"
            className="input"
            placeholder="Unit Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        {/* Short Name */}
        <div>
          <label className="block mb-1">Unit Short Name</label>
          <input
            name="short"
            className="input"
            placeholder="Unit Short Name"
            value={form.short}
            onChange={handleChange}
          />
        </div>

        {/* Alternate Name */}
        <div>
          <label className="block mb-1">Alternate Unit Name</label>
          <input
            name="altName"
            className="input"
            placeholder="Alternate Unit Name"
            value={form.altName}
            onChange={handleChange}
          />
        </div>

        {/* Parent Unit */}
        <div>
          <label className="block mb-1">Parent Unit</label>
          <select
            name="parent"
            className="input"
            value={form.parent}
            onChange={handleChange}
          >
            <option value="">Select Parent</option>
            <option value="Number">Number</option>
            <option value="Sq.Centimetre">Sq.Centimetre</option>
          </select>
        </div>

        {/* 🔥 Conversion Factor (MATCH IMAGE) */}
        <div>
          <label className="block mb-2">Conversion Factor</label>

          <div className="flex items-center gap-2">
            <span className="text-sm ">1=</span>

            <input
              name="conversion"
              value={form.conversion}
              onChange={handleChange}
              placeholder="Conversion Factor"
              className={`input w-48 ${
                error ? "border-red-500 focus:ring-red-500" : ""
              }`}
            />
          </div>

          {/* ERROR */}
          {error && (
            <p className="text-red-500 text-xs mt-1">
              Required
            </p>
          )}
        </div>

      </div>

      {/* 🔥 BUTTONS (FIXED BOTTOM) */}
      <div className="p-4 border-t bg-white flex gap-3">
        <button
          onClick={handleSubmit}
          className="flex-1 bg-blue-700 text-white py-2 rounded-md"
        >
          CREATE
        </button>

        <button className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md">
          CANCEL
        </button>
      </div>

    </div>
  );
}       
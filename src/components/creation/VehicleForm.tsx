import { useState } from "react";

export default function VehicleForm() {
  const [form, setForm] = useState({
    name: "",
    number: "",
    driver: "",
    employee: "",
    series: "",
    rto: "",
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
      <div className="flex-1 overflow-y-auto  space-y-4 text-sm">

        <div>
          <label className="label">Vehicle Name</label>
          <input name="name" className="input" placeholder="Enter vehicle name" onChange={handleChange} />
        </div>

        <div>
          <label className="label">Vehicle No</label>
          <input name="number" className="input" placeholder="e.g. MH 12 AB 1234" onChange={handleChange} />
        </div>

        <div>
          <label className="label">Driver</label>
          <select name="driver" className="input" onChange={handleChange}>
            <option>Select Driver</option>
          </select>
        </div>

        <div>
          <label className="label">Employee</label>
          <select name="employee" className="input" onChange={handleChange}>
            <option>Select Employee</option>
          </select>
        </div>

        <div>
          <label className="label">Series</label>
          <select name="series" className="input" onChange={handleChange}>
            <option>Select Series</option>
          </select>
        </div>

        <div>
          <label className="label">RTO</label>
          <input name="rto" className="input" placeholder="Enter RTO code" onChange={handleChange} />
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
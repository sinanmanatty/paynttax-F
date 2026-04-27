import { useState } from "react";

export default function DepartmentForm() {
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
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
          <label className="label">Department Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter department name"
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Department Code</label>
          <input
            name="code"
            className="input"
            placeholder="e.g. HR-001"
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Description</label>
          <textarea
            name="description"
            className="input h-24"
            placeholder="Enter department description"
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
import { useState } from "react";

export default function EmployeeForm() {
  const [form, setForm] = useState({
    code: "",
    name: "",
    localName: "",
    mobile: "",
    email: "",
    address: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="flex flex-col h-full">

      {/* 🔥 FORM CONTENT (SCROLLABLE) */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4 text-sm">

        <div>
          <label>Employee Code</label>
          <input name="code" className="input" placeholder="Enter employee code" onChange={handleChange} />
        </div>

        <div>
          <label>Employee Name</label>
          <input name="name" className="input" placeholder="Employee name" onChange={handleChange} />
        </div>

        <div>
          <label>Employee Local Name</label>
          <input name="localName" className="input" placeholder="Employee local name" onChange={handleChange} />
        </div>

        <div>
          <label>Mobile</label>
          <input name="mobile" className="input" placeholder="Enter mobile number" onChange={handleChange} />
        </div>

        <div>
          <label>Email</label>
          <input name="email" className="input" placeholder="Enter email" onChange={handleChange} />
        </div>

        <div>
          <label>Address</label>
          <input name="address" className="input" placeholder="Enter address" onChange={handleChange} />
        </div>

      </div>

      {/* 🔥 FIXED BUTTON FOOTER */}
      <div className="p-4 border-t border-gray-300 bg-white flex gap-3">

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
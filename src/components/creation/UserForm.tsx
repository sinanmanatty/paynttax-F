// components/creation/UserForm.tsx

import { useState } from "react";
import { X } from "lucide-react";

const roleOptions = [
  "PO-Series",
  "PAYMENT",
  "JOURNAL",
  "QT-Series",
  "BL-PURCHASE RETURN",
  "SERVICE QUOTATION",
  "CONTRA",
  "DEBIT NOTE",
  "STOCK_TRANSFER_EXTERNAL",
  "SERVICE",
];

export default function UserForm() {
  const [form, setForm] = useState({
    username: "",
    fullName: "",
    password: "",
    joiningDate: "",
    email: "",
    branch: "",
  });

  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [openRoles, setOpenRoles] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  // ✅ SELECT ROLE
  const handleRoleSelect = (role: string) => {
    if (role === "ALL ROLES") {
      setSelectedRoles(roleOptions);
      return;
    }

    if (!selectedRoles.includes(role)) {
      setSelectedRoles([...selectedRoles, role]);
    }
  };

  // ✅ REMOVE ROLE
  const removeRole = (role: string) => {
    setSelectedRoles(selectedRoles.filter((r) => r !== role));
  };

  return (
    <div className="flex flex-col h-full">

      {/* SCROLL AREA */}
      <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4 text-sm">

        {/* USERNAME */}
        <div>
          <label>Username</label>
          <input
            type="text"
            name="username"
            placeholder="Username"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* FULL NAME */}
        <div>
          <label>Employee Name</label>
          <input
            type="text"
            name="fullName"
            placeholder="Employee Name"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* PASSWORD */}
        <div>
          <label>Password</label>
          <input
            type="password"
            name="password"
            placeholder="Password"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* JOIN DATE */}
        <div>
          <label>Joining Date</label>
          <input
            type="date"
            name="joiningDate"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* EMAIL */}
        <div>
          <label>Email</label>
          <input
            type="email"
            name="email"
            placeholder="Email"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* BRANCH */}
        <div>
          <label>Branch</label>

          <select
            name="branch"
            className="input"
            onChange={handleChange}
          >
            <option value="">Select Branch</option>
            <option value="Ernakulam">Ernakulam</option>
            <option value="Kochi">Kochi</option>
            <option value="Calicut">Calicut</option>
          </select>
        </div>

        {/* USER ROLES */}
        <div className="relative">
          <label>User Roles</label>

          {/* SELECTED TAGS */}
          <div className="border border-gray-300 rounded-lg min-h-[30px] p-2 flex flex-wrap gap-2 bg-white">

            {selectedRoles.map((role) => (
              <div
                key={role}
                className="flex items-center gap-2 bg-gray-100 px-3 py-1 rounded-full text-xs"
              >
                <span>{role}</span>

                <button
                  type="button"
                  onClick={() => removeRole(role)}
                  className="bg-pink-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]"
                >
                  <X size={10} />
                </button>
              </div>
            ))}

            <button
              type="button"
              className="ml-auto text-xs text-gray-500"
              onClick={() => setOpenRoles(!openRoles)}
            >
              ▼
            </button>
          </div>

          {/* DROPDOWN */}
          {openRoles && (
            <div className="absolute z-50 mt-2 w-full bg-white border border-gray-300 rounded-xl shadow-lg max-h-64 overflow-y-auto">

              {/* ALL ROLES */}
              <div
                className="px-4 py-3 hover:bg-gray-100 cursor-pointer font-medium"
                onClick={() => handleRoleSelect("ALL ROLES")}
              >
                ALL ROLES
              </div>

              {roleOptions.map((role) => (
                <div
                  key={role}
                  className="px-4 py-3 hover:bg-blue-100 cursor-pointer"
                  onClick={() => handleRoleSelect(role)}
                >
                  {role}
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
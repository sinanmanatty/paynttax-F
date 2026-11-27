import { useEffect, useState } from "react";

interface EmployeeFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function EmployeeForm({
  mode = "create",
  initialData,
  setFormData,
}: EmployeeFormProps) {
  const [form, setForm] = useState({
    code: "",
    name: "",
    local_name: "",
    mobile: "",
    email: "",
    address: "",
    status: "Active",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        code: initialData.code ?? "",
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        mobile: initialData.mobile ?? "",
        email: initialData.email ?? "",
        address: initialData.address ?? "",
        status: initialData.status || "Active",
      });
    } else if (mode === "create") {
      setForm({
        code: "",
        name: "",
        local_name: "",
        mobile: "",
        email: "",
        address: "",
        status: "Active",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="label">Employee Code</label>
          <input
            name="code"
            className="input"
            placeholder="Enter employee code"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">
            Employee Name <span className="text-red-500">*</span>
          </label>
          <input
            name="name"
            className="input"
            placeholder="Employee name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Employee Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Employee local name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Mobile</label>
          <input
            name="mobile"
            type="tel"
            className="input"
            placeholder="Enter mobile number"
            value={form.mobile}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Email</label>
          <input
            name="email"
            type="email"
            className="input"
            placeholder="Enter email"
            value={form.email}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Address</label>
          <input
            name="address"
            className="input"
            placeholder="Enter address"
            value={form.address}
            onChange={handleChange}
          />
        </div>

        {mode === "edit" && (
          <div>
            <label className="label" htmlFor="employee-status">Status</label>
            <select
              id="employee-status"
              name="status"
              className="input"
              value={form.status}
              onChange={handleChange}
              disabled={Boolean(initialData?.is_admin_default)}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">
              {initialData?.is_admin_default
                ? "The default admin employee is always active."
                : "Inactive employees cannot be selected on new transactions."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

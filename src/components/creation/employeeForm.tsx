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
      });
    } else if (mode === "create") {
      setForm({
        code: "",
        name: "",
        local_name: "",
        mobile: "",
        email: "",
        address: "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="block mb-1">Employee Code</label>
          <input
            name="code"
            className="input"
            placeholder="Enter employee code"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Employee Name</label>
          <input
            name="name"
            className="input"
            placeholder="Employee name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Employee Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Employee local name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Mobile</label>
          <input
            name="mobile"
            className="input"
            placeholder="Enter mobile number"
            value={form.mobile}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Email</label>
          <input
            name="email"
            className="input"
            placeholder="Enter email"
            value={form.email}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Address</label>
          <input
            name="address"
            className="input"
            placeholder="Enter address"
            value={form.address}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

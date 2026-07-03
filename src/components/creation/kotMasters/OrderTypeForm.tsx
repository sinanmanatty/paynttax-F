import { useEffect, useState } from "react";

interface OrderTypeFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function OrderTypeForm({
  mode = "create",
  initialData,
  setFormData,
}: OrderTypeFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    order_mode: "",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        order_mode: initialData.order_mode ?? "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 px-5 overflow-y-auto pb-4 space-y-4 text-sm">
        <div>
          <label className="block mb-1">Order Type Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter order type name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Order Type Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Order Mode</label>
          <select name="order_mode" className="input" value={form.order_mode} onChange={handleChange}>
            <option value="">Select order mode</option>
            <option value="Dine In">Dine In</option>
            <option value="Takeaway">Takeaway</option>
            <option value="Online">Online</option>
          </select>
        </div>
      </div>
    </div>
  );
}

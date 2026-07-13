import { useEffect, useState } from "react";

interface OrderTypeFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

const orderModes = ["Dine In", "Takeaway", "Online"];

export default function OrderTypeForm({
  mode = "create",
  initialData,
  setFormData,
}: OrderTypeFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    order_mode: "",
    is_active: true,
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        order_mode: initialData.order_mode ?? "",
        is_active: initialData.is_active ?? true,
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
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto pb-4 text-sm text-[#23395f]">
        <div>
          <label className="mb-1 block">Order type name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter order type name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="mb-1 block">Order type local name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="mb-1 block">Order mode</label>
          <select
            name="order_mode"
            className="input bg-white"
            value={form.order_mode}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, order_mode: event.target.value }))
            }
          >
            <option value="">Select order mode</option>
            {orderModes.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 pt-1 text-xs text-[#23395f]">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, is_active: event.target.checked }))
            }
            className="h-4 w-4 rounded accent-[#087bc1]"
          />
          Is active
        </label>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import Select from "../../common/Select";

interface OrderTypeFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

// "Delivery" added 2026-09-02 for the RestaurantCafePOS 4-mode order
// switcher (DINE_IN/TAKEAWAY/DELIVERY/ONLINE) -- see CartPanel.tsx's
// ORDER_TYPE_SLOTS, which was already rendering a Delivery tab that
// could never actually be enabled without an Order Type row set to this
// exact order_mode value existing.
const orderModes = ["Dine In", "Takeaway", "Delivery", "Online"];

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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto pb-4 text-sm text-[#23395f]">
        <div>
          <label className="label">Order type name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter order type name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Order type local name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Order mode</label>
          <Select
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
          </Select>
        </div>

      </div>
    </div>
  );
}

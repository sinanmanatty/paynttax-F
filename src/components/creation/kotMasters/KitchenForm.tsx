import { useEffect, useState } from "react";
import { getOrderTypes } from "../../../services/creations/kotMasterService";

interface KitchenFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function KitchenForm({
  mode = "create",
  initialData,
  setFormData,
}: KitchenFormProps) {
  const [orderTypes, setOrderTypes] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    category: "",
    printer_name: "",
    printer_address: "",
    order_type_id: "",
  });

  useEffect(() => {
    getOrderTypes()
      .then((res) => setOrderTypes(res.data.data))
      .catch(() => setOrderTypes([]));
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        category: initialData.category ?? "",
        printer_name: initialData.printer_name ?? "",
        printer_address: initialData.printer_address ?? "",
        order_type_id: initialData.order_type_id ? String(initialData.order_type_id) : "",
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
          <label className="block mb-1">Kitchen Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter kitchen name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Kitchen Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Kitchen Category</label>
          <input
            name="category"
            className="input"
            placeholder="Optional"
            value={form.category}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Kitchen Printer Name</label>
          <input
            name="printer_name"
            className="input"
            placeholder="Optional"
            value={form.printer_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Kitchen Printer Address</label>
          <input
            name="printer_address"
            className="input"
            placeholder="Optional"
            value={form.printer_address}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Order Type</label>
          <select
            name="order_type_id"
            className="input"
            value={form.order_type_id}
            onChange={handleChange}
          >
            <option value="">Select order type</option>
            {orderTypes.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";

interface CounterFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function CounterForm({
  mode = "create",
  initialData,
  setFormData,
}: CounterFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    display_order: 1,
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        display_order: initialData.display_order ?? 1,
      });
    } else if (mode === "create") {
      setForm({ name: "", local_name: "", display_order: 1 });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "display_order" ? parseInt(value) || 1 : value,
    }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="block mb-1">Counter Name</label>
          <input
            name="name"
            className="input"
            placeholder="e.g. Main Registry Alpha"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Counter Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="e.g. Counter-01"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Display Order</label>
          <input
            name="display_order"
            type="number"
            className="input"
            value={form.display_order}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

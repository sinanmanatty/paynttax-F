import { useEffect, useState } from "react";

interface WarehouseFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function WarehouseForm({
  mode = "create",
  initialData,
  setFormData,
}: WarehouseFormProps) {
  const [form, setForm] = useState({
    name: "",
    code: "",
    local_name: "",
    location: "",
    category: "",
    additional_info: "",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        code: initialData.code ?? "",
        local_name: initialData.local_name ?? "",
        location: initialData.location ?? "",
        category: initialData.category ?? "",
        additional_info: initialData.additional_info ?? "",
      });
    } else if (mode === "create") {
      setForm({
        name: "",
        code: "",
        local_name: "",
        location: "",
        category: "",
        additional_info: "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="block mb-1">Warehouse Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter Warehouse name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Warehouse Code</label>
          <input
            name="code"
            className="input"
            placeholder="e.g. WH-001"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Warehouse Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Enter Warehouse Local name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Location</label>
          <input
            name="location"
            className="input"
            placeholder="Enter Location"
            value={form.location}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Category</label>
          <select
            name="category"
            className="input"
            value={form.category}
            onChange={handleChange}
          >
            <option value="">Select Category</option>
            <option value="Storage">Storage</option>
            <option value="Distribution">Distribution</option>
          </select>
        </div>

        <div>
          <label className="block mb-1">Additional Info</label>
          <textarea
            name="additional_info"
            className="input h-20 resize-none"
            placeholder="Enter any additional details"
            value={form.additional_info}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

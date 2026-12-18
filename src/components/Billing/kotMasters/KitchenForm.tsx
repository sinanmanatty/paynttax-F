import { useEffect, useState } from "react";
import BranchSelect from "./BranchSelect";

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
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    category: "",
    branch_id: "",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        category: initialData.category ?? "",
        branch_id: initialData.branch_id ? String(initialData.branch_id) : "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  return (
    <div className="h-full text-sm text-[#23395f]">
      <div className="space-y-4">
        <div>
          <label className="label">Kitchen name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter kitchen name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Kitchen local name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Kitchen category</label>
          <input
            name="category"
            className="input"
            placeholder="Optional"
            value={form.category}
            onChange={handleChange}
          />
        </div>

        <BranchSelect
          value={form.branch_id}
          onChange={handleChange}
          emptyLabel="Shared by all branches"
          hint="Pick a branch to show this kitchen only there."
        />
      </div>
    </div>
  );
}

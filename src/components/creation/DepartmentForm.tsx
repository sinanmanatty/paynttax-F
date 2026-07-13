import { useEffect, useState } from "react";

interface DepartmentFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function DepartmentForm({
  mode = "create",
  initialData,
  setFormData,
}: DepartmentFormProps) {
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        code: initialData.code ?? "",
        description: initialData.description ?? "",
      });
    } else if (mode === "create") {
      setForm({ name: "", code: "", description: "" });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="block mb-1">Department Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter department name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Department Code</label>
          <input
            name="code"
            className="input"
            placeholder="e.g. HR-001"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Description</label>
          <textarea
            name="description"
            className="input h-24 resize-none"
            placeholder="Enter department description"
            value={form.description}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

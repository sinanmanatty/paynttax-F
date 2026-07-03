import { useEffect, useState } from "react";

interface FloorFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function FloorForm({
  mode = "create",
  initialData,
  setFormData,
}: FloorFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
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
      <div className="flex-1 px-5 overflow-y-auto pb-4 space-y-4 text-sm">
        <div>
          <label className="block mb-1">Floor Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter Floor Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Floor Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Enter floor local name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

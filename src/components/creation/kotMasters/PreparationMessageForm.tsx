import { useEffect, useState } from "react";

interface PreparationMessageFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function PreparationMessageForm({
  mode = "create",
  initialData,
  setFormData,
}: PreparationMessageFormProps) {
  const [form, setForm] = useState({
    message: "",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        message: initialData.message ?? "",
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
          <label className="block mb-1">Message</label>
          <input
            name="message"
            className="input"
            placeholder="Enter message"
            value={form.message}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

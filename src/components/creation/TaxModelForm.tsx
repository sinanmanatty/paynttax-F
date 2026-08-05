import { useEffect, useState } from "react";

interface TaxModelFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

const emptyTaxModelForm = {
  name: "",
  code: "",
  description: "",
  status: "Active",
};

export default function TaxModelForm({
  mode,
  initialData,
  setFormData,
  onStatusChange,
}: TaxModelFormProps) {
  const [formData, setForm] = useState(emptyTaxModelForm);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    setFormData?.(formData);
  }, [formData, setFormData]);

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyTaxModelForm);
      return;
    }
    if (mode === "edit" && initialData) {
      setForm({
        ...emptyTaxModelForm,
        ...initialData,
      });
    }
  }, [mode, initialData]);

  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="label">Name</label>
        <input
          className="input"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="e.g. VAT, GST, Sales Tax, Custom Tax"
        />
      </div>

      <div>
        <label className="label">Code</label>
        <input
          className="input"
          name="code"
          value={formData.code}
          onChange={handleChange}
          placeholder="e.g. VAT, GST"
        />
      </div>

      <div>
        <label className="label">Description</label>
        <textarea
          className="input min-h-[100px] resize-y py-3"
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="Optional description"
        />
      </div>

      {mode === "edit" && (
        <div className="border-t pt-4">
          {formData.status === "Active" ? (
            <button
              type="button"
              className="w-full rounded-lg bg-red-600 py-2 text-white"
              onClick={() => onStatusChange?.("Inactive")}
            >
              Deactivate Tax Model
            </button>
          ) : (
            <button
              type="button"
              className="w-full rounded-lg bg-green-600 py-2 text-white"
              onClick={() => onStatusChange?.("Active")}
            >
              Activate Tax Model
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";

interface StockAdjustmentTypeFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function StockAdjustmentTypeForm({
  mode = "create",
  initialData,
  setFormData,
}: StockAdjustmentTypeFormProps) {
  const [form, setForm] = useState({
    name: "",
    effect: "out" as "in" | "out",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        effect: initialData.effect === "in" ? "in" : "out",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="label">Stock Adjustment Type Name</label>
          <input
            name="name"
            className="input"
            placeholder="e.g. Damaged, Lost, Recount, Found Extra"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          />
        </div>
      </div>
    </div>
  );
}

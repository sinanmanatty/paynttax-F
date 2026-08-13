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

        <div>
          <label className="label">Stock Effect</label>
          <p className="mb-1 text-xs text-slate-500">
            Fixed direction this type applies whenever it's picked on a Stock Adjustment
            (e.g. "Damaged" should always be Stock Out, "Found Extra" always Stock In).
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {(
              [
                ["in", "Stock In (increases stock)"],
                ["out", "Stock Out (decreases stock)"],
              ] as [ "in" | "out", string][]
            ).map(([value, label]) => (
              <label
                key={value}
                className={`flex items-center gap-1.5 rounded border px-2 py-1.5 cursor-pointer ${
                  form.effect === value
                    ? value === "in"
                      ? "border-green-500 bg-green-50 text-green-700"
                      : "border-red-500 bg-red-50 text-red-700"
                    : "border-slate-300 text-slate-600"
                }`}
              >
                <input
                  type="radio"
                  name="effect"
                  value={value}
                  checked={form.effect === value}
                  onChange={() => setForm((prev) => ({ ...prev, effect: value }))}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";

interface BarcodeSeriesFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function BarcodeSeriesForm({
  mode = "create",
  initialData,
  setFormData,
}: BarcodeSeriesFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    number_of_digits: "1",
    prefix: "",
    starting_number: "1",
    suffix: "",
    is_active: true,
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        number_of_digits: String(initialData.number_of_digits ?? "1"),
        prefix: initialData.prefix ?? "",
        starting_number: String(initialData.starting_number ?? "1"),
        suffix: initialData.suffix ?? "",
        is_active: initialData.is_active ?? true,
      });
    }
  }, [mode, initialData]);

  // Preview of the code this series will produce next, using the
  // configured prefix/suffix/digit-count/starting-number.
  const previewCode = (() => {
    const digits = Math.max(parseInt(form.number_of_digits, 10) || 1, 1);
    const start = parseInt(form.starting_number, 10) || 0;
    const number = String(start).padStart(digits, "0");
    return `${form.prefix || ""}${number}${form.suffix || ""}`;
  })();

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="label">Barcode Series Name</label>
          <input
            name="name"
            className="input"
            placeholder="Barcode Series Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Barcode Series Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Barcode Series Local Name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Number Of Digits</label>
          <input
            name="number_of_digits"
            type="number"
            min={1}
            max={20}
            className="input"
            value={form.number_of_digits}
            onChange={handleChange}
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="label">Prefix</label>
            <input
              name="prefix"
              className="input"
              placeholder="Prefix"
              value={form.prefix}
              onChange={handleChange}
            />
          </div>

          <div className="flex-1">
            <label className="label">Starting Number</label>
            <input
              name="starting_number"
              type="number"
              min={0}
              className="input"
              value={form.starting_number}
              onChange={handleChange}
            />
          </div>

          <div className="flex-1">
            <label className="label">Suffix</label>
            <input
              name="suffix"
              className="input"
              placeholder="Suffix"
              value={form.suffix}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="rounded-md border border-dashed border-gray-300 bg-gray-50 px-3 py-2 text-center font-mono text-sm text-gray-600">
          {previewCode}
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={() =>
              setForm((prev) => ({ ...prev, is_active: !prev.is_active }))
            }
          />
          <span>Active</span>
        </label>
      </div>
    </div>
  );
}

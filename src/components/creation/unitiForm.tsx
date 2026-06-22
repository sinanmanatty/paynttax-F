import { useEffect, useState } from "react";
import { getParentUnits } from "../../services/unitService";
import Select from "react-select";

interface UnitFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function UnitForm({
  mode = "create",
  initialData,
  setFormData,
}: UnitFormProps) {
  const [form, setForm] = useState({
    name: "",
    short_name: "",
    alternate_name: "",
    parent_unit: "",
    conversion: "",
    category: "QUANTITY",
  });

  const [error, setError] = useState(false);
  const [parentUnits, setParentUnits] = useState([]);
  const parentUnitOptions = parentUnits.map((unit: any) => ({
    value: unit.name,
    label: unit.name,
  }));

  useEffect(() => {
    loadParentUnits();
  }, []);

  const loadParentUnits = async () => {
    try {
      const res = await getParentUnits();
      setParentUnits(res.data);
    } catch (err) {
      console.log(err);
    }
  };
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (name === "conversion") {
      setError(false);
    }
  };

  // Send data to parent page
  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  // Edit Mode
  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        short_name: initialData.short_name ?? "",
        alternate_name: initialData.alternate_name ?? "",
        parent_unit: initialData.parent_unit ?? "",
        conversion: initialData.conversion ?? "",
        category: initialData.category ?? "QUANTITY",
      });
    }
  }, [mode, initialData]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">

        {/* Unit Name */}
        <div>
          <label className="block mb-1">Unit Name</label>
          <input
            name="name"
            className="input"
            placeholder="Unit Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        {/* Short Name */}
        <div>
          <label className="block mb-1">Unit Short Name</label>
          <input
            name="short_name"
            className="input"
            placeholder="Unit Short Name"
            value={form.short_name}
            onChange={handleChange}
          />
        </div>

        {/* Alternate Name */}
        <div>
          <label className="block mb-1">Alternate Unit Name</label>
          <input
            name="alternate_name"
            className="input"
            placeholder="Alternate Unit Name"
            value={form.alternate_name}
            onChange={handleChange}
          />
        </div>

        {/* Parent Unit */}
        <div>
          <label className="block mb-1">Parent Unit</label>

          <Select
            options={parentUnitOptions}
            placeholder="Select Parent Unit"
            isSearchable
            isClearable
            value={
              parentUnitOptions.find(
                (item) => item.value === form.parent_unit
              ) || null
            }
            onChange={(selected) => {
              setForm((prev) => ({
                ...prev,
                parent_unit: selected?.value || "",
              }));
            }}
          />

          {/* Later you can replace this input with API-loaded select */}
        </div>

        {/* Conversion */}
        <div>
          <label className="block mb-2">Conversion Factor</label>

          <div className="flex items-center gap-2">
            <span>1 =</span>

            <input
              name="conversion"
              className={`input flex-1 ${error ? "border-red-500" : ""
                }`}
              placeholder="Conversion Factor"
              value={form.conversion}
              onChange={handleChange}
            />
          </div>

          {error && (
            <p className="text-red-500 text-xs mt-1">
              Conversion Factor is required
            </p>
          )}
        </div>



      </div>
    </div>
  );
}
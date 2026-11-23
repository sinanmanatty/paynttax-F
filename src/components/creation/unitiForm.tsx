import { useEffect, useState } from "react";
import { getParentUnits } from "../../services/creations/unitService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "react-select";

interface UnitFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onSuccess?: () => void; // ✅ added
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
    // UOM v3 S1: null kind = derived by the server from the category; null decimals = no extra limit
    kind: null as string | null,
    decimal_places: null as number | null,
    is_active: true,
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
      setParentUnits(getResponseList(res));
    } catch (err) {
      console.log(err);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === "conversion") setError(false);
  };

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        short_name: initialData.short_name ?? "",
        alternate_name: initialData.alternate_name ?? "",
        parent_unit: initialData.parent_unit ?? "",
        conversion: initialData.conversion ?? "",
        category: initialData.category ?? "QUANTITY",
        kind: initialData.kind ?? null,
        decimal_places: initialData.decimal_places ?? null,
        is_active: initialData.is_active ?? true,
      });
    }
  }, [mode, initialData]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="label">Unit Name</label>
          <input
            name="name"
            className="input"
            placeholder="Unit Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Unit Short Name</label>
          <input
            name="short_name"
            className="input"
            placeholder="Unit Short Name"
            value={form.short_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Alternate Unit Name</label>
          <input
            name="alternate_name"
            className="input"
            placeholder="Alternate Unit Name"
            value={form.alternate_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Parent Unit</label>
          <Select
            options={parentUnitOptions}
            placeholder="Select Parent Unit"
            isSearchable
            isClearable
            value={
              parentUnitOptions.find(
                (item) => item.value === form.parent_unit,
              ) || null
            }
            onChange={(selected) =>
              setForm((prev) => ({
                ...prev,
                parent_unit: selected?.value || "",
              }))
            }
          />
        </div>

        <div>
          <label className="label">Conversion Factor</label>
          <div className="flex items-center gap-2">
            <span>1 =</span>
            <input
              name="conversion"
              className={`input flex-1 ${error ? "border-red-500" : ""}`}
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

        <div>
          <label className="label" htmlFor="unit-kind">Unit Kind</label>
          <select
            id="unit-kind"
            className="input"
            value={form.kind ?? ""}
            onChange={(e) => setForm((prev) => ({ ...prev, kind: e.target.value || null }))}
          >
            <option value="">From category</option>
            <option value="MEASURE">Measure (KG, L, M, NOS)</option>
            <option value="PACKAGE">Package (Bag, Box, Can, Tray)</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="unit-decimals">Decimal Places</label>
          <input
            id="unit-decimals"
            className="input"
            inputMode="numeric"
            placeholder="No limit"
            value={form.decimal_places ?? ""}
            onChange={(e) => {
              const value = e.target.value.trim();
              setForm((prev) => ({ ...prev, decimal_places: value === "" ? null : Number(value) }));
            }}
          />
          <p className="text-xs text-slate-500 mt-1">0 to 9. A used unit's decimals cannot be lowered.</p>
        </div>

        {mode === "edit" && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
            />
            Active
          </label>
        )}
      </div>
    </div>
  );
}

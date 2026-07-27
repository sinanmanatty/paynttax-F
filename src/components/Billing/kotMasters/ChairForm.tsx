import { useEffect, useState } from "react";
import {
  getFloors,
  getSections,
  getTables,
} from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";

interface ChairFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function ChairForm({
  mode = "create",
  initialData,
  setFormData,
}: ChairFormProps) {
  const [floors, setFloors] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [tables, setTables] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    floor_id: "",
    section_id: "",
    table_id: "",
  });

  useEffect(() => {
    getFloors()
      .then((res) => setFloors(getResponseList(res)))
      .catch(() => setFloors([]));
    getSections()
      .then((res) => setSections(getResponseList(res)))
      .catch(() => setSections([]));
    getTables()
      .then((res) => setTables(getResponseList(res)))
      .catch(() => setTables([]));
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        floor_id: initialData.floor_id ? String(initialData.floor_id) : "",
        section_id: initialData.section_id
          ? String(initialData.section_id)
          : "",
        table_id: initialData.table_id ? String(initialData.table_id) : "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "floor_id" ? { section_id: "", table_id: "" } : {}),
      ...(name === "section_id" ? { table_id: "" } : {}),
    }));
  };

  const sectionsForFloor = form.floor_id
    ? sections.filter((s) => String(s.floor_id) === form.floor_id)
    : sections;

  const tablesForSection = form.section_id
    ? tables.filter((t) => String(t.section_id) === form.section_id)
    : tables;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 px-5 overflow-y-auto pb-4 space-y-4 text-sm">
        <div>
          <label className="label">Chair Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter chair name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Chair Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Floor</label>
          <select
            name="floor_id"
            className="input"
            value={form.floor_id}
            onChange={handleChange}
          >
            <option value="">Select Floor</option>
            {floors.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Section</label>
          <select
            name="section_id"
            className="input"
            value={form.section_id}
            onChange={handleChange}
          >
            <option value="">Select Section</option>
            {sectionsForFloor.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Table</label>
          <select
            name="table_id"
            className="input"
            value={form.table_id}
            onChange={handleChange}
          >
            <option value="">Select Table</option>
            {tablesForSection.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import {
  getFloors,
  getSections,
} from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";
import Select from "../../common/Select";
import BranchSelect from "./BranchSelect";

interface TableFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function TableForm({
  mode = "create",
  initialData,
  setFormData,
}: TableFormProps) {
  const [floors, setFloors] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    floor_id: "",
    section_id: "",
    branch_id: "",
    number_of_chairs: 4,
  });

  useEffect(() => {
    getFloors()
      .then((res) => setFloors(getResponseList(res)))
      .catch(() => setFloors([]));
    getSections()
      .then((res) => setSections(getResponseList(res)))
      .catch(() => setSections([]));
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
        branch_id: initialData.branch_id ? String(initialData.branch_id) : "",
        number_of_chairs: initialData.number_of_chairs ?? 4,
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
      ...(name === "floor_id" ? { section_id: "" } : {}),
    }));
  };

  const sectionsForFloor = form.floor_id
    ? sections.filter((s) => String(s.floor_id) === form.floor_id)
    : sections;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 px-5 overflow-y-auto pb-4 space-y-4 text-sm">
        <div>
          <label className="label">Table Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter Table Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Table Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Enter local name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Floor</label>
          <Select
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
          </Select>
        </div>

        <div>
          <label className="label">Section</label>
          <Select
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
          </Select>
        </div>

        <BranchSelect
          value={form.branch_id}
          onChange={handleChange}
          emptyLabel="No branch (all branches)"
          hint="Required when branch tables are enforced."
        />

        <div>
          <label className="label">Number of Chairs</label>
          <input
            type="number"
            min={1}
            name="number_of_chairs"
            className="input"
            value={form.number_of_chairs}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

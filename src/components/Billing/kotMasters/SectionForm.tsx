import { useEffect, useState } from "react";
import { getFloors } from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";
import Select from "../../common/Select";

interface SectionFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function SectionForm({
  mode = "create",
  initialData,
  setFormData,
}: SectionFormProps) {
  const [floors, setFloors] = useState<any[]>([]);
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    floor_id: "",
  });

  useEffect(() => {
    getFloors()
      .then((res) => setFloors(getResponseList(res)))
      .catch(() => setFloors([]));
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        floor_id: initialData.floor_id ? String(initialData.floor_id) : "",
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
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 px-5 overflow-y-auto pb-4 space-y-4 text-sm">
        <div>
          <label className="label">Section Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter Section Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Section Local Name</label>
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
      </div>
    </div>
  );
}

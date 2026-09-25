import { useEffect, useState } from "react";
import { getVehicles } from "../../services/creations/vehicleService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "../common/Select";

const stockLocationCategories = [
  "STOCK_LOCATION",
  "Vehicle",
];

interface StockLocationFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function StockLocationForm({
  mode = "create",
  initialData,
  setFormData,
}: StockLocationFormProps) {
  const [form, setForm] = useState({
    name: "",
    code: "",
    local_name: "",
    location: "",
    category: "STOCK_LOCATION",
    vehicle_id: "",
    additional_info: "",
  });
  const [vehicles, setVehicles] = useState<any[]>([]);

  useEffect(() => {
    getVehicles()
      .then((res) => setVehicles(getResponseList(res)))
      .catch(() => setVehicles([]));
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        code: initialData.code ?? "",
        local_name: initialData.local_name ?? "",
        location: initialData.location ?? "",
        category: initialData.category ?? "STOCK_LOCATION",
        vehicle_id: initialData.vehicle_id ? String(initialData.vehicle_id) : "",
        additional_info: initialData.additional_info ?? "",
      });
    } else if (mode === "create") {
      setForm({
        name: "",
        code: "",
        local_name: "",
        location: "",
        category: "STOCK_LOCATION",
        vehicle_id: "",
        additional_info: "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "category" && value !== "Vehicle" ? { vehicle_id: "" } : {}),
    }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="label">Stock Location Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter stock location name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Stock Location Code</label>
          <input
            name="code"
            className="input"
            placeholder="e.g. SL-001"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Stock Location Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Enter stock location local name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Location</label>
          <input
            name="location"
            className="input"
            placeholder="Enter Location"
            value={form.location}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Category</label>
          <Select
            name="category"
            className="input"
            value={form.category}
            onChange={handleChange}
          >
            {stockLocationCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </Select>
        </div>

        {form.category === "Vehicle" && (
          <div>
            <label className="label">Vehicle</label>
            <Select
              name="vehicle_id"
              className="input"
              value={form.vehicle_id}
              onChange={handleChange}
            >
              <option value="">Select Vehicle</option>
              {vehicles.map((vehicle: any) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.number || vehicle.name}
                </option>
              ))}
            </Select>
          </div>
        )}

        <div>
          <label className="label">Additional Info</label>
          <textarea
            name="additional_info"
            className="input h-20 resize-none"
            placeholder="Enter any additional details"
            value={form.additional_info}
            onChange={handleChange}
          />
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { getVehicles } from "../../services/creations/vehicleService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "../common/Select";
import { getWarehouses } from "../../services/creations/branchService";
import { useAuthStore } from "../../store/authStore";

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
    warehouse_id: "",
    status: "Active",
    purpose: "NORMAL",
    is_sellable: true,
  });
  const [vehicles, setVehicles] = useState<any[]>([]);
  const role = useAuthStore((state) => state.role);
  const [warehouses, setWarehouses] = useState<Array<{ id: number; name: string; status: string }>>([]);
  const [warehouseMode, setWarehouseMode] = useState("loading");

  useEffect(() => {
    if (role !== "admin") { setWarehouseMode("legacy"); return; }
    let active = true;
    getWarehouses().then((response) => {
      if (!active) return;
      setWarehouses(getResponseList(response));
      setWarehouseMode("ready");
    }).catch((error) => {
      if (active) setWarehouseMode(error?.response?.status === 503 ? "legacy" : "error");
    });
    return () => { active = false; };
  }, [role]);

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
        warehouse_id: initialData.warehouse_id ? String(initialData.warehouse_id) : "",
        status: initialData.status ?? "Active",
        purpose: initialData.purpose ?? "NORMAL",
        is_sellable: initialData.is_sellable ?? true,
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
        warehouse_id: "",
        status: "Active",
        purpose: "NORMAL",
        is_sellable: true,
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.({ ...form, warehouse_mode: warehouseMode, form_mode: mode });
  }, [form, warehouseMode, mode, setFormData]);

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
        {warehouseMode === "loading" && <p role="status">Loading warehouse options...</p>}
        {warehouseMode === "error" && <p role="alert">Unable to load warehouses. Location changes are unavailable.</p>}
        {warehouseMode === "ready" && <>
          <div>
            <label className="label">Warehouse</label>
            <Select name="warehouse_id" className="input" value={form.warehouse_id} onChange={handleChange}>
              <option value="">{mode === "edit" ? "Unassigned legacy location" : "Select warehouse"}</option>
              {warehouses.filter((warehouse) => warehouse.status === "Active" || String(warehouse.id) === form.warehouse_id)
                .map((warehouse) => <option key={warehouse.id} value={warehouse.id} disabled={warehouse.status !== "Active"}>
                  {warehouse.name}{warehouse.status !== "Active" ? " (Inactive)" : ""}
                </option>)}
            </Select>
            {mode === "edit" && !initialData?.warehouse_id &&
              <p className="text-xs text-slate-600">Review historical references before changing this legacy location's warehouse.</p>}
          </div>
          <div>
            <label className="label">Status</label>
            <Select name="status" className="input" value={form.status} onChange={handleChange}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </Select>
          </div>
        </>}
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
          <label className="label" htmlFor="location-purpose">Stock Purpose</label>
          <select
            id="location-purpose"
            className="input"
            value={form.purpose}
            onChange={(e) => {
              const purpose = e.target.value;
              setForm((prev) => ({ ...prev, purpose, is_sellable: purpose === "NORMAL" ? prev.is_sellable : false }));
            }}
          >
            <option value="NORMAL">Normal</option>
            <option value="DAMAGED">Damaged</option>
            <option value="EXPIRED">Expired</option>
            <option value="QUARANTINE">Quarantine</option>
          </select>
          <label className="mt-2 flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.is_sellable}
              disabled={form.purpose !== "NORMAL"}
              onChange={(e) => setForm((prev) => ({ ...prev, is_sellable: e.target.checked }))}
            />
            Sellable stock (sales, POS and KOT may use it)
          </label>
        </div>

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

import { useEffect, useState } from "react";
import CreationListPage from "../../components/creation/CreationListPage";
import BranchForm from "../../components/creation/BranchForm";
import { branchColumns } from "../../components/creation/branchColumns";
import {
  getAllBranches,
  createBranch,
  updateBranch,
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  setTenantDefaultWarehouse,
  setWarehouseStatus,
  getBranchWarehouseAssignments,
  saveBranchWarehouseAssignments,
} from "../../services/creations/branchService";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import type { Branch } from "../../types/creationTable";
import { getResponseList } from "../../utils/apiResponse";
import { taxRegistrationLabel } from "../../utils/taxLabels";
import { getTenantCountry } from "../../utils/tenant";
import { useAuthStore } from "../../store/authStore";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { Link } from "react-router-dom";

type Warehouse = { id: number; name: string; code: string; status: string; is_default: boolean };
type BranchOption = { id: number; name: string; status: string };

export function BranchWarehouseManager() {
  const role = useAuthStore((state) => state.role);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [assignmentMap, setAssignmentMap] = useState<Record<number, number[]>>({});
  const [locations, setLocations] = useState<Array<{ id: number; name: string; warehouse_id?: number | null }>>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [assigned, setAssigned] = useState<number[]>([]);
  const [defaultId, setDefaultId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAssignment, setLoadingAssignment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [warehouseName, setWarehouseName] = useState("");
  const [warehouseCode, setWarehouseCode] = useState("");
  const [editingWarehouseId, setEditingWarehouseId] = useState<number | null>(null);
  const [warehouseSaving, setWarehouseSaving] = useState(false);

  useEffect(() => {
    if (role !== "admin") return;
    let active = true;
    Promise.all([getAllBranches(), getWarehouses(), getStockLocations()])
      .then(async ([branchResponse, warehouseResponse, locationResponse]) => {
        if (!active) return;
        const branchRows = getResponseList<BranchOption>(branchResponse);
        const assignments = await Promise.all(branchRows.map((branch) => getBranchWarehouseAssignments(branch.id)));
        if (!active) return;
        setBranches(branchRows);
        setWarehouses(getResponseList<Warehouse>(warehouseResponse));
        setLocations(getResponseList(locationResponse));
        setAssignmentMap(Object.fromEntries(branchRows.map((branch, index) => [
          branch.id, assignments[index].data.warehouse_ids ?? [],
        ])));
      })
      .catch((err) => {
        if (active) setError(err?.response?.status === 503
          ? "Warehouse configuration requires the approved database migration."
          : err?.response?.data?.detail || "Unable to load warehouse configuration.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, refreshKey]);

  useEffect(() => {
    setAssigned([]);
    setDefaultId(null);
    setMessage("");
    if (branchId === null) return;
    let active = true;
    setLoadingAssignment(true);
    setError("");
    getBranchWarehouseAssignments(branchId)
      .then((response) => {
        if (!active) return;
        setAssigned(response.data.warehouse_ids ?? []);
        setDefaultId(response.data.default_warehouse_id ?? null);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.detail || "Unable to load branch assignments.");
      })
      .finally(() => { if (active) setLoadingAssignment(false); });
    return () => { active = false; };
  }, [branchId, refreshKey]);

  if (role !== "admin") return null;
  const activeWarehouses = warehouses.filter((warehouse) => warehouse.status === "Active");
  const selectedBranch = branches.find((branch) => branch.id === branchId);

  const save = async () => {
    if (branchId === null || !selectedBranch || selectedBranch.status !== "Active") return;
    if (!assigned.length || (defaultId !== null && !assigned.includes(defaultId))) {
      setError("Choose at least one active warehouse and a default from its assignments.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await saveBranchWarehouseAssignments(branchId, assigned, defaultId);
      setAssignmentMap((previous) => ({ ...previous, [branchId]: assigned }));
      setMessage("Warehouse assignments saved.");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Unable to save warehouse assignments.");
    } finally {
      setSaving(false);
    }
  };

  const saveWarehouse = async () => {
    if (!warehouseName.trim() || !warehouseCode.trim()) {
      setError("Warehouse name and code are required.");
      return;
    }
    setWarehouseSaving(true);
    setError("");
    try {
      const payload = { name: warehouseName.trim(), code: warehouseCode.trim() };
      if (editingWarehouseId === null) await createWarehouse(payload);
      else await updateWarehouse(editingWarehouseId, payload);
      setWarehouseName("");
      setWarehouseCode("");
      setEditingWarehouseId(null);
      setMessage("Warehouse saved.");
      setRefreshKey((key) => key + 1);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Unable to save warehouse.");
    } finally {
      setWarehouseSaving(false);
    }
  };

  const changeWarehouse = async (action: () => Promise<unknown>, success: string) => {
    setError("");
    try {
      await action();
      setMessage(success);
      setRefreshKey((key) => key + 1);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Unable to update warehouse.");
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4" aria-label="Branch warehouse configuration">
      <h2 className="font-semibold">Branch warehouse access</h2>
      <p className="text-sm text-slate-600">Assignments grant access to shared tenant stock. Select each existing branch explicitly.</p>
      <button type="button" className="mt-2 text-sm text-blue-700 underline" onClick={() => { setError(""); setLoading(true); setRefreshKey((key) => key + 1); }}>
        Refresh branches and warehouses
      </button>
      {loading ? <p role="status">Loading warehouse configuration...</p> : <>
        <div className="mt-3 border-t pt-3">
          <h3 className="font-medium">Tenant warehouses</h3>
          {!warehouses.length && <p className="text-sm">No warehouses configured.</p>}
          {warehouses.map((warehouse) => <div key={warehouse.id} className="flex flex-wrap items-center gap-2 border-b py-2 text-sm">
            <span>{warehouse.name} ({warehouse.code}) — {warehouse.status}{warehouse.is_default ? " — Tenant default" : ""}</span>
            <span>Branches: {branches.filter((branch) => assignmentMap[branch.id]?.includes(warehouse.id))
              .map((branch) => branch.name).join(", ") || "None"}</span>
            <span>Locations: {locations.filter((location) => location.warehouse_id === warehouse.id)
              .map((location) => location.name).join(", ") || "None"}</span>
            <Link to="/creation/stock-location" className="text-blue-700 underline">View stock locations</Link>
            <button type="button" className="text-blue-700 underline" onClick={() => {
              setEditingWarehouseId(warehouse.id); setWarehouseName(warehouse.name); setWarehouseCode(warehouse.code);
            }}>Edit {warehouse.name}</button>
            {warehouse.status === "Active" && !warehouse.is_default &&
              <button type="button" className="text-blue-700 underline" onClick={() => changeWarehouse(
                () => setTenantDefaultWarehouse(warehouse.id), "Tenant default updated.")}>Make tenant default</button>}
            <button type="button" className="text-blue-700 underline" onClick={() => changeWarehouse(
              () => setWarehouseStatus(warehouse.id, warehouse.status === "Active" ? "Inactive" : "Active"),
              "Warehouse status updated.")}>{warehouse.status === "Active" ? "Deactivate" : "Activate"}</button>
          </div>)}
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-sm">Warehouse name
              <input className="input mt-1" value={warehouseName} onChange={(event) => setWarehouseName(event.target.value)} />
            </label>
            <label className="text-sm">Warehouse code
              <input className="input mt-1" value={warehouseCode} onChange={(event) => setWarehouseCode(event.target.value)} />
            </label>
            <button type="button" className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50" disabled={warehouseSaving} onClick={saveWarehouse}>
              {warehouseSaving ? "Saving..." : editingWarehouseId === null ? "Create warehouse" : "Save warehouse"}
            </button>
            {editingWarehouseId !== null && <button type="button" onClick={() => {
              setEditingWarehouseId(null); setWarehouseName(""); setWarehouseCode("");
            }}>Cancel edit</button>}
          </div>
        </div>
        <label className="mt-3 block text-sm">Branch
          <select className="input mt-1" value={branchId ?? ""} onChange={(event) => setBranchId(event.target.value ? Number(event.target.value) : null)}>
            <option value="">Select a branch</option>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} ({branch.status})</option>)}
          </select>
        </label>
        {branchId !== null && (loadingAssignment ? <p role="status">Loading assignments...</p> : <>
          {!activeWarehouses.length && <p>No active warehouses are available. Create one before assigning a branch.</p>}
          <fieldset disabled={saving || selectedBranch?.status !== "Active"} className="mt-3 space-y-2">
            <legend className="text-sm font-medium">Assigned warehouses</legend>
            {activeWarehouses.map((warehouse) => <label key={warehouse.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={assigned.includes(warehouse.id)} onChange={(event) => {
                setAssigned((previous) => event.target.checked ? [...previous, warehouse.id] : previous.filter((id) => id !== warehouse.id));
                if (!event.target.checked && defaultId === warehouse.id) setDefaultId(null);
              }} />
              {warehouse.name} ({warehouse.code})
            </label>)}
            <label className="block text-sm">Default warehouse
              <select className="input mt-1" value={defaultId ?? ""} onChange={(event) => setDefaultId(event.target.value ? Number(event.target.value) : null)}>
                <option value="">No branch default</option>
                {activeWarehouses.filter((warehouse) => assigned.includes(warehouse.id)).map((warehouse) =>
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
              </select>
            </label>
            <button type="button" className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50" disabled={!assigned.length || saving} onClick={save}>
              {saving ? "Saving..." : "Save warehouse access"}
            </button>
          </fieldset>
          {selectedBranch?.status !== "Active" && <p>Activate this branch before changing assignments.</p>}
        </>)}
      </>}
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
      {message && <p role="status" className="mt-2 text-green-700">{message}</p>}
    </section>
  );
}

const config: CreationListPageConfig<Branch> = {
  breadcrumbType: "branch",
  entityLabel: "Branch",
  sectionTabs: <BranchWarehouseManager />,
  columns: branchColumns,
  getAll: getAllBranches,
  create: createBranch,
  update: updateBranch,
  FormComponent: BranchForm,
  printColumns: [
    { key: "name", label: "Branch Name" },
    { key: "code", label: "Branch Code" },
    { key: "type", label: "Branch Type" },
    { key: "city", label: "City" },
    { key: "country", label: "Country" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "status", label: "Status" },
  ],
  processResponse: (res) =>
    getResponseList<any>(res).map((branch: any) => ({
      ...branch,
      info: [
        { label: "Branch Name", value: branch.name },
        { label: "Branch Code", value: branch.code },
        { label: "Branch Type", value: branch.type },
        { label: "Description", value: branch.description },
        { label: "Address", value: branch.address },
        { label: "City", value: branch.city },
        { label: "State", value: branch.state },
        { label: "Country", value: branch.country },
        { label: "Zip Code", value: branch.zip },
        { label: "Contact Person", value: branch.contact_person },
        { label: "Phone", value: branch.phone },
        { label: "Email", value: branch.email },
        { label: "Status", value: branch.status },
        { label: "Created By", value: branch.created_by_admin },
        { label: "Created At", value: branch.created_at },
        { label: "PO Box", value: branch.po_box },
        { label: taxRegistrationLabel(branch.country || getTenantCountry()), value: branch.trn },
      ],
    })),
  buildPayload: (f) => ({
    name: f?.name || "",
    code: f?.code || "",
    type: f?.type || "",
    description: f?.description || "",
    address: f?.address || "",
    city: f?.city || "",
    state: f?.state || "",
    country: f?.country || "",
    zip: f?.zip || "",
    contact_person: f?.contact_person || "",
    phone: f?.phone || "",
    status: f?.status || "Active",
    email: f?.email || "",
    po_box: f?.po_box || "",
    trn: f?.trn || "",
    logo: f?.logo,
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Branch Name is required.";
    if (!f?.code?.trim()) return "Branch Code is required.";
    if (!f?.type?.trim()) return "Branch Type is required.";
    return null;
  },
};

export default function BranchPage() {
  return <CreationListPage<Branch> config={config} />;
}

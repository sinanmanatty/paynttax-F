import { useCallback, useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable, { type Column } from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import WarehouseForm, { type WarehouseFormData, type WarehouseBranchOption } from "../../components/creation/WarehouseForm";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { getResponseList } from "../../utils/apiResponse";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { getAllBranches, getWarehouses, createWarehouse, updateWarehouse,
  getBranchWarehouseAssignments, saveBranchWarehouseAssignments,
  setTenantDefaultWarehouse, setWarehouseStatus } from "../../services/creations/branchService";

type Warehouse = WarehouseFormData & { id: number; status: string; is_default: boolean;
  assigned_branches: string; stock_locations: string; default_status: string };
type Branch = WarehouseBranchOption;
const emptyForm = (): WarehouseFormData => ({ name: "", code: "", type: "", address: "", description: "", branch_ids: [] });

export default function WarehousePage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [assignments, setAssignments] = useState<Record<number, { warehouse_ids: number[]; default_warehouse_id: number | null }>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState<WarehouseFormData>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [warehouseResponse, branchResponse, locationResponse] = await Promise.all([
        getWarehouses(), getAllBranches(), getStockLocations(),
      ]);
      const branchRows = getResponseList<Branch>(branchResponse);
      const warehouseRows = getResponseList<Warehouse>(warehouseResponse);
      const locations = getResponseList<{ name: string; warehouse_id: number | null }>(locationResponse);
      const assignmentRows = await Promise.all(branchRows.map((branch) => getBranchWarehouseAssignments(branch.id)));
      const map = Object.fromEntries(branchRows.map((branch, index) => [branch.id, assignmentRows[index].data]));
      setBranches(branchRows);
      setAssignments(map);
      setWarehouses(warehouseRows.map((warehouse) => ({ ...warehouse,
        assigned_branches: branchRows.filter((branch) => map[branch.id]?.warehouse_ids?.includes(warehouse.id)).map((branch) => branch.name).join(", ") || "None",
        stock_locations: locations.filter((location) => location.warehouse_id === warehouse.id).map((location) => location.name).join(", ") || "None",
        default_status: warehouse.is_default ? "Tenant default" : "—",
      })));
    } catch (err: any) {
      setLoadError(err?.response?.status === 503 ? "Warehouse configuration requires the approved database migration."
        : err?.response?.data?.detail || "Unable to load warehouses.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const { filteredData, applyFilter } = useTableFilter(warehouses);
  const openCreate = () => {
    if (loading || loadError) { setError("Load branches and warehouses before creating a warehouse."); return; }
    setEditing(null); setForm(emptyForm()); setError(""); setDrawerOpen(true);
  };
  const openEdit = (row: Warehouse) => { setEditing(row); setForm({ name: row.name, code: row.code,
    type: row.type || "", address: row.address || "", description: row.description || "",
    branch_ids: branches.filter((branch) => assignments[branch.id]?.warehouse_ids?.includes(row.id)).map((branch) => branch.id),
  }); setError(""); setDrawerOpen(true); };
  const submit = async () => {
    if (!form.name.trim() || !form.code.trim()) { setError("Warehouse name and code are required."); return; }
    if (editing?.status !== "Inactive") {
      for (const branch of branches) {
        const current = assignments[branch.id];
        if (!current?.warehouse_ids?.includes(editing?.id ?? -1) || form.branch_ids.includes(branch.id)) continue;
        if (branch.status !== "Active") { setError("Inactive branch assignments cannot be changed."); return; }
        if (current.warehouse_ids.length <= 1) {
          setError(`${branch.name} needs at least one warehouse. Assign another warehouse before removing this one.`);
          return;
        }
      }
    }
    setSaving(true); setError("");
    let savedWarehouse = editing;
    try {
      const payload = { name: form.name.trim(), code: form.code.trim(), type: form.type?.trim() || null,
        address: form.address?.trim() || null, description: form.description?.trim() || null };
      if (editing) await updateWarehouse(editing.id, payload);
      else {
        const response = await createWarehouse(payload);
        const id = response?.data?.id;
        if (!id) throw new Error("Warehouse saved, but its ID was not returned. Refresh before retrying.");
        savedWarehouse = { ...form, id, status: "Active", is_default: false,
          assigned_branches: "None", stock_locations: "None", default_status: "—" };
        setEditing(savedWarehouse);
      }
      if (!savedWarehouse) throw new Error("Warehouse ID is missing.");
      const warehouseId = savedWarehouse.id;
      for (const branch of branches) {
        if (branch.status !== "Active") continue;
        const current = assignments[branch.id] ?? { warehouse_ids: [], default_warehouse_id: null };
        const hasAccess = current.warehouse_ids.includes(warehouseId);
        const wantsAccess = form.branch_ids.includes(branch.id);
        if (hasAccess === wantsAccess) continue;
        const warehouseIds = wantsAccess
          ? [...current.warehouse_ids, warehouseId]
          : current.warehouse_ids.filter((id) => id !== warehouseId);
        if (!warehouseIds.length) throw new Error(`${branch.name} needs at least one active warehouse.`);
        if (warehouseIds.some((id) => id !== warehouseId && !warehouses.some((row) => row.id === id && row.status === "Active"))) {
          throw new Error(`${branch.name} has an inactive warehouse assignment. Review it before changing access.`);
        }
        const defaultId = current.default_warehouse_id && warehouseIds.includes(current.default_warehouse_id)
          ? current.default_warehouse_id
          : warehouseIds.find((id) => warehouses.some((row) => row.id === id && row.is_default)) ?? warehouseIds[0];
        await saveBranchWarehouseAssignments(branch.id, warehouseIds, defaultId);
      }
      setDrawerOpen(false);
      setMessage(editing ? "Warehouse updated." : "Warehouse created.");
      await load();
    } catch (err: any) {
      setError(`${err?.response?.data?.detail || err?.message || "Unable to save warehouse."} Review branch access and retry.`);
      await load();
    }
    finally { setSaving(false); }
  };
  const change = async (action: () => Promise<unknown>, success: string) => {
    setError(""); setMessage("");
    try { await action(); setMessage(success); await load(); }
    catch (err: any) { setError(err?.response?.data?.detail || "Unable to update warehouse."); }
  };
  const columns: Column<Warehouse>[] = [
    { key: "name", label: "WAREHOUSE NAME" }, { key: "code", label: "WAREHOUSE CODE" },
    { key: "assigned_branches", label: "ASSIGNED BRANCHES" }, { key: "stock_locations", label: "STOCK LOCATIONS" },
    { key: "default_status", label: "DEFAULT STATUS" }, { key: "status", label: "STATUS" },
    { key: "id", label: "WAREHOUSE ACTIONS", render: (row) => <div className="flex flex-wrap gap-2">
      {row.status === "Active" && !row.is_default && <button className="text-blue-700 underline" onClick={() => void change(() => setTenantDefaultWarehouse(row.id), "Tenant default updated.")}>Make default</button>}
      <button className="text-blue-700 underline" onClick={() => void change(() => setWarehouseStatus(row.id, row.status === "Active" ? "Inactive" : "Active"), "Warehouse status updated.")}>{row.status === "Active" ? "Deactivate" : "Activate"}</button>
    </div> },
  ];

  return <Layout><div className="space-y-3">
    <Breadcrumb type="warehouse" /><ModuleTabs type="creation" />
    <MineWhiteBody>
      <BillingHeaderCard type="warehouse" onCreateClick={openCreate} />
      <SearchAndNavigateRow columns={[
        { key: "name", label: "Warehouse Name" }, { key: "code", label: "Warehouse Code" },
        { key: "status", label: "Status" }, { key: "default_status", label: "Tenant Default" },
      ]} onFilter={applyFilter} />
      {loading && <p role="status" className="p-4">Loading warehouses...</p>}
      {loadError && <p role="alert" className="p-4 text-red-700">{loadError} <button className="underline" onClick={() => void load()}>Retry</button></p>}
      {!loading && !loadError && <div className="p-4"><NormalTable columns={columns} data={filteredData} pagination
        actions={{ edit: true }} onActionClick={(type, row) => { if (type === "edit") openEdit(row); }} /></div>}
    </MineWhiteBody>
    {message && <p role="status" className="text-green-700">{message}</p>}
    {error && !drawerOpen && <p role="alert" className="text-red-700">{error}</p>}
    <RightDrawer open={drawerOpen} onClose={() => !saving && setDrawerOpen(false)}
      title={editing ? "Edit Warehouse" : "Create Warehouse"} onSubmit={() => void submit()}
      submitLabel={saving ? "SAVING..." : editing ? "UPDATE" : "CREATE"} submitDisabled={saving}>
      <WarehouseForm value={form} onChange={setForm} branches={branches} assignmentLocked={editing?.status === "Inactive"} />
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </RightDrawer>
  </div></Layout>;
}

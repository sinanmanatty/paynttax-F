import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import Layout from "../../components/layout/Layout";
import ModuleTabs from "../../components/common/ModuleTabs";
import Breadcrumb from "../../components/common/Breadcrumb";
import InventoryUnitDetailsDrawer from "../../components/inventory/InventoryUnitDetailsDrawer";
import {
  getInventoryUnits,
  getOpenInventoryUnitServiceCases,
  searchInventoryUnit,
  type InventoryUnitDetail,
  type InventoryUnitServiceCase,
} from "../../services/inventory/inventoryUnitService";
import { getInventoryFeatures, setInventoryFeature } from "../../services/inventory/uomV3Service";
import { useAuthStore } from "../../store/authStore";
import { getProducts } from "../../services/creations/productService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { readWithRetry } from "../../utils/readRetry";
import { exportTableToExcel } from "../../utils/exportToExcel";
import { unitReportColumns, unitReportRows, unitStatusCounts, unitStatusLabel } from "../../utils/unitReport";
import Select from "../../components/common/Select";

type ProductOption = { id: number; name: string; tracking_mode?: string };
type LocationOption = { id: number; name: string };

export default function InventoryUnitsPage() {
  const [units, setUnits] = useState<InventoryUnitDetail[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [identifier, setIdentifier] = useState("");
  const [productId, setProductId] = useState("");
  const [status, setStatus] = useState("");
  const [locationId, setLocationId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const isAdmin = useAuthStore((state) => state.role) === "admin";
  const [repairJobs, setRepairJobs] = useState(false);
  const [savingSwitch, setSavingSwitch] = useState(false);
  const [openJobs, setOpenJobs] = useState<InventoryUnitServiceCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadUnits = () => {
    setLoading(true);
    setError("");
    readWithRetry(() => getInventoryUnits({
      product_id: productId ? Number(productId) : undefined,
      status: status || undefined,
      location_id: locationId ? Number(locationId) : undefined,
    }))
      .then((response) => setUnits(response.data?.data || []))
      .catch((requestError) => {
        setUnits([]);
        setError(requestError?.response?.data?.detail || "Unable to load inventory units");
      })
      .finally(() => setLoading(false));
  };

  const loadJobs = () => {
    readWithRetry(() => getOpenInventoryUnitServiceCases())
      .then((response) => setOpenJobs(response.data?.data || []))
      .catch(() => setOpenJobs([]));
  };

  const loadSwitch = () => {
    readWithRetry(() => getInventoryFeatures())
      .then((response) => {
        const rows = (response.data?.data || []) as { feature: string; enabled: boolean; effective?: boolean }[];
        const row = rows.find((entry) => entry.feature === "REPAIR_JOBS");
        setRepairJobs(Boolean(row?.effective ?? row?.enabled));
      })
      .catch(() => setRepairJobs(false));
  };

  const toggleRepairJobs = async () => {
    setSavingSwitch(true);
    setError("");
    try {
      await setInventoryFeature("REPAIR_JOBS", !repairJobs);
      loadSwitch();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to change the repair jobs setting");
    } finally { setSavingSwitch(false); }
  };

  useEffect(() => {
    loadSwitch();
    loadJobs();
    loadUnits();
    readWithRetry(() => Promise.all([getProducts(), getStockLocations()])).then(([productResponse, locationResponse]) => {
      setProducts((productResponse.data?.data || []).filter((product: ProductOption) => product.tracking_mode === "serial" || product.tracking_mode === "imei"));
      setLocations(locationResponse.data?.data || []);
    }).catch(() => undefined);
    // Initial read only; subsequent filtering is an explicit user action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runIdentifierSearch = () => {
    const exactIdentifier = identifier.trim();
    if (!exactIdentifier) {
      loadUnits();
      return;
    }
    setLoading(true);
    setError("");
    readWithRetry(() => searchInventoryUnit(exactIdentifier))
      .then((response) => {
        const unit = response.data?.data as InventoryUnitDetail;
        setUnits(unit ? [unit] : []);
        if (unit) setSelectedUnitId(unit.id);
      })
      .catch((requestError) => {
        setUnits([]);
        setError(requestError?.response?.data?.detail || "Inventory unit not found");
      })
      .finally(() => setLoading(false));
  };

  return (
    <Layout>
      <div className="space-y-3">
        <div className="mb-2">
          <Breadcrumb
            type="stock"
            label="Inventory Units"
            modulePath="/inventory/stock"
          />
        </div>
        <ModuleTabs type="inventory" />
        <div className="rounded-xl bg-white shadow">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h1 className="text-lg font-semibold text-[#0d254b]">Inventory Units</h1>
              <p className="text-xs text-slate-500">IMEI and serial-number traceability, warranty and repair</p>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600">Repair jobs for sold units: <b>{repairJobs ? "On" : "Off"}</b></span>
                <button type="button" disabled={savingSwitch} onClick={() => void toggleRepairJobs()} className="h-8 rounded border border-[#0146AD] px-3 font-medium text-[#0146AD] disabled:opacity-50">{repairJobs ? "Turn off" : "Turn on"}</button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 p-4 text-xs">
            <label className="flex min-w-64 flex-1 flex-col gap-1">
              <span className="text-slate-500">Exact IMEI / Serial</span>
              <div className="flex">
                <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} onKeyDown={(event) => event.key === "Enter" && runIdentifierSearch()} className="h-9 flex-1 rounded-l border border-slate-300 px-3 outline-none" />
                <button type="button" onClick={runIdentifierSearch} className="flex h-9 items-center gap-1 rounded-r bg-[#0146AD] px-4 text-white">
                  <Search size={14} /> Search
                </button>
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-500">Product</span>
              <Select value={productId} onChange={(event) => setProductId(event.target.value)} className="h-9 min-w-44 rounded border border-slate-300 px-2">
                <option value="">All products</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-500">Status</span>
              <Select value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 rounded border border-slate-300 px-2">
                <option value="">All statuses</option>
                {["available", "sold", "returned", "damaged", "warranty", "reserved", "replaced", "supplier_returned"].map((value) => <option key={value} value={value}>{unitStatusLabel(value)}</option>)}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-500">Location</span>
              <Select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="h-9 min-w-40 rounded border border-slate-300 px-2">
                <option value="">All locations</option>
                {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </Select>
            </label>
            <button type="button" onClick={loadUnits} className="h-9 rounded border border-[#0146AD] px-4 font-medium text-[#0146AD]">Apply filters</button>
          </div>

          {openJobs.length > 0 && (
            <section aria-label="Open repair jobs" className="border-b border-slate-200 p-4 text-xs">
              <h2 className="mb-2 text-sm font-semibold text-[#0d254b]">Open repair jobs ({openJobs.length})</h2>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {openJobs.map((job) => (
                  <li key={job.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
                    <span className="font-medium">{job.product.name}</span>
                    <span>{job.imei1 || job.serial_number || `Unit #${job.inventory_unit_id}`}</span>
                    <span className="flex-1 text-slate-600">{job.issue}</span>
                    <span>{job.unit_status === "sold" ? "Customer's unit" : "Shop stock"}</span>
                    <span className="capitalize">{job.status.replaceAll("_", " ").toLowerCase()}</span>
                    <span className="text-slate-500">{String(job.opened_at || "").slice(0, 10)}</span>
                    <button type="button" onClick={() => setSelectedUnitId(job.inventory_unit_id)} className="font-medium text-[#0146AD] hover:underline">Open</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="p-4">
            {!loading && units.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <ul aria-label="Units by status" className="flex flex-wrap gap-2">
                  <li className="rounded border border-slate-300 px-3 py-1">Total <b>{units.length}</b></li>
                  {unitStatusCounts(units).map(([name, count]) => <li key={name} className="rounded border border-slate-300 px-3 py-1">{unitStatusLabel(name)} <b>{count}</b></li>)}
                </ul>
                <button type="button" onClick={() => exportTableToExcel(unitReportColumns, unitReportRows(units), "IMEI_Serial_Report")} className="h-8 rounded bg-[#0146AD] px-4 font-medium text-white">Export</button>
              </div>
            )}
            {error && <div className="mb-3 flex items-center justify-between gap-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700"><span>{error}</span><button type="button" onClick={loadUnits} className="font-medium underline">Retry</button></div>}
            <div className="overflow-x-auto rounded-lg border border-slate-300 bg-white">
            <table className="rt-cards w-full min-w-[1100px] border-collapse text-xs">
              <thead className="bg-[#0146AD] text-left text-white">
                <tr>
                  <th className="border-r border-[#2f66bd] px-3 py-2">Product</th><th className="border-r border-[#2f66bd] px-3 py-2">Brand / Model</th><th className="border-r border-[#2f66bd] px-3 py-2">Serial</th><th className="border-r border-[#2f66bd] px-3 py-2">IMEI1</th><th className="border-r border-[#2f66bd] px-3 py-2">IMEI2</th><th className="border-r border-[#2f66bd] px-3 py-2">Status</th><th className="border-r border-[#2f66bd] px-3 py-2">Custody</th><th className="border-r border-[#2f66bd] px-3 py-2">Sellability</th><th className="border-r border-[#2f66bd] px-3 py-2">Location</th><th className="border-r border-[#2f66bd] px-3 py-2">Purchase</th><th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-500">Loading inventory units...</td></tr> : units.length === 0 ? <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-500">No inventory units found.</td></tr> : units.map((unit) => (
                  <tr key={unit.id} className="border-t border-gray-300">
                    <td className="border-r border-gray-300 px-3 py-2 font-medium">{unit.product.name}</td><td className="border-r border-gray-300 px-3 py-2">{[unit.product.brand, unit.product.model].filter(Boolean).join(" / ") || "—"}</td><td className="border-r border-gray-300 px-3 py-2">{unit.serial_number || "—"}</td><td className="border-r border-gray-300 px-3 py-2">{unit.imei1 || "—"}</td><td className="border-r border-gray-300 px-3 py-2">{unit.imei2 || "—"}</td><td className="border-r border-gray-300 px-3 py-2">{unitStatusLabel(unit.status)}</td><td className="border-r border-gray-300 px-3 py-2">{unit.custody?.replaceAll("_", " ") || "—"}</td><td className="border-r border-gray-300 px-3 py-2 font-medium">{unit.sellable ? "SELLABLE" : "NOT SELLABLE"}</td><td className="border-r border-gray-300 px-3 py-2">{unit.location?.name || "—"}</td><td className="border-r border-gray-300 px-3 py-2">{unit.purchase?.purchase_no || "—"}</td><td className="px-3 py-2"><button type="button" onClick={() => setSelectedUnitId(unit.id)} className="font-medium text-[#0146AD] hover:underline">View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      </div>
      <InventoryUnitDetailsDrawer
        unitId={selectedUnitId}
        repairJobs={repairJobs}
        hasOpenJob={openJobs.some((job) => job.inventory_unit_id === selectedUnitId)}
        onChanged={() => { loadUnits(); loadJobs(); }}
        onClose={() => { setSelectedUnitId(null); loadJobs(); }}
      />
    </Layout>
  );
}

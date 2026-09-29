import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import Layout from "../../components/layout/Layout";
import ModuleTabs from "../../components/common/ModuleTabs";
import Breadcrumb from "../../components/common/Breadcrumb";
import InventoryUnitDetailsDrawer from "../../components/inventory/InventoryUnitDetailsDrawer";
import {
  getInventoryUnits,
  searchInventoryUnit,
  type InventoryUnitDetail,
} from "../../services/inventory/inventoryUnitService";
import { getProducts } from "../../services/creations/productService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { readWithRetry } from "../../utils/readRetry";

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
  const [selectedUnit, setSelectedUnit] = useState<InventoryUnitDetail | null>(null);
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

  useEffect(() => {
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
        if (unit) setSelectedUnit(unit);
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
          <div className="border-b border-slate-200 px-5 py-4">
            <h1 className="text-lg font-semibold text-[#0d254b]">Inventory Units</h1>
            <p className="text-xs text-slate-500">Read-only IMEI and serial-number traceability</p>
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
              <select value={productId} onChange={(event) => setProductId(event.target.value)} className="h-9 min-w-44 rounded border border-slate-300 px-2">
                <option value="">All products</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-500">Status</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 rounded border border-slate-300 px-2">
                <option value="">All statuses</option>
                {["available", "sold", "returned", "damaged", "warranty", "reserved", "replaced", "supplier_returned"].map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-500">Location</span>
              <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="h-9 min-w-40 rounded border border-slate-300 px-2">
                <option value="">All locations</option>
                {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={loadUnits} className="h-9 rounded border border-[#0146AD] px-4 font-medium text-[#0146AD]">Apply filters</button>
          </div>

          <div className="overflow-x-auto p-4">
            {error && <div className="mb-3 flex items-center justify-between gap-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700"><span>{error}</span><button type="button" onClick={loadUnits} className="font-medium underline">Retry</button></div>}
            <table className="min-w-full overflow-hidden rounded-lg border border-slate-200 text-xs">
              <thead className="bg-[#0146AD] text-left text-white">
                <tr>
                  <th className="px-3 py-2">Product</th><th className="px-3 py-2">Brand / Model</th><th className="px-3 py-2">Serial</th><th className="px-3 py-2">IMEI1</th><th className="px-3 py-2">IMEI2</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Custody</th><th className="px-3 py-2">Sellability</th><th className="px-3 py-2">Location</th><th className="px-3 py-2">Purchase</th><th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-500">Loading inventory units...</td></tr> : units.length === 0 ? <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-500">No inventory units found.</td></tr> : units.map((unit) => (
                  <tr key={unit.id} className="border-t border-slate-200">
                    <td className="px-3 py-2 font-medium">{unit.product.name}</td><td className="px-3 py-2">{[unit.product.brand, unit.product.model].filter(Boolean).join(" / ") || "—"}</td><td className="px-3 py-2">{unit.serial_number || "—"}</td><td className="px-3 py-2">{unit.imei1 || "—"}</td><td className="px-3 py-2">{unit.imei2 || "—"}</td><td className="px-3 py-2 capitalize">{unit.status}</td><td className="px-3 py-2">{unit.custody?.replaceAll("_", " ") || "—"}</td><td className="px-3 py-2 font-medium">{unit.sellable ? "SELLABLE" : "NOT SELLABLE"}</td><td className="px-3 py-2">{unit.location?.name || "—"}</td><td className="px-3 py-2">{unit.purchase?.purchase_no || "—"}</td><td className="px-3 py-2"><button type="button" onClick={() => setSelectedUnit(unit)} className="font-medium text-[#0146AD] hover:underline">View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <InventoryUnitDetailsDrawer unitId={selectedUnit?.id || null} onClose={() => setSelectedUnit(null)} />
    </Layout>
  );
}

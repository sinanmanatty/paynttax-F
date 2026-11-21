import CreationListPage from "../../components/creation/CreationListPage";
import StockLocationForm from "../../components/creation/StockLocationForm";
import { stockLocationColumns } from "../../components/creation/stockLocationColumns";
import {
  getStockLocations,
  createStockLocation,
  updateStockLocation,
  checkStockLocationEditable,
} from "../../services/creations/stockLocationService";
import type { StockLocation } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<StockLocation> = {
  breadcrumbType: "stockLocation",
  entityLabel: "Stock Location",
  importEntity: "stock_location",
  columns: stockLocationColumns,
  getAll: getStockLocations,
  create: createStockLocation,
  update: updateStockLocation,
  checkEditable: checkStockLocationEditable,
  FormComponent: StockLocationForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    code: f?.code || "",
    local_name: f?.local_name || "",
    location: f?.location || "",
    category: f?.category || "",
    vehicle_id:
      f?.category === "Vehicle" && f?.vehicle_id
        ? Number(f.vehicle_id)
        : undefined,
    additional_info: f?.additional_info || "",
    // UOM v3 S9: Damaged / Expired / Quarantine locations are never sellable (server-enforced)
    purpose: f?.purpose || "NORMAL",
    is_sellable: (f?.purpose || "NORMAL") === "NORMAL" ? f?.is_sellable !== false : false,
    ...(f?.warehouse_mode === "ready" ? {
      ...(f?.warehouse_id ? { warehouse_id: Number(f.warehouse_id) } : {}),
      status: f?.status || "Active",
    } : {}),
  }),
  validate: (f) => {
    if (f?.warehouse_mode === "loading") return "Wait for warehouse options to load.";
    if (f?.warehouse_mode === "error") return "Unable to load warehouses. Retry before saving.";
    if (f?.warehouse_mode === "ready" && f?.form_mode === "create" && !f?.warehouse_id)
      return "Select an active warehouse for this location.";
    return null;
  },
};

export default function StockLocationPage() {
  return <CreationListPage<StockLocation> config={config} />;
}

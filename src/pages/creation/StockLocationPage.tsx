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
  }),
};

export default function StockLocationPage() {
  return <CreationListPage<StockLocation> config={config} />;
}

import CreationListPage from "../../components/creation/CreationListPage";
import WarehouseForm from "../../components/creation/WarehouseForm";
import { warehouseColumns } from "../../components/creation/warehouseColumns";
import {
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  checkWarehouseEditable,
} from "../../services/creations/warehouseService";
import type { Warehouse } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Warehouse> = {
  breadcrumbType: "warehouse",
  entityLabel: "Stock Location",
  columns: warehouseColumns,
  getAll: getWarehouses,
  create: createWarehouse,
  update: updateWarehouse,
  checkEditable: checkWarehouseEditable,
  FormComponent: WarehouseForm,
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

export default function WarehousePage() {
  return <CreationListPage<Warehouse> config={config} />;
}

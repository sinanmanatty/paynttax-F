import CreationListPage from "../../components/creation/CreationListPage";
import VehicleForm from "../../components/creation/VehicleForm";
import { vehicleColumns } from "../../components/creation/vehicleColumns";
import {
  getVehicles,
  createVehicle,
  updateVehicle,
  checkVehicleEditable,
} from "../../services/creations/vehicleService";
import type { Vehicle } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Vehicle> = {
  breadcrumbType: "vehicle",
  entityLabel: "Vehicle",
  importEntity: "vehicle",
  columns: vehicleColumns,
  getAll: getVehicles,
  create: createVehicle,
  update: updateVehicle,
  checkEditable: checkVehicleEditable,
  FormComponent: VehicleForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    number: f?.number || "",
    driver: f?.driver || "",
    employee: f?.employee || "",
    series: f?.series || "",
    rto: f?.rto || "",
    additional_info: f?.additional_info || "",
  }),
};

export default function VehiclePage() {
  return <CreationListPage<Vehicle> config={config} />;
}

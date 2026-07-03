import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import FloorForm from "../../../components/creation/kotMasters/FloorForm";
import { floorColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getFloors,
  createFloor,
  updateFloor,
  checkFloorEditable,
} from "../../../services/creations/kotMasterService";
import type { Floor } from "../../../types/kotMasterTypes";

export default function FloorPage() {
  return (
    <KotMasterListPage<Floor>
      breadcrumbType="floor"
      entityLabel="Floor"
      columns={floorColumns}
      getAll={getFloors}
      create={createFloor}
      update={updateFloor}
      checkEditable={checkFloorEditable}
      FormComponent={FloorForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
      })}
    />
  );
}

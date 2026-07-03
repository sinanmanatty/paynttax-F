import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import ChairForm from "../../../components/creation/kotMasters/ChairForm";
import { chairColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getChairs,
  createChair,
  updateChair,
  checkChairEditable,
} from "../../../services/creations/kotMasterService";
import type { Chair } from "../../../types/kotMasterTypes";

export default function ChairPage() {
  return (
    <KotMasterListPage<Chair>
      breadcrumbType="chair"
      entityLabel="Chair"
      columns={chairColumns}
      getAll={getChairs}
      create={createChair}
      update={updateChair}
      checkEditable={checkChairEditable}
      FormComponent={ChairForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        floor_id: f?.floor_id ? Number(f.floor_id) : null,
        section_id: f?.section_id ? Number(f.section_id) : null,
        table_id: f?.table_id ? Number(f.table_id) : null,
      })}
    />
  );
}

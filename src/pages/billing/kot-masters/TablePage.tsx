import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import TableForm from "../../../components/creation/kotMasters/TableForm";
import { tableColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getTables,
  createTable,
  updateTable,
  checkTableEditable,
} from "../../../services/creations/kotMasterService";
import type { DiningTable } from "../../../types/kotMasterTypes";

export default function TablePage() {
  return (
    <KotMasterListPage<DiningTable>
      breadcrumbType="table"
      entityLabel="Table"
      columns={tableColumns}
      getAll={getTables}
      create={createTable}
      update={updateTable}
      checkEditable={checkTableEditable}
      FormComponent={TableForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        floor_id: f?.floor_id ? Number(f.floor_id) : null,
        section_id: f?.section_id ? Number(f.section_id) : null,
        number_of_chairs: Number(f?.number_of_chairs || 0),
      })}
    />
  );
}

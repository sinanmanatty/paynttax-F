import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import KitchenForm from "../../../components/creation/kotMasters/KitchenForm";
import { kitchenColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getKitchens,
  createKitchen,
  updateKitchen,
  checkKitchenEditable,
} from "../../../services/creations/kotMasterService";
import type { Kitchen } from "../../../types/kotMasterTypes";

export default function KitchenPage() {
  return (
    <KotMasterListPage<Kitchen>
      breadcrumbType="kitchen"
      entityLabel="Kitchen"
      columns={kitchenColumns}
      getAll={getKitchens}
      create={createKitchen}
      update={updateKitchen}
      checkEditable={checkKitchenEditable}
      FormComponent={KitchenForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        category: f?.category || "",
        printer_name: f?.printer_name || "",
        printer_address: f?.printer_address || "",
        order_type_id: f?.order_type_id ? Number(f.order_type_id) : null,
      })}
    />
  );
}

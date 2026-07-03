import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import PreparationMessageForm from "../../../components/creation/kotMasters/PreparationMessageForm";
import { preparationMessageColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getPreparationMessages,
  createPreparationMessage,
  updatePreparationMessage,
  checkPreparationMessageEditable,
} from "../../../services/creations/kotMasterService";
import type { PreparationMessage } from "../../../types/kotMasterTypes";

export default function PreparationMessagePage() {
  return (
    <KotMasterListPage<PreparationMessage>
      breadcrumbType="preparation-message"
      entityLabel="Preparation Message"
      columns={preparationMessageColumns}
      getAll={getPreparationMessages}
      create={createPreparationMessage}
      update={updatePreparationMessage}
      checkEditable={checkPreparationMessageEditable}
      FormComponent={PreparationMessageForm}
      buildPayload={(f) => ({
        message: f?.message || "",
      })}
    />
  );
}

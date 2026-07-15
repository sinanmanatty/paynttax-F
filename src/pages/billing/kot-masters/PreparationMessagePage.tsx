import KotMasterListPage from "../../../components/Billing/kotMasters/KotMasterListPage";
import PreparationMessageForm from "../../../components/Billing/kotMasters/PreparationMessageForm";
import { preparationMessageColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getPreparationMessages,
  createPreparationMessage,
  updatePreparationMessage,
  checkPreparationMessageEditable,
  deletePreparationMessage,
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
      remove={deletePreparationMessage}
      FormComponent={PreparationMessageForm}
      buildPayload={(f) => ({
        message: f?.message || "",
      })}
      headerActions="createOnly"
      showFilters={false}
      emptyStateVariant="illustration"
      emptyStateHeightClassName="min-h-[390px]"
    />
  );
}

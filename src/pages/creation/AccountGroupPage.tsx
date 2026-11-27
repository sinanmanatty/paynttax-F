import CreationListPage from "../../components/creation/CreationListPage";
import AccountGroupForm from "../../components/creation/AccountGroupForm";
import { accountGroupColumns } from "../../components/creation/accountGroupColumns";
import {
  getAccountGroups,
  createAccountGroup,
  updateAccountGroup,
  checkAccountGroupEditable,
} from "../../services/creations/accountGroupService";
import type { AccountGroup } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<AccountGroup> = {
  breadcrumbType: "account_group",
  entityLabel: "Account Group",
  columns: accountGroupColumns,
  getAll: getAccountGroups,
  create: createAccountGroup,
  update: updateAccountGroup,
  checkEditable: checkAccountGroupEditable,
  FormComponent: AccountGroupForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    parent: f?.parent || "",
    account_type: f?.account_type || "",
    is_default: f?.is_default ?? false,
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Account Group Name is required.";
    if (!f?.account_type?.trim()) return "Account Type is required.";
    return null;
  },
};

export default function AccountGroupPage() {
  return <CreationListPage<AccountGroup> config={config} />;
}

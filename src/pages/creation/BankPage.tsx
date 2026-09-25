import CreationListPage from "../../components/creation/CreationListPage";
import BankForm from "../../components/creation/BankForm";
import { bankColumns } from "../../components/creation/bankColumns";
import {
  getBanks,
  createBank,
  updateBank,
  checkBankEditable,
} from "../../services/creations/bankService";
import type { Bank } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import { getResponseList } from "../../utils/apiResponse";

const normalizeBank = (bank: any): Bank => ({
  ...bank,
  id: bank?.id ?? bank?._id ?? bank?.bank_id,
});

const config: CreationListPageConfig<Bank> = {
  breadcrumbType: "bank",
  entityLabel: "Bank",
  importEntity: "bank",
  columns: bankColumns,
  getAll: getBanks,
  create: createBank,
  update: updateBank,
  checkEditable: checkBankEditable,
  processResponse: (res) => getResponseList<any>(res).map(normalizeBank),
  FormComponent: BankForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    account_number: f?.account_number || "",
    account_name: f?.account_name || "",
    iban: f?.iban || "",
    swift: f?.swift || "",
    branch_name: f?.branch_name || "",
    branch_address: f?.branch_address || "",
    is_primary: f?.is_primary ?? false,
    is_default: f?.is_default ?? false,
  }),
  // QA-015: no client-side check meant a blank/whitespace name always
  // reached the backend. Same pattern as CategoryPage/UnitPage/BranchPage.
  validate: (f) => {
    if (!f?.name?.trim()) return "Bank Name is required.";
    return null;
  },
};

export default function BankPage() {
  return <CreationListPage<Bank> config={config} />;
}

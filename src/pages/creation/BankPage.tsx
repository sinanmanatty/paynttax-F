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

function BankExpandedDetails({ bank }: { bank: Bank }) {
  const details = [
    { label: "Bank Name", value: bank.name },
    { label: "Bank Local Name", value: bank.local_name },
    { label: "Account Number", value: bank.account_number },
    { label: "Account Name", value: bank.account_name },
    { label: "IBAN Code", value: bank.iban },
    { label: "SWIFT Code", value: bank.swift },
    { label: "Branch Name", value: bank.branch_name },
    { label: "Branch Address", value: bank.branch_address },
    { label: "Primary Account", value: bank.is_primary ? "Yes" : "No" },
    { label: "Default in Invoice Print", value: bank.is_default ? "Yes" : "No" },
  ];

  return (
    <div className="mx-auto w-[94%] max-w-[1550px] space-y-4 py-2 text-xs">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-[#0d254b]">Bank Details</h3>
        <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 rounded-md border border-slate-300 px-5 py-3 sm:grid-cols-2 xl:grid-cols-3">
          {details.map(({ label, value }) => (
            <div
              key={label}
              className="grid min-w-0 grid-cols-[132px_minmax(0,1fr)] items-baseline gap-3 leading-5"
            >
              <p className="truncate font-semibold text-[#0d254b]">{label}</p>
              <p className="break-words text-slate-600">{value || "-"}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const config: CreationListPageConfig<Bank> = {
  breadcrumbType: "bank",
  entityLabel: "Bank",
  importEntity: "bank",
  columns: bankColumns,
  expandable: true,
  renderExpanded: (bank) => <BankExpandedDetails bank={bank} />,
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
    ...(f?.ledger_id ? { ledger_id: Number(f.ledger_id) } : {}),
    ...(f?.opening_balance !== undefined ? { opening_balance: Number(f.opening_balance) || 0 } : {}),
    ...(f?.opening_type ? { opening_type: f.opening_type } : {}),
  }),
  // QA-015: no client-side check meant a blank/whitespace name always
  // reached the backend. Same pattern as CategoryPage/UnitPage/BranchPage.
  validate: (f) => {
    if (!f?.name?.trim()) return "Bank Name is required.";
    if (!f?.account_number?.trim()) return "Account Number is required.";
    return null;
  },
};

export default function BankPage() {
  return <CreationListPage<Bank> config={config} />;
}

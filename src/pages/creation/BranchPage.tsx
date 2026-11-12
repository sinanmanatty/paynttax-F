import CreationListPage from "../../components/creation/CreationListPage";
import BranchForm from "../../components/creation/BranchForm";
import { branchColumns } from "../../components/creation/branchColumns";
import { getAllBranches, createBranch, updateBranch } from "../../services/creations/branchService";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import type { Branch } from "../../types/creationTable";
import { getResponseList } from "../../utils/apiResponse";
import { taxRegistrationLabel } from "../../utils/taxLabels";
import { getTenantCountry } from "../../utils/tenant";
const config: CreationListPageConfig<Branch> = {
  breadcrumbType: "branch",
  entityLabel: "Branch",
  columns: branchColumns,
  getAll: getAllBranches,
  create: createBranch,
  update: updateBranch,
  FormComponent: BranchForm,
  printColumns: [
    { key: "name", label: "Branch Name" },
    { key: "code", label: "Branch Code" },
    { key: "type", label: "Branch Type" },
    { key: "city", label: "City" },
    { key: "country", label: "Country" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
    { key: "status", label: "Status" },
  ],
  processResponse: (res) =>
    getResponseList<any>(res).map((branch: any) => ({
      ...branch,
      info: [
        { label: "Branch Name", value: branch.name },
        { label: "Branch Code", value: branch.code },
        { label: "Branch Type", value: branch.type },
        { label: "Description", value: branch.description },
        { label: "Address", value: branch.address },
        { label: "City", value: branch.city },
        { label: "State", value: branch.state },
        { label: "Country", value: branch.country },
        { label: "Zip Code", value: branch.zip },
        { label: "Contact Person", value: branch.contact_person },
        { label: "Phone", value: branch.phone },
        { label: "Email", value: branch.email },
        { label: "Status", value: branch.status },
        { label: "Created By", value: branch.created_by_admin },
        { label: "Created At", value: branch.created_at },
        { label: "PO Box", value: branch.po_box },
        { label: taxRegistrationLabel(branch.country || getTenantCountry()), value: branch.trn },
      ],
    })),
  buildPayload: (f) => ({
    name: f?.name || "",
    code: f?.code || "",
    type: f?.type || "",
    description: f?.description || "",
    address: f?.address || "",
    city: f?.city || "",
    state: f?.state || "",
    country: f?.country || "",
    zip: f?.zip || "",
    contact_person: f?.contact_person || "",
    phone: f?.phone || "",
    status: f?.status || "Active",
    email: f?.email || "",
    po_box: f?.po_box || "",
    trn: f?.trn || "",
    logo: f?.logo,
    warehouse_id: f?.warehouse_id,
  }),
  validate: (f) => {
    if (!f?.warehouse_id) return "Select an active warehouse.";
    if (!f?.name?.trim()) return "Branch Name is required.";
    if (!f?.code?.trim()) return "Branch Code is required.";
    if (!f?.type?.trim()) return "Branch Type is required.";
    return null;
  },
};

export default function BranchPage() {
  return <CreationListPage<Branch> config={config} />;
}

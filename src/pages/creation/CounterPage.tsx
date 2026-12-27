import CreationListPage from "../../components/creation/CreationListPage";
import CounterForm from "../../components/creation/CounterForm";
import { counterColumns } from "../../components/creation/counterColumns";
import {
  getCounters,
  createCounter,
  updateCounter,
  checkCounterEditable,
} from "../../services/creations/counterService";
import type { Counter } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Counter> = {
  breadcrumbType: "counter",
  entityLabel: "Counter",
  columns: counterColumns,
  getAll: getCounters,
  create: createCounter,
  update: updateCounter,
  checkEditable: checkCounterEditable,
  FormComponent: CounterForm,
  buildPayload: (f) => ({
    name: (f?.name || "").trim(),
    code: (f?.code || "").trim().toUpperCase(),
    branch_id: f?.branch_id ? Number(f.branch_id) : null,
    is_active: f?.is_active ?? true,
    local_name: f?.local_name || "",
    display_order: f?.display_order ?? 1,
  }),
  validate: (f) => {
    if (!(f?.name || "").trim()) return "Enter the counter name";
    if (!(f?.code || "").trim()) return "Enter a short code for the counter, for example C1";
    return null;
  },
};

export default function CounterPage() {
  return <CreationListPage<Counter> config={config} />;
}

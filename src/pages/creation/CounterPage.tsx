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
    name: f?.name || "",
    local_name: f?.local_name || "",
    display_order: f?.display_order ?? 1,
  }),
};

export default function CounterPage() {
  return <CreationListPage<Counter> config={config} />;
}

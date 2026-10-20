import CreationListPage from "../../components/creation/CreationListPage";
import type { Unit } from "../../types/creationTable";
import { unitPageConfig } from "./creationPageConfigs";

export default function UnitPage() {
  return <CreationListPage<Unit> config={unitPageConfig} />;
}

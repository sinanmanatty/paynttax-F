import CreationListPage from "../../components/creation/CreationListPage";
import type { Category } from "../../types/creationTable";
import { categoryPageConfig } from "./creationPageConfigs";

export default function CategoryPage() {
  return <CreationListPage<Category> config={categoryPageConfig} />;
}

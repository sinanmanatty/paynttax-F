import { useSearchParams } from "react-router-dom";
import CreationListPage from "../../components/creation/CreationListPage";
import { categoryPageConfig, unitPageConfig } from "./creationPageConfigs";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import type { Category, Unit } from "../../types/creationTable";

type Section = "categories" | "units";

export default function UnitsCategoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = useAuthStore((state) => state.permissions);
  const canUseCategories = hasPermission(permissions, "CATEGORY");
  const canUseUnits = hasPermission(permissions, "UNIT");
  const requested = searchParams.get("tab");
  const active: Section =
    requested === "units" && canUseUnits
      ? "units"
      : canUseCategories
        ? "categories"
        : "units";

  const tabs = (
    <div className="border-b border-gray-200 px-4 pt-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Units and Categories">
        {canUseCategories && (
          <button
            type="button"
            role="tab"
            aria-selected={active === "categories"}
            onClick={() => setSearchParams({ tab: "categories" })}
            className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${
              active === "categories"
                ? "bg-[#0146AD] text-white"
                : "border border-b-0 border-gray-300 bg-white text-gray-600 hover:text-[#0146AD]"
            }`}
          >
            Categories
          </button>
        )}
        {canUseUnits && (
          <button
            type="button"
            role="tab"
            aria-selected={active === "units"}
            onClick={() => setSearchParams({ tab: "units" })}
            className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${
              active === "units"
                ? "bg-[#0146AD] text-white"
                : "border border-b-0 border-gray-300 bg-white text-gray-600 hover:text-[#0146AD]"
            }`}
          >
            Units
          </button>
        )}
      </div>
    </div>
  );

  const shared = {
    pageTitle: "Units & Categories",
    breadcrumbLabel: "Units & Categories",
    sectionTabs: tabs,
  };

  if (active === "units") {
    return (
      <CreationListPage<Unit>
        key="units"
        config={{ ...unitPageConfig, ...shared }}
      />
    );
  }

  return (
    <CreationListPage<Category>
      key="categories"
      config={{ ...categoryPageConfig, ...shared }}
    />
  );
}

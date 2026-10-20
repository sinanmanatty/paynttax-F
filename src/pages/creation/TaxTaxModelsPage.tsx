import { useSearchParams } from "react-router-dom";
import TaxModelPage from "./TaxModelPage";
import TaxPage from "./TaxPage";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";

type Section = "tax-models" | "tax";

export default function TaxTaxModelsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = useAuthStore((state) => state.permissions);
  const canUseTaxModels = hasPermission(permissions, "TAX_MASTER");
  const canUseTax = hasPermission(permissions, "TAX_MASTER");
  const requested = searchParams.get("tab");
  const active: Section =
    requested === "tax" && canUseTax
      ? "tax"
      : canUseTaxModels
        ? "tax-models"
        : "tax";

  const tabs = (
    <div className="border-b border-gray-200 px-4 pt-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tax and Tax Models">
        {canUseTaxModels && (
          <button
            type="button"
            role="tab"
            aria-selected={active === "tax-models"}
            onClick={() => setSearchParams({ tab: "tax-models" })}
            className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${
              active === "tax-models"
                ? "bg-[#0146AD] text-white"
                : "border border-b-0 border-gray-300 bg-white text-gray-600 hover:text-[#0146AD]"
            }`}
          >
            Tax Models
          </button>
        )}
        {canUseTax && (
          <button
            type="button"
            role="tab"
            aria-selected={active === "tax"}
            onClick={() => setSearchParams({ tab: "tax" })}
            className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${
              active === "tax"
                ? "bg-[#0146AD] text-white"
                : "border border-b-0 border-gray-300 bg-white text-gray-600 hover:text-[#0146AD]"
            }`}
          >
            Tax
          </button>
        )}
      </div>
    </div>
  );

  const shared = {
    pageTitle: "Tax & Tax Models",
    breadcrumbLabel: "Tax & Tax Models",
    sectionTabs: tabs,
  };

  if (active === "tax") {
    return <TaxPage key="tax" {...shared} />;
  }

  return <TaxModelPage key="tax-models" {...shared} />;
}

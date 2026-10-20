import { useSearchParams } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import OfferCampaignsPage from "./OfferCampaignsPage";
import ComboBuilderPage from "./ComboBuilderPage";

type Section = "offers" | "combos";

export default function OffersCombosPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const permissions = useAuthStore((state) => state.permissions);
  const canUseOffers = hasPermission(permissions, "OFFER");
  const canUseCombos = hasPermission(permissions, "BUNDLE");
  const requested = searchParams.get("tab");
  const active: Section =
    requested === "combos" && canUseCombos ? "combos" : canUseOffers ? "offers" : "combos";

  const tabs = (
    <div className="border-b border-gray-200 px-4 pt-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Offers and Combos">
        {canUseOffers && (
          <button type="button" role="tab" aria-selected={active === "offers"}
            onClick={() => setSearchParams({ tab: "offers" })}
            className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${active === "offers" ? "bg-[#0146AD] text-white" : "border border-b-0 border-gray-300 bg-white text-gray-600 hover:text-[#0146AD]"}`}>
            Offers
          </button>
        )}
        {canUseCombos && (
          <button type="button" role="tab" aria-selected={active === "combos"}
            onClick={() => setSearchParams({ tab: "combos" })}
            className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${active === "combos" ? "bg-[#0146AD] text-white" : "border border-b-0 border-gray-300 bg-white text-gray-600 hover:text-[#0146AD]"}`}>
            Combos
          </button>
        )}
      </div>
    </div>
  );

  return active === "combos"
    ? <ComboBuilderPage sectionTabs={tabs} />
    : <OfferCampaignsPage sectionTabs={tabs} />;
}

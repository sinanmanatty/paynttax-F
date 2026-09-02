// Single "POS" entry point. Business category (set on the Admin -- see
// [[project_role_categorization_pos_kot_rebuild]]) decides which screen a
// tenant gets: Restaurant/Cafe outlets get the new table/token + KOT +
// billing screen, everyone else (Grocery/Supermarket/Pharmacy/etc, and
// any legacy admin with no category set yet) keeps the original walk-in
// retail POS untouched. One nav item, one URL (/billing/pos) -- no
// duplicate menu entries.
import { useAuthStore } from "../../store/authStore";
import POSPage from "./pos";
import RestaurantCafePOS from "./RestaurantCafePOS";

export default function POSEntry() {
  const businessCategory = useAuthStore((s) => s.businessCategory);
  if (businessCategory === "RESTAURANT" || businessCategory === "CAFE") {
    return <RestaurantCafePOS />;
  }
  return <POSPage />;
}

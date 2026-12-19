import { useEffect, type Dispatch, type SetStateAction } from "react";
import toast from "react-hot-toast";
import { getProducts } from "../../services/creations/productService";
import {
  getRestaurantCatalog,
  getRestaurantMenuConfig,
  getRestaurantFavorites,
  getRestaurantPopular,
  getMenuSections,
} from "../../services/billing/restaurantMenuService";
import { getCategories } from "../../services/creations/categoryService";
import { getAllCustomers } from "../../services/creations/customerService";
import { getEmployees } from "../../services/creations/employeeService";
import { getKitchens } from "../../services/creations/kotMasterService";
import { getPosSettings } from "../../services/creations/posSettingsService";
import { getBanks } from "../../services/creations/bankService";
import { getPaymentModes } from "../../services/creations/paymentModeService";
import { getAllBundles } from "../../services/inventory/bundleService";
import { loadRestaurantCatalogSafe } from "./restaurantMenuEligibility";
import { normalizeProduct } from "./restaurantProducts";
import { registerMarginProducts } from "../../utils/marginPreview";
import { extractRows, getCategoryName } from "../../utils/catalogRows";
import { toKitchenMode } from "../../utils/kitchenMode";
import { PACKAGING_FEE_RATE, DELIVERY_FEE_RATE } from "../../config/posFees";

type Setter = Dispatch<SetStateAction<any>>;

export interface RestaurantScreenDataDeps {
  loadTables: () => unknown;
  loadOrderTypes: () => unknown;
  setMenuCuration: Setter;
  setProducts: Setter;
  setCatalogStatus: Setter;
  setMenuSections: Setter;
  setFavorites: Setter;
  setPopularItems: Setter;
  setBundles: Setter;
  setCategories: Setter;
  setKitchens: Setter;
  setChargesV2: Setter;
  setKitchenMode: Setter;
  setPosFeeRates: Setter;
  setEmployees: Setter;
  setCustomers: Setter;
  setBanks: Setter;
  setPayModes: Setter;
}

/** One-time load of everything the Restaurant/Cafe POS screen needs (catalog, masters, settings, banks).
 *  Moved verbatim out of RestaurantCafePOS.tsx; runs once on mount like before. */
export function useRestaurantScreenData(deps: RestaurantScreenDataDeps): void {
  const {
    loadTables, loadOrderTypes, setMenuCuration, setProducts, setCatalogStatus, setMenuSections, setFavorites,
    setPopularItems, setBundles, setCategories, setKitchens, setChargesV2, setKitchenMode, setPosFeeRates,
    setEmployees, setCustomers, setBanks, setPayModes,
  } = deps;
  useEffect(() => {
    // Fail CLOSED when curation is on: a catalog error must not expose
    // the whole ERP product list. Without curation the old fallback stays.
    const catalogPromise = loadRestaurantCatalogSafe<any>({
      getCatalog: getRestaurantCatalog,
      getConfig: getRestaurantMenuConfig,
      getAllProducts: getProducts,
      emptyRows: { data: { data: [] } },
    }).catch((err) => {
      console.error(err);
      return { rows: { data: { data: [] } }, curationEnabled: true, catalogFailed: true };
    });
    void catalogPromise.then((res) => {
      const rows = extractRows(res.rows).map(normalizeProduct);
      setMenuCuration({ enabled: res.curationEnabled, catalogFailed: res.catalogFailed });
      registerMarginProducts(rows);
      setProducts(rows);
      setCatalogStatus(res.catalogFailed ? "error" : "ready");
    });
    // Tables and order types each own their request + status so a slow or
    // failed one shows a loading/error state (never "No tables configured")
    // and never blocks the rest of the screen.
    void loadTables();
    void loadOrderTypes();
    (async () => {
      try {
        const [
          categoriesRes,
          employeesRes,
          customersRes,
          kitchensRes,
          posSettingsRes,
          bundlesRes,
          favoritesRes,
          popularRes,
          sectionsRes,
          menuConfigRes,
        ] = await Promise.all([
          getCategories(),
          getEmployees(),
          getAllCustomers({ direct_only: true }),
          getKitchens(),
          // Isolated fallback -- a POS Settings hiccup shouldn't fail the
          // whole screen load the way a products/tables/etc failure
          // should; posFeeRates just stays at its config/posFees.ts
          // default when this comes back null.
          getPosSettings().catch(() => null),
          getAllBundles().catch(() => null),
          getRestaurantFavorites().catch(() => ({ data: { data: [] } })),
          getRestaurantPopular(12).catch(() => ({ data: { data: [] } })),
          getMenuSections(false).catch(() => ({ data: { data: [] } })),
          getRestaurantMenuConfig().catch(() => null),
        ]);

        // Menu-config may also report curation ON; only ever tighten.
        if (menuConfigRes?.data?.data?.enabled) {
          setMenuCuration((prev: { enabled: boolean; catalogFailed: boolean }) => (prev.enabled ? prev : { ...prev, enabled: true }));
        }
        const catalogLoad = await catalogPromise;
        const loadedProducts = extractRows(catalogLoad.rows).map(normalizeProduct);

        const secRows = sectionsRes?.data?.data ?? sectionsRes?.data ?? [];
        if (Array.isArray(secRows)) {
          setMenuSections(secRows);
        }

        const favRows = favoritesRes?.data?.data ?? favoritesRes?.data ?? [];
        if (Array.isArray(favRows)) {
          setFavorites(favRows);
        }

        const popRows = popularRes?.data?.data ?? popularRes?.data ?? [];
        if (Array.isArray(popRows)) {
          setPopularItems(popRows);
        }

        const bundlesData = extractRows(bundlesRes);
        const activeBundles = (Array.isArray(bundlesData) ? bundlesData : [])
          .filter((b: any) => b.is_active && b.items && b.items.length > 0)
          .map((b: any) => ({
            ...b,
            items: (b.items || []).map((bi: any) => ({
              ...bi,
              product_name:
                bi.product_name ||
                loadedProducts.find((p: any) => p.id === bi.product_id)?.name ||
                `Product #${bi.product_id}`,
            })),
          }));
        setBundles(activeBundles);
        setCategories(
          extractRows(categoriesRes).map((c: any) => ({ id: c.id, name: getCategoryName(c) })),
        );
        setKitchens(extractRows(kitchensRes).map((k: any) => ({ id: k.id, name: k.name })));
        const posSettingsRow = posSettingsRes?.data?.data ?? posSettingsRes?.data;
        if (posSettingsRow) {
          setChargesV2(Boolean(posSettingsRow.charges_v2_enabled));
          setKitchenMode(toKitchenMode(posSettingsRow.kitchen_mode));
          setPosFeeRates({
            packaging_fee: Number(posSettingsRow.packaging_fee ?? PACKAGING_FEE_RATE),
            delivery_fee: Number(posSettingsRow.delivery_fee ?? DELIVERY_FEE_RATE),
          });
        }
        setEmployees(
          extractRows(employeesRes).map((e: any) => ({
            id: e.id,
            name: e.name || e.employee_name || "",
          })),
        );
        // getAllCustomers already unwraps response.data itself (unlike the
        // other services above), so it IS the rows array/object already.
        const customerRows = Array.isArray(customersRes)
          ? customersRes
          : customersRes?.data ?? customersRes?.items ?? [];
        setCustomers(
          customerRows.map((c: any) => ({
            id: c.id,
            name: c.name || c.ledger_name || "Cash Sale",
            phone: c.phone_number || c.phone || undefined,
            address: c.address || c.local_address || undefined,
          })),
        );
      } catch (err) {
        console.error(err);
        toast.error("Failed to load POS data");
      }
    })();

    // Banks are only needed if the cashier picks BANK at Settle Bill --
    // best-effort, separate from the critical POS data load above so a
    // bank-fetch failure never blocks the screen from opening.
    getBanks()
      .then((res) =>
        setBanks(
          extractRows(res).map((b: any) => ({
            id: b.id,
            name: b.name,
            is_primary: !!b.is_primary,
            is_default: !!b.is_default,
          })),
        ),
      )
      .catch(() => setBanks([]));

    getPaymentModes()
      .then((res) =>
        setPayModes(
          extractRows(res)
            .filter((m: any) => m.is_active && m.bank_id && !["CASH", "OTHER"].includes(String(m.mode_type).toUpperCase()))
            .map((m: any) => ({
              id: m.id,
              // The cashier-facing name of the plain "Card" mode is Bank (the money goes into its bank).
              name: String(m.name).trim().toLowerCase() === "card" ? "Bank" : m.name,
              bank_id: m.bank_id,
            })),
        ),
      )
      .catch(() => setPayModes([]));
  }, []);
}

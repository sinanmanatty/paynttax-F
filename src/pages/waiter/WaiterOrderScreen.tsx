// Waiter order screen (/waiter/order) -- reached only via table-grid tap
// (needs {tableId, tableName, activeKotIds} in router state; a direct
// URL hit / refresh with no state bounces back to the grid).
//
// 2026-09-04 mobile/tablet overhaul: the vertical product LIST with tiny
// per-row ADD buttons and a top-of-screen "Already Sent" block (both of
// which ate the screen's most valuable real estate on a phone) are
// replaced with a dense touch grid (whole-card tap = add one) and a
// cart/already-sent surface that moves OFF the top entirely -- a bottom
// sheet on phones, a persistent docked side panel on >=lg tablets/desktop.
// Variant grouping (Chicken Mandi Half/Full collapsed into one tile + a
// size-picker modal) reuses the exact same utils/productVariants.ts +
// VariantPickerModal already proven on the cashier's ProductCatalog.tsx --
// no separate logic invented here.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, ClipboardList, Flame, Minus, Plus, Search, Star, StickyNote, UtensilsCrossed, X } from "lucide-react";
import { getProducts } from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";
import {
  getMenuSections,
  getRestaurantCatalog,
  getRestaurantCombos,
  getRestaurantFavorites,
  getRestaurantMenuConfig,
  getRestaurantPopular,
  type MenuSection,
  type PopularItem,
} from "../../services/billing/restaurantMenuService";
import type { Bundle } from "../../services/inventory/bundleService";
import { eligibleFavoriteIds, eligibleSections, loadRestaurantCatalogSafe } from "../billing/restaurantMenuEligibility";
import { getOrderTypes, createKot, getKotById } from "../../services/creations/kotMasterService";
import { groupProductsByVariant, isVariantGroup, type VariantGroup } from "../../utils/productVariants";
import VariantPickerModal from "../../components/POS/VariantPickerModal";
import AddonPickerModal from "../../components/POS/AddonPickerModal";
import { addonCartProduct, displayIncTaxPrice, offeredAddons, type AddonOffer } from "../../utils/addons";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { currencySign, formatMoney } from "../../utils/currency";
import { addToCart, changeLineQty, productQty, setLineNote, type CartLine } from "./waiterCart";
import { forgetPendingSend, SEND_TIMEOUT_MS, sendOnce } from "./waiterSend";
import { refireBadge, type KotRefire } from "../../utils/kotRefire";

type LocationState = {
  tableId: number;
  tableName: string;
  activeKotIds: number[];
};

// A combo (bundle) added from the Combos tab. Priced by the combo price only; the server expands it into
// its component KOT lines (same as the POS), so only {bundle_id, qty} is sent.
type ComboLine = { key: string; bundle_id: number; name: string; price: number; qty: number; components: string[] };

type SentKotItem = { id: number; product_name: string; qty: number; unit: string; line_status: string };

// Same 3-stage vocabulary as KDSPage.tsx (KOTItem.line_status).
const STATUS_BADGE: Record<string, string> = {
  pending: "bg-slate-200 text-slate-600",
  in_progress: "bg-amber-200 text-amber-800",
  completed: "bg-emerald-200 text-emerald-800",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "PENDING",
  in_progress: "COOKING",
  completed: "READY",
};
type SentKot = { id: number; kot_no: string; items: SentKotItem[]; refires?: KotRefire[] };

const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(data) ? data : [];
};

const getCategoryName = (c: any) => c?.name ?? c?.category_name ?? c?.label ?? "";
const getCategoryId = (p: any) => p?.category_id ?? p?.categoryId ?? p?.category?.id ?? null;

// Same formulas as pos.tsx/ProductCatalog.tsx -- services have nothing for
// a kitchen to prep and are hard-blocked from KOT server-side already, so
// they're filtered out of this catalog entirely rather than shown then
// rejected on Send to KOT.
const isService = (p: any) => String(p.item_type || "product").toLowerCase() === "service";
// Phase 3D -- same guard as src/components/POS/rc/ProductCatalog.tsx's
// isUnitTracked: a serial/IMEI-tracked product has no unit-selection
// step anywhere in the KOT flow and is hard-blocked server-side
// (repository/inventory/productRepository.py::assert_no_unit_tracked_items),
// so it's filtered out of this catalog too, not shown then rejected.
const isUnitTracked = (p: any) => {
  const mode = String(p.tracking_mode || "quantity").toLowerCase();
  return mode === "serial" || mode === "imei";
};
const isStockTracked = (p: any) =>
  p.is_inventory_tracked ?? (!p.is_non_inventory && String(p.item_type || "product").toLowerCase() !== "service");
const isOutOfStock = (p: any) => isStockTracked(p) && (Number(p.stock) || 0) <= 0;

// A variant group is out of stock only when EVERY sibling variant is --
// not a raw stock sum, which would wrongly flag a group containing a
// non-inventory size (always available) as unavailable.
const isGroupOutOfStock = (group: VariantGroup) => group.variants.every((v: any) => isOutOfStock(v));

// Mirrors RestaurantCafePOS.tsx's normalizeProduct -- keeps every raw
// backend field (spread first) so variant_group_key/variant_label/
// variant_sort_order/is_base_variant/image_url/stock all survive, only
// normalizing the handful of fields this screen actually reads directly.
const normalizeProduct = (p: any) => {
  const price =
    Number(
      p.price ??
        p.selling_price_exc_tax ??
        p.selling_price_inc_tax ??
        p.min_selling_rate ??
        p.sales_price ??
        p.sale_price ??
        p.rate ??
        p.mrp ??
        0,
    ) || 0;
  return {
    ...p,
    id: p.id,
    name: p.name ?? p.product_name ?? p.item_name ?? "",
    code: p.code ?? p.product_code ?? "",
    price,
    category_id: getCategoryId(p),
    unit: p.unit_name ?? p.unit ?? "Nos",
    tax_pct: Number(p.sale_tax_percent ?? p.tax_pct ?? p.tax_rate ?? 0) || 0,
    // See RestaurantCafePOS.tsx normalizeProduct -- same stock_qty -> stock
    // mapping, same bug (every tracked product read as out-of-stock).
    stock: p.stock_qty ?? p.stock ?? 0,
  };
};

export default function WaiterOrderScreen() {
  const { playClick } = useUiClickSound();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [orderTypeId, setOrderTypeId] = useState<number | null>(null);
  const [orderTypeName, setOrderTypeName] = useState<string | null>(null);
  const [sentKots, setSentKots] = useState<SentKot[]>([]);

  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [menuSections, setMenuSections] = useState<MenuSection[]>([]);

  // "all" | "favorites" | "popular" | "combos" | "sec-<id>" | <category id>
  const [activeCategoryId, setActiveCategoryId] = useState<number | string>("all");
  const [search, setSearch] = useState("");

  // Draft protection (2026-09-08): unsent cart persisted per-table so a
  // phone tab reload/background/back-button doesn't silently wipe an
  // in-progress order. Keyed by tableId, not a single global key, so two
  // different tables' drafts never collide.
  const draftKey = state?.tableId ? `paynttax_waiter_draft_${state.tableId}` : null;
  const [cart, setCart] = useState<CartLine[]>(() => {
    if (!draftKey) return [];
    try {
      const raw = localStorage.getItem(draftKey);
      return raw ? (JSON.parse(raw) as CartLine[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!draftKey) return;
    try {
      if (cart.length > 0) localStorage.setItem(draftKey, JSON.stringify(cart));
      else localStorage.removeItem(draftKey);
    } catch {
      // storage full/unavailable -- draft just won't persist, cart still works
    }
  }, [cart, draftKey]);

  // Combos live beside the item cart (own draft key, so older item-only drafts still load).
  const comboDraftKey = draftKey ? `${draftKey}_combos` : null;
  const [comboCart, setComboCart] = useState<ComboLine[]>(() => {
    if (!comboDraftKey) return [];
    try {
      const raw = localStorage.getItem(comboDraftKey);
      return raw ? (JSON.parse(raw) as ComboLine[]) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    if (!comboDraftKey) return;
    try {
      if (comboCart.length > 0) localStorage.setItem(comboDraftKey, JSON.stringify(comboCart));
      else localStorage.removeItem(comboDraftKey);
    } catch {
      // best-effort draft only
    }
  }, [comboCart, comboDraftKey]);
  // The waiter emptied the order: the next one is a new order, even with the same dishes.
  useEffect(() => {
    if (draftKey && cart.length === 0 && comboCart.length === 0) forgetPendingSend(localStorage, `${draftKey}_send`);
  }, [cart, comboCart, draftKey]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [noteTarget, setNoteTarget] = useState<{ key: string; name: string } | { product: any } | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [sending, setSending] = useState(false);
  const sendLockRef = useRef(false); // a second tap in the same moment, before the button is redrawn as disabled
  const [pickerGroup, setPickerGroup] = useState<VariantGroup | null>(null);

  // Guard: this screen only makes sense with a table picked from the grid.
  useEffect(() => {
    if (!state?.tableId) {
      navigate("/waiter", { replace: true });
    }
  }, [state, navigate]);

  useEffect(() => {
    (async () => {
      try {
        // Same curated menu as the Restaurant/Cafe POS: the catalog endpoint applies menu curation, and the
        // loader fails closed (never the whole ERP list) when curation is on and the catalog cannot load.
        const [catalog, categoriesRes, orderTypesRes, bundlesRes, favoritesRes, popularRes, sectionsRes] = await Promise.all([
          loadRestaurantCatalogSafe<any>({
            getCatalog: getRestaurantCatalog,
            getConfig: getRestaurantMenuConfig,
            getAllProducts: getProducts,
            emptyRows: { data: { data: [] } },
          }),
          getCategories(),
          getOrderTypes(),
          // Favorites / popular / sections / combos are optional extras: a failure leaves the tab hidden,
          // it never blocks the menu.
          getRestaurantCombos().catch(() => null),
          getRestaurantFavorites().catch(() => null),
          getRestaurantPopular(12).catch(() => null),
          getMenuSections(false).catch(() => null),
        ]);
        const menuProducts = extractRows(catalog.rows).map(normalizeProduct);
        setProducts(menuProducts);
        const rowsOf = (res: any) => {
          const d = res?.data?.data ?? res?.data ?? [];
          return Array.isArray(d) ? d : [];
        };
        setFavorites(rowsOf(favoritesRes));
        setPopularItems(rowsOf(popularRes));
        setMenuSections(rowsOf(sectionsRes));
        setBundles(
          rowsOf(bundlesRes)
            .filter((b: any) => b.is_active && b.items && b.items.length > 0)
            .map((b: any) => ({
              ...b,
              items: (b.items || []).map((bi: any) => ({
                ...bi,
                product_name:
                  bi.product_name || menuProducts.find((p: any) => p.id === bi.product_id)?.name || `Product #${bi.product_id}`,
              })),
            })),
        );
        if (catalog.catalogFailed) toast.error("Could not load the restaurant menu. Check the connection and reload.");
        // Only categories that still have a product on the menu.
        const menuCategoryIds = new Set(menuProducts.map((p: any) => p.category_id));
        setCategories(
          extractRows(categoriesRes)
            .filter((c: any) => menuCategoryIds.has(c.id))
            .map((c: any) => ({ id: c.id, name: getCategoryName(c) })),
        );

        const types = extractRows(orderTypesRes);
        const dineIn = types.find((o: any) => o.order_mode === "Dine In") ?? types[0];
        if (dineIn) {
          setOrderTypeId(dineIn.id);
          setOrderTypeName(dineIn.name);
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load menu");
      }
    })();
  }, []);

  // Already-sent items for this table -- polled every 15s (same interval
  // as KDSPage.tsx) so line_status (pending/in_progress/completed) tracks
  // the kitchen live. Read-only here (per-item status changes go through
  // the kitchen side); lives inside the cart sheet/panel now instead of a
  // block pinned above the menu.
  const loadSentKots = useCallback(() => {
    if (!state?.activeKotIds?.length) {
      setSentKots([]);
      return;
    }
    Promise.allSettled(state.activeKotIds.map((id) => getKotById(id))).then((results) => {
      setSentKots(
        results
          .filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled")
          .map((r) => {
            const k = r.value?.data?.data ?? r.value?.data;
            return {
              id: k.id,
              kot_no: k.kot_no,
              items: (k.items ?? []).map((i: any) => ({
                id: i.id,
                product_name: i.product_name,
                qty: i.qty,
                unit: i.unit,
                line_status: i.line_status,
              })),
              refires: k.refires ?? [],
            };
          }),
      );
      const failed = results.filter((r) => r.status === "rejected");
      if (failed.length) console.error("Some KOTs failed to load:", failed);
    });
  }, [state?.activeKotIds]);

  useEffect(() => {
    loadSentKots();
    const interval = setInterval(loadSentKots, 15000);
    return () => clearInterval(interval);
  }, [loadSentKots]);

  const visibleFavorites = useMemo(() => eligibleFavoriteIds(favorites, products), [favorites, products]);
  const visibleSections = useMemo(
    () => eligibleSections(menuSections, products).filter((s) => s.is_active !== false && s.items_count > 0),
    [menuSections, products],
  );
  const popularProductIds = useMemo(
    () => popularItems.filter((i) => !i.is_bundle && i.product_id).map((i) => Number(i.product_id)),
    [popularItems],
  );
  const popularCombos = useMemo(() => {
    const ids = new Set(popularItems.filter((i) => i.is_bundle && i.bundle_id).map((i) => Number(i.bundle_id)));
    return bundles.filter((b) => ids.has(b.id));
  }, [popularItems, bundles]);

  // Tabs: only the ones that have something to show.
  const specialTabs = useMemo(() => {
    const tabs: { id: string; label: string }[] = [];
    if (visibleFavorites.length > 0) tabs.push({ id: "favorites", label: "Favorites" });
    if (popularProductIds.length > 0 || popularCombos.length > 0) tabs.push({ id: "popular", label: "Popular" });
    if (bundles.length > 0) tabs.push({ id: "combos", label: "Combos" });
    visibleSections.forEach((s) => tabs.push({ id: `sec-${s.id}`, label: s.section_name }));
    return tabs;
  }, [visibleFavorites.length, popularProductIds.length, popularCombos.length, bundles.length, visibleSections]);

  const q = search.trim().toLowerCase();
  // One tab list for both layouts: top chips on phones, left rail from md up.
  const navTabs = useMemo(
    () => [
      { id: "all" as number | string, label: "All" },
      ...specialTabs,
      ...categories.map((c) => ({ id: c.id as number | string, label: c.name })),
    ],
    [specialTabs, categories],
  );

  const tabCombos: Bundle[] = (
    activeCategoryId === "combos" ? bundles : activeCategoryId === "popular" ? popularCombos : []
  ).filter(
    (b) =>
      !q ||
      b.name.toLowerCase().includes(q) ||
      String(b.barcode ?? "").toLowerCase().includes(q) ||
      (b.items || []).some((i) => String(i.product_name ?? "").toLowerCase().includes(q)),
  );

  const filteredProducts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const sellable = products.filter(
      (p) =>
        !isService(p) &&
        !isUnitTracked(p) &&
        (!needle || String(p.name).toLowerCase().includes(needle) || String(p.code ?? "").toLowerCase().includes(needle)),
    );
    if (activeCategoryId === "combos") return [];
    if (activeCategoryId === "favorites") {
      const fav = new Set(visibleFavorites);
      return sellable.filter((p) => fav.has(p.id));
    }
    if (activeCategoryId === "popular") {
      const order = new Map(popularProductIds.map((id, idx) => [id, idx]));
      return sellable.filter((p) => order.has(p.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    if (typeof activeCategoryId === "string" && activeCategoryId.startsWith("sec-")) {
      const sec = visibleSections.find((s) => s.id === Number(activeCategoryId.slice(4)));
      const order = new Map((sec?.product_ids ?? []).map((id, idx) => [id, idx]));
      return sellable.filter((p) => order.has(p.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    return sellable.filter((p) => activeCategoryId === "all" || p.category_id === activeCategoryId);
  }, [products, activeCategoryId, visibleFavorites, popularProductIds, visibleSections, search]);

  // Collapse Half/Full/Quarter siblings sharing a variant_group_key into
  // one tile -- tapping it opens VariantPickerModal instead of adding
  // straight to cart. See utils/productVariants.ts.
  const catalogItems = useMemo(() => groupProductsByVariant(filteredProducts), [filteredProducts]);

  const qtyInCart = (productId: number) => productQty(cart, productId);

  const addOne = (p: any, note?: string) => setCart((prev) => addToCart(prev, p, note));

  // Paid add-ons: 1 tap adds the dish directly; waiters open add-ons from the cart line's "+ Add-ons" button.
  const [addonDish, setAddonDish] = useState<{ product: any; offers: AddonOffer[] } | null>(null);
  const tapAdd = (p: any) => {
    addOne(p);
  };
  const hasAddonsForProduct = (productId: number) => {
    const p = products.find((item) => Number(item.id) === Number(productId));
    return p ? offeredAddons(p, products).length > 0 : false;
  };
  const openAddonsForLine = (line: CartLine) => {
    const p = products.find((item) => Number(item.id) === Number(line.product_id));
    if (!p) return;
    const offers = offeredAddons(p, products);
    if (offers.length > 0) setAddonDish({ product: p, offers });
  };
  const confirmAddons = (chosen: AddonOffer[]) => {
    setAddonDish(null);
    chosen.forEach((a) => addOne(addonCartProduct(a, products)));
  };

  // Note icon on a product tile: adds one more of the dish with its own note. It starts empty and never touches a
  // line already in the cart; an existing note is edited from the cart.
  const openNoteForProduct = (p: any) => {
    setNoteDraft("");
    setNoteTarget({ product: p });
  };

  // Whole-card tap: grouped tile opens the size picker, a plain product
  // adds one directly. No separate "ADD" button anywhere on the grid.
  const handleTileTap = (item: any) => {
    if (isVariantGroup(item)) {
      setPickerGroup(item);
    } else if (!isOutOfStock(item)) {
      tapAdd(item);
    }
  };

  const changeQty = (key: string, delta: number) => setCart((prev) => changeLineQty(prev, key, delta));

  const removeLine = (key: string) => setCart((prev) => prev.filter((l) => l.key !== key));

  const addCombo = (b: Bundle) => {
    setComboCart((prev) => {
      const existing = prev.find((c) => c.bundle_id === b.id);
      if (existing) return prev.map((c) => (c.bundle_id === b.id ? { ...c, qty: c.qty + 1 } : c));
      return [
        ...prev,
        {
          key: `combo-${b.id}-${Date.now()}`,
          bundle_id: b.id,
          name: b.name,
          price: Number(b.price) || 0,
          qty: 1,
          components: (b.items || []).map((i) => `${i.qty}× ${i.product_name ?? `Product #${i.product_id}`}`),
        },
      ];
    });
  };
  const changeComboQty = (bundleId: number, delta: number) =>
    setComboCart((prev) => prev.map((c) => (c.bundle_id === bundleId ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0));
  const removeCombo = (key: string) => setComboCart((prev) => prev.filter((c) => c.key !== key));
  const comboQtyInCart = (bundleId: number) => comboCart.find((c) => c.bundle_id === bundleId)?.qty ?? 0;

  const hasNewLines = cart.length > 0 || comboCart.length > 0;
  const cartCount = cart.reduce((sum, l) => sum + l.qty, 0) + comboCart.reduce((sum, c) => sum + c.qty, 0);
  const cartTotal =
    cart.reduce((sum, l) => sum + l.qty * l.rate * (1 + l.tax_pct / 100), 0) +
    comboCart.reduce((sum, c) => sum + c.qty * c.price, 0);

  const openNote = (key: string) => {
    const line = cart.find((l) => l.key === key);
    setNoteDraft(line?.specification ?? "");
    const name = line?.product_name ?? "Item";
    setNoteTarget({ key, name: line && line.qty > 1 ? `${name} (all ${line.qty})` : name });
  };
  const saveNote = () => {
    if (!noteTarget) return;
    if ("key" in noteTarget) {
      setCart((prev) => setLineNote(prev, noteTarget.key, noteDraft));
    } else {
      addOne(noteTarget.product, noteDraft);
    }
    setNoteTarget(null);
  };

  const handleSendToKot = useCallback(async () => {
    if (!state?.tableId || !draftKey || (cart.length === 0 && comboCart.length === 0) || sendLockRef.current) return;
    sendLockRef.current = true;
    setSending(true);
    try {
      const payload = {
        table_id: state.tableId,
        table_name: state.tableName,
        order_type_id: orderTypeId ?? undefined,
        order_type_name: orderTypeName ?? undefined,
        items: cart.map((l) => ({
          product_id: l.product_id,
          product_name: l.product_name,
          product_code: l.product_code,
          qty: l.qty,
          unit: l.unit,
          rate: l.rate,
          tax_pct: l.tax_pct,
          specification: l.specification || undefined,
        })),
        combos: comboCart.map((c) => ({ bundle_id: c.bundle_id, qty: c.qty })),
      };
      const order = {
        items: cart.map((l) => [l.product_id, l.qty, l.specification || ""]),
        combos: payload.combos,
      };
      await sendOnce(localStorage, `${draftKey}_send`, order, payload, (body) => createKot(body, SEND_TIMEOUT_MS));
      toast.success("Sent to kitchen");
      if (draftKey) {
        try {
          localStorage.removeItem(draftKey);
          if (comboDraftKey) localStorage.removeItem(comboDraftKey);
        } catch {
          // best-effort cleanup only
        }
      }
      navigate("/waiter");
    } catch (err: any) {
      console.error(err);
      const detail = err?.response?.data?.detail;
      toast.error((typeof detail === "string" && detail) || (!err?.response && err?.message) || "Failed to send KOT",
                  { duration: 8000 });
    } finally {
      sendLockRef.current = false;
      setSending(false);
    }
  }, [state, cart, comboCart, draftKey, comboDraftKey, orderTypeId, orderTypeName, navigate]);

  if (!state?.tableId) return null;

  const hasSheetContent = hasNewLines || sentKots.length > 0;

  return (
    // lg+ splits into [menu][docked cart panel] side by side; below that
    // the cart lives in a bottom sheet that overlays the menu instead of
    // taking a column, since a phone/portrait-tablet has no width to spare.
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F1F3F6] md:flex-row" onClickCapture={playClick}>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-20 flex items-center gap-3 bg-[#0D47A1] px-3 py-3 text-white shadow lg:px-4 lg:py-3.5">
          <button type="button" onClick={() => navigate("/waiter")} className="rounded-full p-1 hover:bg-white/15">
            <ArrowLeft size={20} />
          </button>
          <span className="text-base font-extrabold lg:text-xl">{state.tableName}</span>
        </header>

        {/* Menu: category rail on the left at every width (narrow on phones), search + an equal-size
            tile grid (2 per row on phones) on the right. */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
        <nav
          aria-label="Menu categories"
          className="flex w-24 shrink-0 flex-col gap-1 overflow-y-auto border-e border-slate-200 bg-white p-1.5 sm:w-32 md:w-36 md:p-2 lg:w-[216px] lg:p-3"
        >
          {navTabs.map((t) => (
            <button
              key={String(t.id)}
              type="button"
              onClick={() => setActiveCategoryId(t.id)}
              className={`flex min-h-11 items-center gap-1.5 rounded-lg px-2 py-2 text-left text-xs font-bold sm:text-sm md:px-3 lg:min-h-[52px] lg:px-3.5 lg:text-[17px] ${
                activeCategoryId === t.id ? "bg-[#0D47A1] text-white" : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {t.id === "favorites" && <Star size={14} className={`shrink-0 ${activeCategoryId === t.id ? "fill-white" : "fill-amber-400 text-amber-500"}`} />}
              {t.id === "popular" && <Flame size={14} className={`shrink-0 ${activeCategoryId === t.id ? "" : "text-rose-500"}`} />}
              {t.id === "combos" && <UtensilsCrossed size={14} className={`shrink-0 ${activeCategoryId === t.id ? "" : "text-orange-500"}`} />}
              <span className="line-clamp-2 min-w-0 break-words">{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 bg-[#F1F3F6] px-2 py-2 sm:px-3 lg:px-4 lg:py-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeCategoryId === "combos" ? "Search combos…" : "Search items…"}
              className="h-11 w-full rounded-full border border-slate-200 bg-white pl-9 pr-9 text-sm lg:h-12 lg:text-[15px] text-slate-900 outline-none focus:border-[#0D47A1]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Tile grid: every tile is the same fixed-height rectangle, 2 per row (3-4 on wide screens). The whole
            tile is the tap target; the note icon is its own button. */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto px-2 pb-3 sm:px-3 lg:px-4 ${
            hasSheetContent ? "pb-28 md:pb-3" : ""
          }`}
        >
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-3 lg:gap-3 xl:grid-cols-4 2xl:grid-cols-6">
            {tabCombos.map((combo) => {
              const comboQty = comboQtyInCart(combo.id);
              return (
                <div
                  key={`combo-${combo.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => addCombo(combo)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") addCombo(combo);
                  }}
                  className="relative flex h-[132px] lg:h-[158px] cursor-pointer flex-col justify-between gap-1 overflow-hidden rounded-xl border border-orange-200 bg-white p-2.5 text-left shadow-sm transition active:scale-95"
                >
                  {comboQty > 0 && (
                    <span className="absolute end-1.5 top-1.5 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#2E7D32] px-1.5 text-xs font-extrabold text-white shadow">
                      {comboQty}
                    </span>
                  )}
                  <div className="min-h-0">
                    <p className="line-clamp-2 pe-6 text-[13px] font-bold leading-tight lg:text-[15.5px] text-slate-900">{combo.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 lg:text-[13px]">
                      {(combo.items || []).map((i) => `${i.qty}\u00d7 ${i.product_name ?? ""}`).join(", ")}
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-emerald-600 lg:text-[17px]">
                    {currencySign()}{formatMoney(Number(combo.price) || 0)}
                  </p>
                </div>
              );
            })}
            {catalogItems.map((item: any) => {
              const group = isVariantGroup(item) ? (item as VariantGroup) : null;
              const qty = group ? 0 : qtyInCart(item.id);
              const outOfStock = group ? isGroupOutOfStock(group) : isOutOfStock(item);
              const name = group ? group.displayName : item.name || item.product_name || "Item";
              const priceLabel = group ? "From " : "";
              const price = group ? displayIncTaxPrice({ price: group.fromPrice, tax_pct: group.variants[0]?.tax_pct }) : displayIncTaxPrice(item);
              const image = group ? group.variants[0]?.image_url : item.image_url;

              // A plain <div role="button"> (not a <button>): the note icon is its own real button nested inside,
              // and a <button> cannot contain another <button>.
              const hasNote = !group && cart.some((l) => l.product_id === item.id && l.specification);

              return (
                <div
                  key={group ? `group-${group.groupKey}` : item.id}
                  role="button"
                  tabIndex={outOfStock ? -1 : 0}
                  aria-disabled={outOfStock}
                  onClick={() => !outOfStock && handleTileTap(item)}
                  onKeyDown={(e) => {
                    if (!outOfStock && (e.key === "Enter" || e.key === " ")) handleTileTap(item);
                  }}
                  className={`relative flex h-[132px] lg:h-[158px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition active:scale-95 ${
                    outOfStock ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                  }`}
                >
                  {qty > 0 && (
                    <span className="absolute end-1.5 top-1.5 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#2E7D32] px-1.5 text-xs font-extrabold text-white shadow">
                      {qty}
                    </span>
                  )}
                  {/* Narration: attach a note ("no onions") right when picking the item. Own tap target, stops
                      propagation so it never also adds the item. Variant groups skip it (pick a size first; the
                      note is still reachable from the cart afterwards). */}
                  {!group && !outOfStock && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openNoteForProduct(item);
                      }}
                      title="Add one with a note"
                      aria-label={`Add one ${name} with a note`}
                      className={`absolute start-1.5 top-1.5 z-10 flex h-7 w-7 lg:h-[34px] lg:w-[34px] items-center justify-center rounded-full shadow transition active:scale-95 ${
                        hasNote ? "bg-amber-400 text-amber-900" : "bg-white/90 text-slate-500 hover:bg-white"
                      }`}
                    >
                      <StickyNote size={14} />
                    </button>
                  )}
                  {image && (
                    <div className="h-14 w-full shrink-0 bg-slate-100 lg:h-[72px]">
                      <img src={image} alt={name} className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div
                    className={`flex min-h-0 flex-1 flex-col justify-between gap-1 px-2.5 pb-2 ${
                      image || group ? "pt-2" : "pt-9 lg:pt-11"
                    }`}
                  >
                    <p className="line-clamp-2 text-[13px] font-bold leading-tight lg:text-[15.5px] text-slate-900">{name}</p>
                    <div className="flex flex-wrap items-center gap-1">
                      {price > 0 ? (
                        <p className="text-sm font-extrabold text-emerald-600 lg:text-[17px]">
                          {priceLabel}{currencySign()}{formatMoney(price)}
                        </p>
                      ) : (
                        <p className="text-sm font-bold text-amber-600">Price not set</p>
                      )}
                      {outOfStock && (
                        <span className="inline-block rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                          Out of Stock
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {catalogItems.length === 0 && tabCombos.length === 0 && (
              <p className="col-span-full py-10 text-center text-sm text-slate-400">No items in this category.</p>
            )}
          </div>
        </div>

        </div>
        </div>

        {/* Sticky bottom bar (phones/portrait-tablet only, hidden at lg+
            where the docked panel below is always visible) -- FAB-style
            summary that slides the sheet up. Shows even with an empty new
            cart if this table already has sent KOTs, so "Already Sent" is
            still one tap away instead of living permanently on-screen. */}
        {hasSheetContent && (
          <div className="fixed inset-x-0 bottom-0 z-30 md:hidden">
            <button
              type="button"
              onClick={() => setSheetOpen((o) => !o)}
              className={`flex w-full items-center gap-3 border-t border-slate-200 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.12)] ${
                hasNewLines ? "bg-white" : "bg-amber-50"
              }`}
            >
              <ClipboardList size={20} className={hasNewLines ? "text-[#0D47A1]" : "text-amber-600"} />
              <span className="flex-1 text-left">
                {hasNewLines ? (
                  <>
                    <span className="block text-xs text-slate-500">
                      {cartCount} item{cartCount > 1 ? "s" : ""} in this order
                    </span>
                    <span className="block text-base font-extrabold text-[#0D47A1] lg:text-lg">{currencySign()}{formatMoney(cartTotal)}</span>
                  </>
                ) : (
                  <span className="block text-sm font-bold text-amber-800">
                    {sentKots.reduce((n, k) => n + k.items.length, 0)} item(s) already sent to kitchen
                  </span>
                )}
              </span>
              {hasNewLines && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSendToKot();
                  }}
                  role="button"
                  className="flex h-11 items-center rounded-md bg-[#2E7D32] px-5 text-sm font-bold text-white active:scale-95"
                >
                  {sending ? "Sending…" : "SEND TO KOT"}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Cart / Already-Sent surface -- bottom sheet overlay on phones
          (only rendered open), permanently docked side panel from lg up.
          Same content either way: CartSheetContent below. */}
      {(sheetOpen || hasSheetContent) && (
        <>
          {sheetOpen && (
            <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setSheetOpen(false)} />
          )}
          <div
            // Docked from md up (tablet, not just lg desktop) -- Menu keeps
            // flex-1 (the ~65% side), this panel claims a ~35% share
            // (capped so it doesn't balloon on an ultra-wide desktop).
            className={`z-40 flex flex-col bg-white ${
              sheetOpen
                ? "fixed inset-x-0 bottom-0 max-h-[85vh] rounded-t-2xl shadow-[0_-8px_24px_rgba(0,0,0,0.2)]"
                : "hidden"
            } md:static md:flex md:h-full md:w-[35%] md:max-w-sm lg:max-w-md md:max-h-none md:shrink-0 md:rounded-none md:border-s md:border-slate-200 md:shadow-none`}
          >
            <CartSheetContent
              sentKots={sentKots}
              cart={cart}
              comboCart={comboCart}
              onChangeComboQty={changeComboQty}
              onRemoveCombo={removeCombo}
              cartCount={cartCount}
              cartTotal={cartTotal}
              sending={sending}
              onClose={() => setSheetOpen(false)}
              onChangeQty={changeQty}
              onRemoveLine={removeLine}
              onOpenNote={openNote}
              hasAddons={hasAddonsForProduct}
              onOpenAddons={openAddonsForLine}
              onSend={handleSendToKot}
            />
          </div>
        </>
      )}

      {/* Item note popup -- reused for both entry points: the per-line
          icon in the cart sheet (noteTarget carries {key}) and the new
          per-tile icon in the product grid, opened before the item is
          even in the cart (noteTarget carries {product}; saveNote adds it
          with the note attached). */}
      {noteTarget && (
        <div {...backdropDismiss(() => setNoteTarget(null))} className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="w-full max-w-sm rounded-t-xl bg-white p-4 sm:rounded-xl">
            <p className="mb-2 text-sm font-bold">
              {"key" in noteTarget
                ? `Note — ${noteTarget.name}`
                : `Add 1 ${noteTarget.product.name || noteTarget.product.product_name || "Item"} with a note`}
            </p>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {["Cold", "Hot", "No ice", "No sugar", "Less spicy", "Extra spicy", "Takeaway pack"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() =>
                    setNoteDraft((prev) =>
                      prev.trim() ? (prev.toLowerCase().includes(chip.toLowerCase()) ? prev : `${prev.trim()}, ${chip}`) : chip,
                    )
                  }
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {chip}
                </button>
              ))}
            </div>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. no onions, extra spicy"
              className="h-24 w-full rounded-md border border-slate-200 p-2 text-sm outline-none focus:border-[#0D47A1]"
              autoFocus
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setNoteTarget(null)}
                className="h-11 flex-1 rounded-md border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveNote}
                className="h-11 flex-1 rounded-md bg-[#0D47A1] text-sm font-bold text-white"
              >
                {"key" in noteTarget ? "Save" : "Add"}
              </button>
            </div>
          </div>
        </div>
      )}

      <VariantPickerModal
        open={Boolean(pickerGroup)}
        displayName={pickerGroup?.displayName ?? ""}
        variants={pickerGroup?.variants ?? []}
        onSelect={tapAdd}
        onClose={() => setPickerGroup(null)}
      />

      <AddonPickerModal
        open={addonDish !== null}
        dishName={addonDish?.product?.name ?? ""}
        offers={addonDish?.offers ?? []}
        catalog={products}
        addonsOnly
        onConfirm={confirmAddons}
        onClose={() => setAddonDish(null)}
      />
    </div>
  );
}

// Shared body for the bottom sheet (phone) and the docked panel (lg+) --
// same markup either way, only the outer wrapper's positioning differs
// (handled by the caller above).
function CartSheetContent({
  sentKots,
  cart,
  comboCart,
  onChangeComboQty,
  onRemoveCombo,
  cartCount,
  cartTotal,
  sending,
  onClose,
  onChangeQty,
  onRemoveLine,
  onOpenNote,
  hasAddons,
  onOpenAddons,
  onSend,
}: {
  sentKots: SentKot[];
  cart: CartLine[];
  comboCart: ComboLine[];
  onChangeComboQty: (bundleId: number, delta: number) => void;
  onRemoveCombo: (key: string) => void;
  cartCount: number;
  cartTotal: number;
  sending: boolean;
  onClose: () => void;
  onChangeQty: (key: string, delta: number) => void;
  onRemoveLine: (key: string) => void;
  onOpenNote: (key: string) => void;
  hasAddons: (productId: number) => boolean;
  onOpenAddons: (line: CartLine) => void;
  onSend: () => void;
}) {
  return (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <p className="text-sm font-extrabold text-[#081b3f] lg:text-lg">This Order</p>
        <button type="button" onClick={onClose} className="rounded-full p-1 text-slate-400 hover:bg-slate-100 md:hidden">
          <X size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
        {sentKots.length > 0 && (
          <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
            <p className="mb-1.5 text-xs font-bold uppercase text-amber-700">Already Sent</p>
            {sentKots.map((k) => (
              <div key={k.id} className="mb-1.5 last:mb-0">
                <span className="text-xs font-semibold text-amber-900">{k.kot_no}:</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {k.items.map((i) => (
                    <span
                      key={i.id}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-amber-900 shadow-sm"
                    >
                      {i.qty}× {i.product_name}
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          STATUS_BADGE[i.line_status] || "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {STATUS_LABEL[i.line_status] || i.line_status.toUpperCase()}
                      </span>
                      {(() => {
                        const badge = refireBadge(k.refires, i.id);
                        return badge && (
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${badge.ready ? "bg-emerald-200 text-emerald-800" : "bg-orange-200 text-orange-900"}`}>
                            {badge.label}
                          </span>
                        );
                      })()}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {cart.length === 0 && comboCart.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400 lg:text-base">No new items yet -- tap the menu to add some.</p>
        ) : (
          <>
          {comboCart.map((c) => (
            <div key={c.key} className="flex items-center gap-1.5 border-b border-slate-100 py-2.5">
              <button
                type="button"
                onClick={() => onRemoveCombo(c.key)}
                aria-label="Remove combo"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-red-400 hover:bg-red-50 hover:text-red-600"
              >
                <X size={16} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold lg:text-base">{c.name} <span className="text-xs font-bold text-orange-500">COMBO</span></p>
                <p className="truncate text-xs text-slate-500">{c.components.join(", ")}</p>
                <p className="text-xs font-bold text-emerald-700">{currencySign()}{formatMoney((Number(c.price) || 0) * c.qty)}</p>
              </div>
              <button
                type="button"
                onClick={() => onChangeComboQty(c.bundle_id, -1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-slate-100 active:bg-slate-200"
              >
                <Minus size={16} />
              </button>
              <span className="w-6 shrink-0 text-center text-sm font-bold">{c.qty}</span>
              <button
                type="button"
                onClick={() => onChangeComboQty(c.bundle_id, 1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#1565C0] text-white active:bg-[#0d4a8a]"
              >
                <Plus size={16} />
              </button>
            </div>
          ))}
          {cart.map((line) => (
            <div key={line.key} className="flex items-center gap-1.5 border-b border-slate-100 py-2.5">
              {/* 2026-09-08: delete moved to the far left, away from the +
                  button, so a fast tap on + can't fat-finger a delete
                  instead (they used to sit right next to each other). */}
              <button
                type="button"
                onClick={() => onRemoveLine(line.key)}
                aria-label="Remove item"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-red-400 hover:bg-red-50 hover:text-red-600"
              >
                <X size={16} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold lg:text-base">{line.product_name}</p>
                <p className="text-xs font-bold text-emerald-700">
                  {currencySign()}{formatMoney(line.qty * line.rate * (1 + (line.tax_pct || 0) / 100))}
                </p>
                {line.specification && <p className="truncate text-xs text-amber-600">{line.specification}</p>}
                {hasAddons(line.product_id) && (
                  <button
                    type="button"
                    onClick={() => onOpenAddons(line)}
                    className="mt-1 inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#0146AD] hover:bg-blue-100"
                  >
                    <Plus size={11} /> Add-ons
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => onOpenNote(line.key)}
                className="shrink-0 text-slate-400 hover:text-slate-600"
              >
                <StickyNote size={16} />
              </button>
              {/* 44x44 minimum touch target (Apple/Android standard) --
                  was 36x36. */}
              <button
                type="button"
                onClick={() => onChangeQty(line.key, -1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-slate-100 active:bg-slate-200"
              >
                <Minus size={16} />
              </button>
              <span className="w-6 shrink-0 text-center text-sm font-bold">{line.qty}</span>
              <button
                type="button"
                onClick={() => onChangeQty(line.key, 1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#1565C0] text-white active:bg-[#0d4a8a]"
              >
                <Plus size={16} />
              </button>
            </div>
          ))}
          </>
        )}
      </div>

      {(cart.length > 0 || comboCart.length > 0) && (
        <div className="shrink-0 border-t border-slate-200 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs text-slate-500">{cartCount} item{cartCount > 1 ? "s" : ""}</span>
            <span className="text-base font-extrabold text-[#0D47A1] lg:text-lg">{currencySign()}{formatMoney(cartTotal)}</span>
          </div>
          <button
            type="button"
            onClick={onSend}
            disabled={sending}
            className="h-12 w-full rounded-md bg-[#2E7D32] text-sm font-bold lg:h-12 lg:text-base text-white active:scale-95 disabled:opacity-50"
          >
            {sending ? "Sending…" : "SEND TO KOT"}
          </button>
        </div>
      )}
    </>
  );
}

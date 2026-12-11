import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BarChart3,
  History,
  Home,
  LayoutGrid,
  Maximize2,
  Menu,
  Minimize2,
  ShoppingCart,
  Wallet,
  X,
} from "lucide-react";

import RightDrawer from "../../components/common/RightDrawer";
import ItemForm from "../../components/creation/productForm";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import EmployeeCreationDrawer from "../../components/POS/EmployeeCreationDrawer";
import QuickPaymentModal from "../../components/POS/QuickPaymentModal";
import InvoiceHistoryModal from "../../components/POS/InvoiceHistoryModal";
import PrinterTypeDialog from "../../components/print/PrinterTypeDialog";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { usePrintModal } from "../../context/PrintModalContext";
import { usePrintableBanks } from "../../utils/printBankDetails";
import { usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { buildSavedInvoicePrintSnapshot } from "../../utils/savedInvoicePrint";

import POSHeader from "../../components/POS/POSHeader";
import ProductGrid from "../../components/POS/ProductGrid";
import POSSidebar from "../../components/POS/POSSidebar";
import CommonModal from "../../components/POS/CommonModal";

import {
  CustomerModal,
  EmployeeModal,
  HoldInvoiceModal,
  RecallHoldModal,
} from "../../components/POS/modals";
import type { HoldItem } from "../../components/POS/RecallHoldModal";

import POSPaymentPage from "../../components/payment/POSPaymentPage";
import { offerPreviewKey, previewPrice, selectedPreviewRewardLines, setOfferApplied } from "../../services/billing/promotionSelection";
import BatchPickerModal from "../../components/Billing/BatchPickerModal";
import SelectInventoryUnitsModal from "../../components/Billing/SelectInventoryUnitsModal";
import { useAuthStore } from "../../store/authStore";
import { canManageEmployees, canWrite } from "../../utils/permissionAliases";

import {
  getProducts,
  createProduct,
  updateProduct,
  checkProductEditable,
  createProductVariantGroup,
  getProductVariantGroup,
  updateProductVariantGroup,
} from "../../services/creations/productService";
import {
  resolveBatchForSale,
  getBatchByBarcode,
} from "../../services/inventory/batchService";
import { getAllBundles, getBundleByBarcode, type Bundle } from "../../services/inventory/bundleService";
import { COMBOS_CATEGORY_KEY, searchActiveBundles } from "../../services/inventory/bundleCatalog";
import { bundlePriceScale } from "../../services/inventory/bundleCart";
import { getStockReport } from "../../services/inventory/StockService";
import { getCategories } from "../../services/creations/categoryService";
import { getStockLocationPreference } from "../../services/creations/stockLocationService";
import { getEmployeeSelection } from "../../services/creations/employeeService";
import { getAllCustomers } from "../../services/creations/customerService";
import {
  getAllInvoices,
  getInvoiceById,
  getNextInvoiceNo,
  type InvoiceOut,
} from "../../services/billing/invoiceService";
import { todayLocalDate } from "../../utils/localDate";
import { findProductByBarcode } from "../../utils/barcodeMatch";
import { hasPayableItems, isKnownOutOfStock, posStockFor } from "./posCheckoutGuards";
import { useOfflineSync } from "../../offline/useOfflineSync";
import OfflineConflictsModal from "../../components/offline/OfflineConflictsModal";
import TerminalSetupModal from "../../components/offline/TerminalSetupModal";
import { getTerminalId } from "../../offline/offlineBilling";
import { blockEditWhileBrowsing, browsedInvoiceTotal, createBrowseStash, type ActiveSaleSnapshot } from "./posBrowseStash";
import { round4 } from "../../utils/taxCalculation";
import { calcPreviewSalesLine, registerMarginProducts } from "../../utils/marginPreview";
import { useOfferPreviews } from "../../components/hooks/useOfferPreviews";
import { useCartPromotionPreviews } from "../../components/hooks/useCartPromotionPreviews";
import type { OfferPreview } from "../../services/billing/offerResolutionService";
import Select from "../../components/common/Select";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { resolveBatchPrice } from "../../utils/batchPricing";
import { getInventoryFeatures, resolvePrice } from "../../services/inventory/uomV3Service";
import { formatMoney } from "../../utils/currency";
import { currencyDecimals, moneyStep } from "../../utils/money";

const normalizeText = (value: any) =>
  String(value || "")
    .trim()
    .toLowerCase();
const POS_HOLDS_STORAGE_KEY = "paynttax_pos_holds";
const POS_GRID_LAYOUT_STORAGE_KEY = "paynttax_pos_grid_layout";
const todayISO = () => todayLocalDate();
const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

const getCategoryName = (category: any) =>
  category?.name ??
  category?.category_name ??
  category?.label ??
  category?.title ??
  "";

const getCategoryId = (value: any) =>
  value?.category_id ?? value?.categoryId ?? value?.category?.id ?? null;

const isSameCategory = (left: any, right: any) =>
  normalizeText(left) === normalizeText(right);

const normalizeProduct = (product: any) => {
  const price =
    Number(
      product.price ??
        product.selling_price_exc_tax ??
        product.selling_price_inc_tax ??
        product.min_selling_rate ??
        product.max_selling_rate ??
        product.sales_price ??
        product.sale_price ??
        product.rate ??
        product.mrp ??
        product.purchase_cost ??
        0,
    ) || 0;

  return {
    ...product,
    id: product.id,
    name: product.name ?? product.product_name ?? product.item_name ?? "",
    product_name:
      product.product_name ?? product.name ?? product.item_name ?? "",
    product_code: product.product_code ?? product.code ?? "",
    price,
    category_id: getCategoryId(product),
    category:
      product.category_name ??
      product.categoryName ??
      product.category?.name ??
      product.category?.category_name ??
      product.category ??
      "",
    unit: product.unit_name ?? product.unit ?? "Nos",
    // Tax Master first (the product's default sales tax rate is the authoritative one; the stored
    // sale_tax_percent can be stale after a Tax Master rate change).
    tax_pct:
      Number(
        (product.default_sales_tax_id ? product.default_sales_tax_rate : undefined) ??
          product.sale_tax_percent ??
          product.tax_pct ??
          product.tax_rate ??
          product.vat ??
          0,
      ) || 0,
  };
};

export default function POS() {
  const offlineSync = useOfflineSync();
  const [showOfflineConflicts, setShowOfflineConflicts] = useState(false);
  const [showTerminalSetup, setShowTerminalSetup] = useState(false);
  const [terminalId, setTerminalIdState] = useState(() => getTerminalId());
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const canAddEmployee = useAuthStore((state) => canManageEmployees(state.role, state.permissions));
  const canCreateItem = useAuthStore((state) => canWrite(state.role, state.permissions, "ITEM"));
  const canUseSerializedInventory = businessCategory === "HYPERMARKET";
  const navigate = useNavigate();
  const { currencySymbol: tenantCurrency } = usePrintCompanyProfile();

  const [openDrawer, setOpenDrawer] = useState(false);
  // Product Create/Edit drawer -- shared by the header's "Add Item" button
  // and each card's pencil icon (ProductGrid.tsx). Edit used to navigate
  // out to /inventory/add-product; now it opens the exact same
  // create/edit machinery AddProductPage.tsx uses, inline, so the cashier
  // never leaves POS. productFormKey forces ProductForm to remount on
  // each open (mirrors AddProductPage's formKey) so stale field state
  // from a previous open never leaks into the next one.
  const [productDrawerMode, setProductDrawerMode] = useState<"create" | "edit">(
    "create",
  );
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [productFormData, setProductFormData] = useState<any | null>(null);
  const [productFormKey, setProductFormKey] = useState(0);

  // Guards async setState calls (KOT-context load effect, hold-resume
  // refresh) against firing after this component has unmounted — e.g. the
  // cashier navigates away while the fetch is still in flight.
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [products, setProducts] = useState<any[]>([]);
  // null = stock unknown (still loading, or the report failed), see posStockFor.
  const [stockByProductId, setStockByProductId] = useState<Map<number, number> | null>(
    null,
  );
  const [masterCategories, setMasterCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const latestCart = useRef(cart);
  useEffect(() => { latestCart.current = cart; }, [cart]);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [heldInvoices, setHeldInvoices] = useState<HoldItem[]>([]);
  const [, setCartUndoStack] = useState<any[][]>([]);
  const [, setCartRedoStack] = useState<any[][]>([]);

  // Invoice browse mode: Previous/Next + search over saved POS invoices.
  // posInvoices is a lightweight cache (id/invoice_no only, ascending by
  // id) fetched once on mount for Prev/Next stepping and client-side
  // search — mirrors InvoiceHistoryModal's tradeoff (backend /sale list
  // has no search param). browsingInvoiceId null == the normal fresh-cart
  // draft; set == cart currently mirrors that saved invoice, read/copy
  // only (see POSSidebar isBrowsing — Pay/Hold disabled there, POS has no
  // update-invoice path so re-paying would silently duplicate the sale).
  const [posInvoices, setPosInvoices] = useState<InvoiceOut[]>([]);
  const [allRecentInvoices, setAllRecentInvoices] = useState<InvoiceOut[]>([]);
  const [showInvoiceHistory, setShowInvoiceHistory] = useState(false);
  const [reprintTarget, setReprintTarget] = useState<InvoiceOut | null>(null);
  const [browsingInvoiceFull, setBrowsingInvoiceFull] = useState<InvoiceOut | null>(null);
  const { openPrintForm } = usePrintModal();
  const banks = usePrintableBanks();
  const [nextInvoiceNo, setNextInvoiceNo] = useState<string>("");
  const [browsingInvoiceId, setBrowsingInvoiceId] = useState<number | null>(
    null,
  );
  const [browsingInvoiceMeta, setBrowsingInvoiceMeta] = useState<{
    invoice_no: string;
    invoice_date: string;
  } | null>(null);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [invoiceSearch, setInvoiceSearch] = useState("");

  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  // The employee a new bill starts with: the account's last choice, or its only one.
  const [defaultEmployee, setDefaultEmployee] = useState<any>(null);
  const [declinedOfferCampaignIds, setDeclinedOfferCampaignIds] = useState<number[]>([]);
  const [selectedBundleIds, setSelectedBundleIds] = useState<number[]>([]);

  // Display-only Offer Campaigns preview -- see useOfferPreviews.ts.
  // create_invoice always re-resolves every line itself (existing
  // authoritative pricing, unchanged); this only lets the cashier see the
  // same price/cap before Pay.
  const offerPreviews = useOfferPreviews(
    browsingInvoiceId == null ? cart.map((item) => ({ product_id: item.id, qty: item.qty, bundle_id: item.bundle_id, bundle_instance_id: item.bundle_instance_id })) : [],
    selectedCustomer?.id ?? null,
    declinedOfferCampaignIds,
    selectedBundleIds,
  );
  const cartPromotionPreviews = useCartPromotionPreviews(
    browsingInvoiceId == null ? cart.map((item) => ({ product_id: item.id, qty: item.qty, bundle_id: item.bundle_id, bundle_instance_id: item.bundle_instance_id })) : [],
    selectedCustomer?.id ?? null,
    "exclusive",
    declinedOfferCampaignIds,
    selectedBundleIds,
  );
  useEffect(() => {
    if (!cart.length) {
      const timer = setTimeout(() => { setDeclinedOfferCampaignIds([]); setSelectedBundleIds([]); }, 0);
      return () => clearTimeout(timer);
    }
  }, [cart.length]);
  const toggleCartPromotion = (campaignId: number, apply: boolean) => {
    if (blockEdit()) return;
    setDeclinedOfferCampaignIds((ids) => setOfferApplied(ids, campaignId, apply));
    if (campaignId < 0) setSelectedBundleIds((ids) => apply
      ? [...new Set([...ids, -campaignId])] : ids.filter((id) => id !== -campaignId));
  };

  // Customer offer-limit notification (informational only -- backend stays
  // the sole enforcement path). Dedup by product_id + reason so re-renders
  // or an unrelated qty tick on a different line never re-fire the toast.
  const offerLimitToastRef = useRef<Record<number, string>>({});
  useEffect(() => {
    const seen = offerLimitToastRef.current;
    const activeIds = new Set<number>();
    for (const [pidStr, preview] of Object.entries(offerPreviews)) {
      const pid = Number(pidStr);
      if (preview.reason !== "limit_exhausted" && preview.reason !== "partial_limit") continue;
      activeIds.add(pid);
      if (seen[pid] === preview.reason) continue;
      seen[pid] = preview.reason;
      const message =
        preview.message ||
        (preview.reason === "limit_exhausted"
          ? "Offer limit reached for this customer."
          : "Offer limit: remaining quantity will be charged at normal price.");
      toast(message, { icon: preview.reason === "limit_exhausted" ? "⚠️" : "ℹ️" });
    }
    for (const pid of Object.keys(seen)) {
      if (!activeIds.has(Number(pid))) delete seen[Number(pid)];
    }
  }, [offerPreviews]);

  const [showCustomer, setShowCustomer] = useState(false);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [showEmployee, setShowEmployee] = useState(false);
  const [showNewEmployee, setShowNewEmployee] = useState(false);

  const [showHoldInvoice, setShowHoldInvoice] = useState(false);
  const [showRecall, setShowRecall] = useState(false);
  const [editingCartItem, setEditingCartItem] = useState<any | null>(null);

  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [showSalesInfo, setShowSalesInfo] = useState(false);
  const [showQuickPayment, setShowQuickPayment] = useState(false);

  // Stock location is the signed-in user's real preference (loaded below), never a typed label.
  const [salesInfo, setSalesInfo] = useState<SalesInfo>({
    date: todayISO(),
    employee: "Default",
    stockLocation: "",
    stockLocationId: null,
  });

  useEffect(() => {
    let cancelled = false;
    void getStockLocationPreference()
      .then((response) => {
        if (cancelled) return;
        const data = response?.data?.data ?? response?.data;
        const id = Number(data?.stock_location_id);
        setSalesInfo((prev) => ({
          ...prev,
          stockLocationId: Number.isInteger(id) && id > 0 ? id : null,
          stockLocation: Number.isInteger(id) && id > 0 ? String(data?.stock_location_name || "") : "",
        }));
      })
      .catch(() => {
        /* no preference: sale posts without a location, as before */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Saved-invoice browse keeps the cashier's unfinished sale aside and hands
  // it back on New Sale / Next past the newest invoice (see posBrowseStash).
  // activeSaleRef always mirrors the latest render so an async invoice load
  // captures the sale as it is when the load finishes.
  const browseStashRef = useRef(createBrowseStash());
  const activeSaleRef = useRef<ActiveSaleSnapshot>({
    cart,
    customer: selectedCustomer,
    employee: selectedEmployee,
    salesInfo,
    declinedOfferCampaignIds,
    selectedBundleIds,
  });
  activeSaleRef.current = {
    cart,
    customer: selectedCustomer,
    employee: selectedEmployee,
    salesInfo,
    declinedOfferCampaignIds,
    selectedBundleIds,
  };
  // Saved-invoice browse is read-only: refuse every cart / party / offer
  // edit while a saved invoice is mirrored into the cart. Checked against
  // the stash (set/cleared synchronously) so async scan/add paths and
  // listeners can never act on a stale "not browsing" closure.
  const blockEdit = () =>
    blockEditWhileBrowsing(browseStashRef.current, (message) =>
      toast.error(message, { id: "pos-browse-read-only" }),
    );

  const [isFullscreen, setIsFullscreen] = useState(false);

  // Batch resolution for a product awaiting a manual pick (>1 valid batch
  // found) — set by addToCart, resolved by the user picking from
  // BatchPickerModal, which then re-adds the item with batch_id attached.
  const [batchPromptProduct, setBatchPromptProduct] = useState<any | null>(
    null,
  );

  // Phase 3D -- product (fresh tile tap) or existing cart line (tile
  // tapped again, or the cart's own "+") awaiting an InventoryUnit
  // selection. Set by addToCart/updateQty, resolved by the cashier
  // picking in SelectInventoryUnitsModal, which then commits the line
  // via handleUnitSelectionSaved -- see makeLineKey/commitAddToCart above
  // for the same shape this mirrors on the batch side.
  const [unitSelectTarget, setUnitSelectTarget] = useState<any | null>(
    null,
  );

  // Physical barcode scanners type into whatever field has focus, so the
  // "Scan barcode..." input needs to hold focus continuously. Owned here
  // (not in POSHeader) so the click-refocus effect below can reach it.
  const scanInputRef = useRef<HTMLInputElement>(null);

  // Focus the scanner input once on mount so scanning works immediately
  // without the cashier clicking into the field first.
  useEffect(() => {
    scanInputRef.current?.focus();
  }, []);

  // Any modal/drawer that owns its own text input or needs the cashier's
  // undivided attention — while one of these is open, the click-refocus
  // effect below backs off entirely.
  const posOverlayOpen =
    openDrawer ||
    showCustomer ||
    showNewCustomer ||
    showEmployee ||
    showNewEmployee ||
    showHoldInvoice ||
    showRecall ||
    showPaymentPage ||
    showSalesInfo ||
    showQuickPayment ||
    editingCartItem !== null ||
    batchPromptProduct !== null ||
    unitSelectTarget !== null;

  // Re-focus the barcode input after a click on "dead space" (a product
  // tile, empty cart area, category list, etc.) so the scanner stays ready
  // without the cashier clicking back into the field by hand. Scoped on
  // purpose: skipped while the click landed on another text field or an
  // interactive control (so it never fights typing, Pay/Hold clicks, copy
  // -paste, or browser navigation), and skipped entirely while any modal
  // above is open.
  useEffect(() => {
    const INTERACTIVE_TAGS = new Set([
      "INPUT",
      "TEXTAREA",
      "SELECT",
      "BUTTON",
      "A",
    ]);
    const EXCLUDE_SELECTOR =
      'input, textarea, select, button, a, [contenteditable="true"], ' +
      '[role="combobox"], [role="listbox"], [role="dialog"], .modal';
    const isInteractiveElement = (el: Element | null) =>
      !!el &&
      (INTERACTIVE_TAGS.has(el.tagName) || !!el.closest(EXCLUDE_SELECTOR));
    const handleDocumentClick = (e: MouseEvent) => {
      if (posOverlayOpen) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (isInteractiveElement(target)) return;
      // Let the click's own handlers (add-to-cart, etc.) run first, then
      // re-check what actually ended up focused — belt-and-suspenders on
      // top of the target check above, in case focus landed somewhere the
      // click target alone didn't reveal (e.g. a label-linked control).
      window.setTimeout(() => {
        const active = document.activeElement;
        if (active === scanInputRef.current) return;
        if (isInteractiveElement(active)) return;
        scanInputRef.current?.focus();
      }, 0);
    };
    document.addEventListener("click", handleDocumentClick);
    return () => document.removeEventListener("click", handleDocumentClick);
  }, [posOverlayOpen]);

  const [search, setSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [gridLayout, setGridLayout] = useState<"compact" | "normal" | "large">(
    () => {
      try {
        const saved = window.localStorage.getItem(POS_GRID_LAYOUT_STORAGE_KEY);
        if (saved === "compact" || saved === "normal" || saved === "large")
          return saved;
      } catch {
        // localStorage unavailable (privacy mode etc.) -- fall back to default
      }
      return "normal";
    },
  );

  // Persist the cashier's chosen grid layout so it survives Reload/refresh
  // instead of snapping back to "normal" every time.
  useEffect(() => {
    try {
      window.localStorage.setItem(POS_GRID_LAYOUT_STORAGE_KEY, gridLayout);
    } catch {
      // ignore -- this is a nice-to-have, not required for POS to work
    }
  }, [gridLayout]);

  // --- Responsive layout (viewport width only; no business logic here) ---
  // Desktop (>=1200px) keeps the existing fixed-canvas scale-transform
  // layout untouched. Below 1200px this screen switches to a real,
  // breakpoint-driven layout:
  //  - 1024-1199px (tablet landscape): still side-by-side (product grid +
  //    always-visible cart panel), just narrower/denser.
  //  - <1024px (tablet portrait + mobile): product browsing takes full
  //    width, cart collapses into a sticky bar that opens a bottom sheet.
  const [isCompactPOS, setIsCompactPOS] = useState(
    () => window.matchMedia("(max-width: 1199px)").matches,
  );
  const [isStackedPOS, setIsStackedPOS] = useState(
    () => window.matchMedia("(max-width: 1023px)").matches,
  );
  useEffect(() => {
    const compactMedia = window.matchMedia("(max-width: 1199px)");
    const stackedMedia = window.matchMedia("(max-width: 1023px)");
    const updateCompact = () => setIsCompactPOS(compactMedia.matches);
    const updateStacked = () => setIsStackedPOS(stackedMedia.matches);
    compactMedia.addEventListener("change", updateCompact);
    stackedMedia.addEventListener("change", updateStacked);
    return () => {
      compactMedia.removeEventListener("change", updateCompact);
      stackedMedia.removeEventListener("change", updateStacked);
    };
  }, []);
  // Bottom-sheet cart (stacked layout only) + the collapsed actions menu
  // that replaces the vertical POSActionRail when it's too wide to keep
  // permanently on screen.
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [posMenuOpen, setPosMenuOpen] = useState(false);

  const [productsLoading, setProductsLoading] = useState(true);

  const loadPosProducts = () =>
    getProducts()
      .then((res) => {
        const raw = extractRows(res);

        const backendProducts = Array.isArray(raw)
          ? raw
              .map(normalizeProduct)
              .filter((product) => product.id && product.name)
          : [];

        if (backendProducts.length > 0) {
          registerMarginProducts(backendProducts);
          setProducts(backendProducts);
        }
      })
      .catch(() => {
        setProducts([]);
      })
      .finally(() => setProductsLoading(false));

  useEffect(() => {
    loadPosProducts();
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAllBundles().then((response) => {
      if (!cancelled) setBundles(response.data.data);
    }).catch(() => {
      if (!cancelled) toast.error("Combo catalog unavailable. Check connection and BUNDLE permission.");
    });
    return () => { cancelled = true; };
  }, []);

  const handleOpenCreateItem = () => {
    setProductDrawerMode("create");
    setEditingProduct(null);
    setProductFormData(null);
    setProductFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  // Pencil icon on a POS card -- same guard + drawer AddProductPage's row
  // "edit" action uses (checkProductEditable blocks editing a product
  // that's, e.g., already referenced in posted stock movements).
  const handleEditProductFromPOS = async (product: any) => {
    try {
      await checkProductEditable(product.id);
      let editTarget: any = product;
      const groupKey = (product as any).variant_group_key;
      if (groupKey) {
        try {
          const res = await getProductVariantGroup(groupKey);
          const siblings = (res.data?.data || []) as any[];
          if (siblings.length > 0) {
            const baseRow = siblings.find((s) => s.is_base_variant) || product;
            editTarget = { ...baseRow, __variantSiblings: siblings };
          }
        } catch (err) {
          console.error("Failed to load size group", err);
        }
      }
      setProductDrawerMode("edit");
      setEditingProduct(editTarget);
      setProductFormData(null);
      setProductFormKey((key) => key + 1);
      setOpenDrawer(true);
    } catch (error: any) {
      toast.error(
        error?.response?.data?.detail || "This item can't be edited right now",
      );
    }
  };

  const handleProductFormSubmit = async () => {
    if (!productFormData) return;
    try {
      const { variantGroup, ...sharedFields } = productFormData as any;
      if (variantGroup) {
        const payload = { ...sharedFields, variants: variantGroup.variants };
        if (productDrawerMode === "create") {
          await createProductVariantGroup(payload);
          toast.success("Size group created");
        } else {
          if (!variantGroup.variant_group_key) return;
          await updateProductVariantGroup(variantGroup.variant_group_key, payload);
          toast.success("Size group updated");
        }
      } else if (productDrawerMode === "create") {
        await createProduct(productFormData);
        toast.success("Item created");
      } else {
        if (!editingProduct) return;
        await updateProduct(editingProduct.id, productFormData);
        toast.success("Item updated");
      }
      await loadPosProducts();
      setOpenDrawer(false);
      setEditingProduct(null);
      setProductFormData(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to save item");
    }
  };

  const loadStockByLocation = useCallback((locationId?: number | null) => {
    getStockReport(locationId ? Number(locationId) : undefined)
      .then((res) => {
        const raw = extractRows(res);
        const map = new Map<number, number>();
        (Array.isArray(raw) ? raw : []).forEach((row: any) => {
          const pid = Number(row.product_id);
          // UOM v3 S9: stock in non-sellable locations (damaged, expired) is not offered for sale.
          if (pid) map.set(pid, Number(row.sellable_stock ?? row.stock ?? 0));
        });
        setStockByProductId(map);
      })
      .catch(() => setStockByProductId(null));
  }, []);

  useEffect(() => {
    loadStockByLocation(salesInfo.stockLocationId);
  }, [loadStockByLocation, salesInfo.stockLocationId]);

  useEffect(() => {
    getCategories()
      .then((res) => {
        const raw = extractRows(res);

        setMasterCategories(Array.isArray(raw) ? raw : []);
      })
      .catch(() => {
        setMasterCategories([]);
      });
  }, []);

  // Cache of saved POS invoices for Previous/Next browsing + the sidebar
  // search box. Read-only GET, fetched once — Prev/Next/search all work
  // off this local list rather than round-tripping per click.
  useEffect(() => {
    // Backend caps limit at MAX_LIST_LIMIT=200 (get_all_invoices_handler,
    // Query(..., le=200)) -- 500 fails validation with 422.
    getAllInvoices({ limit: 200 })
      .then((res) => {
        const raw = res?.data?.data;
        const list = Array.isArray(raw) ? raw : [];
        setAllRecentInvoices(list);
        // Previous/Next steps through today's invoices -- an older
        // invoice_date sits outside a cashier's current till session.
        const today = todayLocalDate();
        const todays = list.filter(
          (inv: InvoiceOut) => (inv.invoice_date || "").slice(0, 10) === today,
        );
        setPosInvoices(todays.sort((a, b) => a.id - b.id));
      })
      .catch(() => {
        setAllRecentInvoices([]);
        setPosInvoices([]);
      });
  }, []);

  // Live "next invoice no" for the sidebar header when not browsing a
  // saved invoice — same read-only endpoint POSPaymentPage itself calls
  // when the payment drawer opens.
  const refreshNextInvoiceNo = useCallback(() => {
    getNextInvoiceNo()
      .then((res) => {
        // Backend shape is {success, data: {invoice_no}} (see
        // get_next_invoice_no_handler) -- res.data.data.invoice_no should
        // always be a string/number. Guard against anything else (a
        // shape drift, a proxy returning the raw envelope, etc.) so a
        // stray object can never render as the literal text
        // "[object Object]" in the sidebar.
        const nextNo = res?.data?.data?.invoice_no ?? res?.data?.invoice_no;
        if (typeof nextNo === "string" || typeof nextNo === "number") {
          setNextInvoiceNo(String(nextNo));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshNextInvoiceNo();
  }, [refreshNextInvoiceNo]);

  // Only the employees this account may bill as (the server refuses any other),
  // so staff never see colleagues they are not assigned to.
  const loadEmployees = async (): Promise<any[]> => {
    try {
      const res = await getEmployeeSelection();
      const data = res.data?.data ?? {};
      const employeeRows = (Array.isArray(data.employees) ? data.employees : [])
        .map((employee: any) => ({
          ...employee,
          id: employee.id,
          name: employee.name ?? `Employee #${employee.id}`,
        }))
        .filter((employee: any) => employee.id && employee.name);

      setEmployees(employeeRows);
      setDefaultEmployee(
        employeeRows.find((employee: any) => employee.id === data.employee_id) ?? null,
      );
      return employeeRows;
    } catch {
      setEmployees([]);
      setDefaultEmployee(null);
      return [];
    }
  };

  // A new bill (not one being browsed) starts with the default employee.
  useEffect(() => {
    if (!selectedEmployee && defaultEmployee && browsingInvoiceId == null) {
      setSelectedEmployee(defaultEmployee);
    }
  }, [selectedEmployee, defaultEmployee, browsingInvoiceId]);

  const loadCustomers = async () => {
    try {
      const res = await getAllCustomers({ direct_only: false });
      const raw = extractRows(res);
      const customerRows = Array.isArray(raw)
        ? raw
            .map((customer: any) => ({
              ...customer,
              id: customer.id,
              name:
                customer.name ??
                customer.customer_name ??
                customer.ledger_name ??
                `Customer #${customer.id}`,
              code:
                customer.code ??
                customer.customer_code ??
                customer.ledger_code ??
                "",
            }))
            .filter((customer) => customer.id && customer.name)
        : [];

      // The synthetic id:0 "Cash Sale" below is this screen's own
      // no-customer placeholder (customer_id stays null/undefined when
      // it's selected -- see CustomerSelect.tsx's comment on the same
      // convention). Some tenants also have a REAL customer/ledger row
      // literally named "Cash Sale" in their master data, which
      // getAllCustomers() returns like any other row -- prepending the
      // placeholder unconditionally on top of that produced two
      // identical "Cash Sale" entries in the picker. Drop any real row
      // that matches the placeholder's name (case-insensitive) so only
      // one shows, keeping the synthetic id:0 one so picking it still
      // behaves as "no customer" everywhere else in this file.
      const dedupedCustomerRows = customerRows.filter(
        (customer) => customer.name?.trim().toLowerCase() !== "cash sale",
      );

      setCustomers([
        { id: 0, name: "Cash Sale", code: "CashSale" },
        ...dedupedCustomerRows,
      ]);
    } catch {
      setCustomers([{ id: 0, name: "Cash Sale", code: "CashSale" }]);
    }
  };

  useEffect(() => {
    loadEmployees();
    loadCustomers();
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(POS_HOLDS_STORAGE_KEY);
      setHeldInvoices(saved ? JSON.parse(saved) : []);
    } catch {
      setHeldInvoices([]);
    }
  }, []);

  const persistHeldInvoices = (nextHolds: HoldItem[]) => {
    try {
      window.localStorage.setItem(
        POS_HOLDS_STORAGE_KEY,
        JSON.stringify(nextHolds),
      );
      setHeldInvoices(nextHolds);
      return true;
    } catch {
      return false;
    }
  };

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();

    masterCategories.forEach((category: any) => {
      const id = category?.id ?? category?.category_id;
      const name = getCategoryName(category);

      if (id !== null && id !== undefined && name) {
        map.set(String(id), name);
      }
    });

    return map;
  }, [masterCategories]);

  // Raw Materials are purchase/stock-only -- assert_no_raw_material_items
  // rejects them server-side on create_invoice, so they must never reach
  // the POS grid/cart in the first place (matches ProductSearchInput.tsx's
  // isRawMaterial exclusion on the sales side).
  const isRawMaterial = (product: any) =>
    String(product.item_type || "product").toLowerCase() === "raw_material";

  const productsForPos = useMemo(() => {
    return products
      .filter((product: any) => !isRawMaterial(product))
      .filter(
        (product: any) =>
          canUseSerializedInventory ||
          !["serial", "imei"].includes(
            String(product.tracking_mode || "quantity").toLowerCase(),
          ),
      )
      .map((product: any) => {
        const normalizedProduct = normalizeProduct(product);
        const categoryId = getCategoryId(normalizedProduct);

        const categoryFromId =
          categoryId !== null && categoryId !== undefined
            ? categoryNameById.get(String(categoryId))
            : "";

        return {
          ...normalizedProduct,
          category: categoryFromId || normalizedProduct.category || "General",
          stock: posStockFor(stockByProductId, normalizedProduct.id),
        };
      });
  }, [products, categoryNameById, stockByProductId, canUseSerializedInventory]);

  // Services and Non-Inventory items never carry stock — same rule the rest
  // of the app uses (see is_inventory_tracked backend-side, and the same
  // prefer-backend-flag/case-normalized-fallback pattern as
  // ProductSearchInput.tsx's isProductInventoryTracked). Only actual
  // stock-tracked products need a stock check before sale.
  const isStockTracked = (product: any) =>
    product.is_inventory_tracked ??
    (!product.is_non_inventory &&
      String(product.item_type || "product").toLowerCase() !== "service");

  // Phase 3D -- same guard as billingPage.tsx/ProductTable.tsx's
  // inventoryUnitMode="sell" gate: a serial/IMEI-tracked product has no
  // batch concept and must go through the InventoryUnit picker instead of
  // the batch-resolution/qty-increment path below (see addToCart and
  // updateQty).
  const isUnitTracked = (product: any) => {
    const mode = String(product.tracking_mode || "quantity").toLowerCase();
    return mode === "serial" || mode === "imei";
  };

  // Blocks adding a product that can't actually be sold: no sellable price,
  // or (for stock-tracked items) nothing left in stock. Returns a reason
  // string for the toast, or null if the product is sellable.
  const getUnsellableReason = (product: any): string | null => {
    // Defensive second gate -- productsForPos already excludes Raw
    // Materials, but this catches anything that reaches addToCart some
    // other way (held invoice replay, stale cart data, future call site).
    if (isRawMaterial(product)) {
      return `${product.name || "Item"} is a Raw Material and cannot be sold directly`;
    }
    if (!(Number(product.price) > 0)) {
      return `${product.name || "Item"} has no selling price set`;
    }
    if (isStockTracked(product) && isKnownOutOfStock(product.stock)) {
      return `${product.name || "Item"} is out of stock`;
    }
    return null;
  };

  const searchedProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return productsForPos;

    return productsForPos.filter((product: any) => {
      const name = String(product.name || product.product_name || "");
      const code = String(product.product_code || "");
      const category = String(product.category || "");

      return [name, code, category].some((value) =>
        value.toLowerCase().includes(term),
      );
    });
  }, [productsForPos, search]);

  const searchedBundles = useMemo(() => searchActiveBundles(bundles, search), [bundles, search]);
  const visibleBundles = !selectedCategory || selectedCategory === COMBOS_CATEGORY_KEY ? searchedBundles : [];

  const categoryOptions = useMemo(() => {
    const countMap = new Map<string, number>();
    const labelMap = new Map<string, string>();

    searchedProducts.forEach((product: any) => {
      const categoryName = product.category || "General";
      const key = normalizeText(categoryName);

      countMap.set(key, (countMap.get(key) || 0) + 1);
      labelMap.set(key, categoryName);
    });

    masterCategories.forEach((category: any) => {
      const categoryName = getCategoryName(category);

      if (!categoryName) return;

      const key = normalizeText(categoryName);

      if (!labelMap.has(key)) {
        labelMap.set(key, categoryName);
      }

      if (!countMap.has(key)) {
        countMap.set(key, 0);
      }
    });

    const categories = Array.from(labelMap.entries())
      .map(([key, name]) => ({
        key: name,
        name,
        count: countMap.get(key) || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return [{ key: COMBOS_CATEGORY_KEY, name: "Combos", count: searchedBundles.length }, ...categories];
  }, [searchedProducts, masterCategories, searchedBundles]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === COMBOS_CATEGORY_KEY) return [];
    if (!selectedCategory) return searchedProducts;

    return searchedProducts.filter((product: any) =>
      isSameCategory(product.category, selectedCategory),
    );
  }, [searchedProducts, selectedCategory]);

  useEffect(() => {
    if (!selectedCategory) return;

    const selectedStillExists = categoryOptions.some((category) =>
      isSameCategory(category.key, selectedCategory),
    );

    if (!selectedStillExists) {
      setSelectedCategory("");
    }
  }, [categoryOptions, selectedCategory]);

  // UOM v3 S7: customer / default price list for a line the cashier has just added (retail POS sells in the
  // base unit, tax-exclusive). Batch lines keep batch pricing, a price changed since the line was added is
  // kept, and a list whose prices include tax is ignored (no tax conversion here). Offers still run on top.
  const [priceListsOn, setPriceListsOn] = useState(false);
  useEffect(() => {
    let alive = true;
    getInventoryFeatures()
      .then((res: any) => {
        const row = (res.data?.data || []).find((f: any) => f.feature === "PRICE_LISTS");
        if (alive) setPriceListsOn(Boolean(row?.effective));
      })
      .catch(() => { if (alive) setPriceListsOn(false); });
    return () => { alive = false; };
  }, []);
  // The customer on screen now, so a price list answer for a customer who has since been replaced is dropped.
  const currentCustomerId = useRef<unknown>(null);
  useEffect(() => { currentCustomerId.current = selectedCustomer?.id ?? null; }, [selectedCustomer?.id]);
  const applyPosListPrice = (lineKey: string, productId: number, addedPrice: number) => {
    if (!priceListsOn || !productId) return;
    const askedFor = selectedCustomer?.id ?? null;
    resolvePrice({ product_id: productId, tax_mode: "exclusive", convert_tax: true,
                   customer_id: Number(selectedCustomer?.id) > 0 ? Number(selectedCustomer.id) : undefined })
      .then((res: any) => {
        if (currentCustomerId.current !== askedFor) return;
        const found = res.data?.data;
        if (!found || (found.source !== "customer_price_list" && found.source !== "default_price_list" && found.source !== "scoped_price_list")) return;
        if (!found.tax_converted && found.tax_inclusive) return;
        const price = Number(found.price);
        if (!Number.isFinite(price) || price < 0) return;
        let changed = false;
        const next = latestCart.current.map((item) => {
          if (item.line_key !== lineKey || item.batch_id || Number(item.price) !== Number(addedPrice)) return item;
          changed = true;
          return { ...item, price, rate: price, price_source: "price_list" };
        });
        if (!changed) return;
        latestCart.current = next;
        setCart(next);
      })
      .catch(() => { /* no list price: the line keeps its normal price */ });
  };

  // Customer changed after items were added: lines still at their normal or list price take the new customer's
  // list price (or go back to the normal price). Edited prices, batch lines and combos are left alone.
  const pricedForCustomer = useRef<unknown>(undefined);
  useEffect(() => {
    const customerId = selectedCustomer?.id ?? null;
    if (pricedForCustomer.current === undefined) { pricedForCustomer.current = customerId; return; }
    if (pricedForCustomer.current === customerId || !priceListsOn) return;
    pricedForCustomer.current = customerId;
    const lines = latestCart.current.filter((item) => !item.batch_id && !item.bundle_id
      && item.list_base_price !== undefined
      && (item.price_source === "price_list" || Number(item.price) === Number(item.list_base_price)));
    if (!lines.length) return;
    const next = latestCart.current.map((item) => lines.includes(item)
      ? { ...item, price: item.list_base_price, rate: item.list_base_rate, price_source: undefined } : item);
    latestCart.current = next;
    setCart(next);
    lines.forEach((item) => applyPosListPrice(item.line_key, Number(item.id), Number(item.list_base_price)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer?.id, priceListsOn]);

  const commitCartChange = (nextCart: any[]) => {
    // Backstop: every cart edit funnels through here.
    if (blockEdit()) return;
    const previousCart = latestCart.current;
    setCartUndoStack((prev) => [...prev, previousCart]);
    setCartRedoStack([]);
    latestCart.current = nextCart;
    setCart(nextCart);
  };

  const resetCart = () => {
    if (blockEdit()) return;
    if (cart.length === 0) return;
    commitCartChange([]);
  };

  // Cart line identity: product_id alone is NOT a unique line identifier
  // once batches exist — the same product can legitimately have two cart
  // lines (one per batch). Every cart item carries a `line_key` computed
  // from (product_id, batch_id), and every operation that targets "this
  // one line" (qty +/-, remove, edit) must match on line_key, never on
  // item.id/product_id alone.
  //
  // RULE (project-wide, not just this file): line_key is only correct as
  // long as (product_id, batch_id) don't change after a line is created.
  // Today that holds by construction — CartItemEditModal has no batch
  // selector, so product_id/batch_id are immutable post-add for every
  // existing code path. If a future change ever lets a cart line's batch
  // (or product) be reassigned in place, line_key MUST be regenerated at
  // that point, not carried over stale. updateCartItem below already
  // regenerates defensively so this holds automatically even if that
  // happens without every caller remembering the rule.
  const makeLineKey = (productId: any, batchId?: number | null) =>
    `${productId}::${batchId || "none"}`;

  // Adds `product` (already batch-resolved, batch_id may be undefined for
  // non-batch-tracked items) to the cart — the actual qty-increment /
  // fresh-line logic, shared by both the auto-resolved and manually-picked
  // paths below.
  const commitAddToCart = (
    product: any,
    batchId?: number,
    batchNo?: string,
    expiryDate?: string | null,
    batchCost?: number | null,
    batchRates?: {
      tax_excl_rate?: number | null;
      tax_incl_rate?: number | null;
      msp?: number | null;
      [key: string]: any;
    } | null,
  ) => {
    const pricing = resolveBatchPrice(batchRates, product, "exclusive");
    const lineKey = makeLineKey(product.id, batchId);
    const exist = cart.find((item) => item.line_key === lineKey);

    if (exist) {
      commitCartChange(
        cart.map((item) =>
          item.line_key === lineKey ? { ...item, qty: item.qty + 1 } : item,
        ),
      );
      return;
    }

    commitCartChange([
      ...cart,
      {
        ...product,
        qty: 1,
        price: pricing.price,
        rate: pricing.rate,
        batch_id: batchId,
        batch_no: batchNo,
        // Tax-on-Margin preview only: lot cost wins over product cost,
        // same priority as the backend (marginTaxService.py).
        batch_cost: Number(batchCost) || 0,
        batch_tax_excl_rate: batchRates?.tax_excl_rate,
        batch_tax_incl_rate: batchRates?.tax_incl_rate,
        batch_msp: pricing.effectiveMsp,
        expiry_date: expiryDate ?? null,
        line_key: lineKey,
        // The price the line had before any list price: a customer change starts again from it.
        list_base_price: pricing.price,
        list_base_rate: pricing.rate,
      },
    ]);
    if (!batchId) applyPosListPrice(lineKey, Number(product.id), pricing.price);
  };

  // Resolves which batch (if any) a stock-out of `product` should use,
  // per the mandatory-batch-resolution design: 0 valid batches + required
  // -> block, exactly 1 -> silently auto-assign (FEFO), >1 -> open a
  // picker and let the cashier choose. Products with requires_batch=false
  // and no batches at all skip straight through unaffected (action="none").
  const addToCart = async (product: any) => {
    if (blockEdit()) return;
    const blockReason = getUnsellableReason(product);
    if (blockReason) {
      toast.error(blockReason);
      return;
    }

    // Phase 3D -- a serial/IMEI-tracked electronics product has no batch
    // to resolve; it goes straight to the InventoryUnit picker instead.
    // Tapping an already-in-cart tracked tile reopens the SAME picker
    // pre-checked with whatever this line already has selected (letting
    // the cashier extend or change the selection) rather than blindly
    // incrementing qty -- qty is always derived from the selection count
    // on save, see handleUnitSelectionSaved below.
    if (isUnitTracked(product)) {
      const lineKey = makeLineKey(product.id);
      const existingLine = cart.find((item) => item.line_key === lineKey);
      setUnitSelectTarget(existingLine || product);
      return;
    }

    if (!isStockTracked(product)) {
      commitAddToCart(product);
      return;
    }

    try {
      const res = await resolveBatchForSale(Number(product.id));
      const resolution = res?.data?.data;

      if (!resolution || resolution.action === "none") {
        commitAddToCart(product);
        return;
      }
      if (resolution.action === "auto") {
        const batch = resolution.batches[0];
        commitAddToCart(product, batch.id, batch.batch_no, batch.expiry_date, batch.purchase_cost, batch);
        return;
      }
      if (resolution.action === "block") {
        toast.error(
          `${product.name || "Item"} requires a batch, but no in-stock/non-expired batch is available.`,
        );
        return;
      }
      // action === "prompt" -> multiple valid batches, ask the cashier.
      setBatchPromptProduct(product);
    } catch {
      // Resolution endpoint failed (network/etc.) — fail safe by NOT
      // silently selling a possibly batch-required item with no batch_id;
      // let the cashier retry rather than add an item that would just get
      // rejected at save time anyway.
      toast.error(
        `Could not check batch availability for ${product.name || "item"}. Try again.`,
      );
    }
  };

  // Adds every component of a scanned Bundle/Combo to the cart as ONE
  // user action. Each component gets the same FEFO/batch resolution a
  // normal single-item scan would (resolveBatchForSale), but nothing is
  // committed to `cart` until every component has resolved — folding all
  // of them into a single commitCartChange call at the end. This matters:
  // calling commitAddToCart/addToCart in a loop would have each awaited
  // iteration close over the SAME pre-scan `cart` value (React state
  // doesn't re-render between awaits in one handler), so the second
  // component would silently clobber the first's line instead of both
  // landing — and it also keeps the combo as one undo-stack entry rather
  // than N.
  //
  // Price allocation: a Bundle's own `price` is usually a discount off
  // the sum of its components' normal prices — that's the entire point of
  // a combo. Each expanded cart line still carries its own product's own
  // tax_pct (a combo's components keep their own tax category), but the
  // pre-tax `price`/`rate` of every line is scaled so the lines' total
  // matches bundle.price exactly, proportional to each component's normal
  // price weight. If every matched component prices at 0 (or bundle.price
  // is unset/0), scaling is skipped and normal prices are used as-is —
  // there's nothing sane to proportion.
  const addBundleToCart = async (bundle: {
    id: number;
    name: string;
    price: number;
    items: { product_id: number; qty: number }[];
  }) => {
    type Resolved = {
      product: any;
      batchId?: number;
      batchNo?: string;
      expiryDate?: string | null;
      batchCost?: number | null;
      qty: number;
    };
    const resolved: Resolved[] = [];

    for (const bi of bundle.items) {
      const product = productsForPos.find(
        (p: any) => Number(p.id) === Number(bi.product_id),
      );
      if (!product) {
        toast.error(`Combo item #${bi.product_id} is no longer available.`);
        return false;
      }

      const blockReason = getUnsellableReason(product);
      if (blockReason) {
        toast.error(`${product.name || "Item"}: ${blockReason}`);
        return false;
      }

      if (!isStockTracked(product)) {
        resolved.push({ product, qty: bi.qty });
        continue;
      }

      try {
        const res = await resolveBatchForSale(Number(product.id));
        const resolution = res?.data?.data;

        if (!resolution || resolution.action === "none") {
          resolved.push({ product, qty: bi.qty });
        } else if (resolution.action === "auto") {
          const batch = resolution.batches[0];
          resolved.push({
            product,
            batchId: batch.id,
            batchNo: batch.batch_no,
            expiryDate: batch.expiry_date,
            batchCost: batch.purchase_cost,
            qty: bi.qty,
          });
        } else if (resolution.action === "block") {
          toast.error(
            `${product.name || "Item"} requires a batch, but no in-stock/non-expired batch is available.`,
          );
          return false;
        } else {
          // action === "prompt" — multiple valid batches. The picker UI is
          // built for resolving one product at a time; guessing FEFO for a
          // combo component instead of asking would be wrong, so surface
          // it and let the cashier add that one item manually instead.
          toast.error(
            `${product.name || "Item"} needs a batch pick. The combo was not added.`,
          );
          return false;
        }
      } catch {
        toast.error(
          `Could not check batch availability for ${product.name || "item"}.`,
        );
        return false;
      }
    }

    if (resolved.length !== bundle.items.length) return false;

    const standaloneTotal = resolved.reduce(
      (sum, r) => sum + (Number(r.product.price) || 0) * r.qty,
      0,
    );
    const scale = bundlePriceScale(bundle.price, standaloneTotal);

    const nextCart = [...latestCart.current];
    const bundleInstanceId = `${bundle.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    for (const r of resolved) {
      const lineKey = `${makeLineKey(r.product.id, r.batchId)}:bundle:${bundleInstanceId}`;
      const price = (Number(r.product.price) || 0) * scale;
      const idx = nextCart.findIndex((item) => item.line_key === lineKey);
      if (idx !== -1) {
        nextCart[idx] = { ...nextCart[idx], qty: nextCart[idx].qty + r.qty };
      } else {
        nextCart.push({
          ...r.product,
          price,
          rate: price,
          qty: r.qty,
          batch_id: r.batchId,
          batch_no: r.batchNo,
          batch_cost: Number(r.batchCost) || 0,
          expiry_date: r.expiryDate ?? null,
          line_key: lineKey,
          bundle_id: bundle.id,
          bundle_instance_id: bundleInstanceId,
          bundle_name: bundle.name,
          bundle_price: bundle.price,
        });
      }
    }
    commitCartChange(nextCart);
    return true;
  };

  const handleBundleCard = async (bundle: Bundle) => {
    if (blockEdit()) return;
    try {
      // Revalidate active status and tenant scope through the existing scan API.
      const response = await getBundleByBarcode(bundle.barcode);
      const current = response.data.data;
      if (await addBundleToCart(current)) toast.success(`${current.name} added (${current.items.length} items).`);
    } catch {
      toast.error("Combo unavailable. Refresh the catalog or check scan permission.");
    }
  };

  // Barcode scanner input (keyboard-wedge: types the barcode, sends Enter).
  // Resolution order (2026-09-09, reordered for scan latency):
  // 0. Local product-barcode match FIRST -- productsForPos is already
  //    loaded in memory, zero network round trip. Resolves the vast
  //    majority of scans (plain retail item barcodes, the common case)
  //    instantly. Safe to check first: bundle/batch/product barcodes are
  //    distinct, non-overlapping namespaces by design (see
  //    docs/BATCH_BARCODE_SCANNING.md), so a product match here can never
  //    shadow a bundle or batch code.
  // 1. No local product match -> fire Bundle lookup and Batch lookup
  //    CONCURRENTLY (Promise.allSettled), not sequentially awaited like
  //    before -- the old order made every single scan (including plain
  //    product scans) pay for two sequential failed HTTP round trips
  //    before falling through. Bundle: a dedicated, distinct-from-any-
  //    product-or-batch code (see docs comment in bundleModel.py). If
  //    found, expand into every component via addBundleToCart and stop.
  //    Batch: an EXACT batch, scanned intentionally. If found: validate
  //    quantity/expiry, add that exact batch, bypass FEFO entirely (the
  //    whole point of scanning a specific batch).
  // 2. Neither bundle nor batch resolves -> "barcode not found" (already
  //    ruled out being a plain product barcode in step 0).
  // Batch quantity is NOT mutated here — only validated for a clear error
  // message. The backend (expiryPolicyService.validate_and_consume_batches)
  // remains the sole place batch.quantity is actually decremented, at
  // invoice save.
  const handleScan = async (rawValue: string) => {
    const value = rawValue.trim();
    if (!value) return;
    if (blockEdit()) return;

    // Same trim + case-insensitive rule the backend registry enforces.
    const localProduct = findProductByBarcode(productsForPos as any[], value);
    if (localProduct) {
      void addToCart(localProduct);
      return;
    }

    const [bundleResult, batchResult] = await Promise.allSettled([
      getBundleByBarcode(value),
      getBatchByBarcode(value),
    ]);

    if (bundleResult.status === "fulfilled") {
      const bundle = bundleResult.value?.data?.data;
      if (bundle) {
        if (!bundle.items || bundle.items.length === 0) {
          toast.error(`Combo "${bundle.name}" has no items configured.`);
          return;
        }
        const added = await addBundleToCart(bundle);
        if (added) toast.success(`${bundle.name} added (${bundle.items.length} item${bundle.items.length > 1 ? "s" : ""}).`);
        return;
      }
    } else {
      const status = (bundleResult.reason as any)?.response?.status;
      if (status !== 404) {
        toast.error(
          `Combo lookup failed (${status ? `HTTP ${status}` : "network error"}) — checked batch barcode instead.`,
        );
      }
    }

    if (batchResult.status === "fulfilled") {
      const batch = batchResult.value?.data?.data;
      if (batch) {
        const product = productsForPos.find(
          (p: any) => Number(p.id) === Number(batch.product_id),
        );
        if (!product) {
          toast.error(
            `Batch ${batch.batch_no} found, but its product is no longer available.`,
          );
          return;
        }

        const lineKey = makeLineKey(product.id, batch.batch_id);
        const alreadyInCart =
          cart.find((item) => item.line_key === lineKey)?.qty || 0;
        if (batch.quantity <= 0 || alreadyInCart + 1 > batch.quantity) {
          toast.error(
            `Batch ${batch.batch_no} does not have enough stock (${batch.quantity} available).`,
          );
          return;
        }

        if (batch.isExpired) {
          // Warn only — do not block here. The server (expiryPolicyService,
          // reused unchanged) is the single source of truth for whether an
          // expired batch is allow/warn/block at actual invoice save; this
          // is just an immediate heads-up for the cashier at scan time.
          toast.error(
            `Batch ${batch.batch_no} expired on ${batch.expiry_date}.`,
            { duration: 6000 },
          );
        }

        commitAddToCart(
          product,
          batch.batch_id,
          batch.batch_no,
          batch.expiry_date,
          batch.purchase_cost,
          batch,
        );
        return;
      }
    } else {
      const status = (batchResult.reason as any)?.response?.status;
      if (status !== 404) {
        toast.error(
          `Batch lookup failed (${status ? `HTTP ${status}` : "network error"}) — barcode not matched.`,
        );
        return;
      }
    }

    toast.error(`Barcode not found: ${value}`);
  };

  // `lineKey` — the (product_id, batch_id) composite identity, NOT just
  // product id — see makeLineKey above. Targets exactly one cart line even
  // when the same product appears on multiple lines for different batches.
  const updateQty = (lineKey: string, type: string) => {
    if (blockEdit()) return;
    const item = cart.find((i) => i.line_key === lineKey);

    // Phase 3D -- a tracked line's qty is always the selection count, so
    // plain +/- (which only ever adds/subtracts 1 from qty, never
    // touching unit_ids) would desync the two. "+" reopens the picker
    // (reuses addToCart, which pre-checks this line's current
    // selection); "-" drops the last selected unit, or removes the line
    // entirely once nothing would be left -- matching the qty-hits-0
    // removal behavior below. "remove" falls through unchanged: nothing
    // is reserved server-side for a draft selection (Phase 3D has no
    // RESERVED status), so there is nothing to release here.
    if (item && isUnitTracked(item) && type !== "remove") {
      if (type === "inc") {
        addToCart(item);
        return;
      }
      const currentIds: number[] = Array.isArray(item.unit_ids)
        ? item.unit_ids
        : [];
      if (currentIds.length <= 1) {
        commitCartChange(cart.filter((i) => i.line_key !== lineKey));
        return;
      }
      const nextIds = currentIds.slice(0, -1);
      commitCartChange(
        cart.map((i) =>
          i.line_key === lineKey
            ? { ...i, qty: nextIds.length, unit_ids: nextIds }
            : i,
        ),
      );
      return;
    }

    const nextCart = cart
      .map((item) =>
        item.line_key === lineKey
          ? {
              ...item,
              qty:
                type === "remove"
                  ? 0
                  : type === "inc"
                    ? item.qty + 1
                    : item.qty - 1,
            }
          : item,
      )
      .filter((item) => item.qty > 0);

    commitCartChange(nextCart);
  };

  // Phase 3D -- commits the InventoryUnit picker's selection onto the
  // target line (a fresh product, a tile tapped again, or the cart's own
  // "+"). qty is ALWAYS the selection count, mirroring ProductTable's
  // handleSellUnitsSaved -- never independently incremented for a
  // tracked line. The modal itself never calls onSave with an empty
  // selection (Select is disabled at 0), so unit_ids here is never []
  // when this runs.
  const handleUnitSelectionSaved = (unitIds: number[]) => {
    if (blockEdit()) return;
    if (!unitSelectTarget) return;
    const lineKey = makeLineKey(unitSelectTarget.id);
    const exist = cart.find((item) => item.line_key === lineKey);

    if (exist) {
      commitCartChange(
        cart.map((item) =>
          item.line_key === lineKey
            ? { ...item, qty: unitIds.length, unit_ids: unitIds }
            : item,
        ),
      );
    } else {
      commitCartChange([
        ...cart,
        {
          ...unitSelectTarget,
          qty: unitIds.length,
          unit_ids: unitIds,
          line_key: lineKey,
        },
      ]);
    }
    setUnitSelectTarget(null);
  };

  const updateCartItem = (updatedItem: any) => {
    if (blockEdit()) return;
    const safePrice = Math.max(Number(updatedItem.price || updatedItem.rate || 0) || 0, 0);
    const safeQty = Math.max(Number(updatedItem.qty || 0) || 0, 0);
    const safeDiscPct = Math.min(Math.max(Number(updatedItem.discount_pct || 0) || 0, 0), 100);
    commitCartChange(
      cart
        .map((item) => {
          if (item.line_key !== updatedItem.line_key) return item;
          const merged = {
            ...item,
            ...updatedItem,
            price: safePrice,
            rate: safePrice,
            qty: safeQty,
            discount_pct: safeDiscPct,
            unit: updatedItem.unit || item.unit || "Nos",
            specification: updatedItem.specification || "",
          };
          // Defensive regen, not currently reachable: CartItemEditModal has
          // no batch/product selector today, so product_id/batch_id never
          // actually change here. If a future edit flow adds one, this keeps
          // line_key correct instead of silently going stale (see the RULE
          // comment on makeLineKey above).
          merged.line_key = makeLineKey(
            merged.id ?? merged.product_id,
            merged.batch_id,
          );
          return merged;
        })
        .filter((item) => Number(item.qty || 0) > 0),
    );
    setEditingCartItem(null);
  };

  const pricedCart = cart.map((item) => {
    const price = previewPrice(Number(item.price || item.rate || 0), Number(item.discount_pct || 0),
      offerPreviews[offerPreviewKey(item.id, item.bundle_id, item.bundle_instance_id)]);
    return { ...item, ...price, price: price.rate };
  });
  const pricingCart = [...pricedCart, ...cartPromotionPreviews.filter((offer) => offer.selected)
    .flatMap((offer) => offer.reward_lines || []).map((line) => ({ ...line, id: line.product_id, price: line.rate }))];
  const rewardDisplayLines = selectedPreviewRewardLines(cartPromotionPreviews, declinedOfferCampaignIds).map((line) => {
    const priced = calcPreviewSalesLine(line, "exclusive");
    return { line, total: priced.total, taxAmount: priced.tax_amt };
  });
  const cartSummary = pricingCart.reduce(
    (acc, item) => {
      const calc = calcPreviewSalesLine({ ...item, rate: item.price }, "exclusive");
      return {
        subTotal: round4(acc.subTotal + calc.net),
        discount: round4(acc.discount + calc.discount_amt),
        tax: round4(acc.tax + calc.tax_amt),
        total: round4(acc.total + calc.total),
      };
    },
    { subTotal: 0, discount: 0, tax: 0, total: 0 },
  );
  const grandTotal = cartSummary.total;

  const handleHoldInvoice = (description: string) => {
    if (cart.length === 0) {
      setShowHoldInvoice(false);
      return;
    }

    const heldInvoice: HoldItem = {
      id: `${Date.now()}`,
      invoiceNo: heldInvoices.length + 1,
      customerName: selectedCustomer?.name || "Cash Sale",
      description: description.trim() || selectedCustomer?.name || "Cash Sale",
      heldAt: new Date().toISOString(),
      total: grandTotal,
      cart,
      customer: selectedCustomer,
      employee: selectedEmployee,
      salesInfo,
    };

    if (!persistHeldInvoices([heldInvoice, ...heldInvoices])) {
      alert(
        "Could not hold this invoice. Please try again or complete the sale.",
      );
      setShowHoldInvoice(false);
      return;
    }
    setCartUndoStack([]);
    setCartRedoStack([]);
    setCart([]);
    setShowHoldInvoice(false);
  };

  const handleRecallHold = async (hold: HoldItem) => {
    // Recalling into the read-only saved-invoice view would drop the held
    // sale on New Sale (the hold is removed from storage on recall).
    if (browsingInvoiceId != null) {
      toast.error("Click New Sale to leave the saved invoice before recalling a held sale.");
      return;
    }
    const productIds = new Set(
      productsForPos.map((product: any) => Number(product.id)),
    );
    const missingItems = (hold.cart || []).filter(
      (item: any) => item.id && !productIds.has(Number(item.id)),
    );

    if (missingItems.length > 0) {
      alert(
        "This held invoice contains an item that no longer exists. Please delete the hold and create it again.",
      );
      return;
    }

    // Stale requires_batch check: a hold can predate the product being
    // flagged Product.requires_batch=true in Product Master. Recalling it
    // as-is would put a batch-required product back on screen with no
    // batch_id — the backend (enforce_batch_required) would still catch
    // this at save, but only after the cashier has gone through the whole
    // payment flow. Block the recall itself instead, with a clear message,
    // and do NOT auto-pick a batch — that's the cashier's decision via the
    // normal add-to-cart batch resolution, not something to fabricate here.
    const productById = new Map(
      productsForPos.map((p: any) => [Number(p.id), p]),
    );
    const staleBatchItems = (hold.cart || []).filter((item: any) => {
      const product = productById.get(Number(item.id ?? item.product_id));
      return product?.requires_batch && !item.batch_id;
    });
    if (staleBatchItems.length > 0) {
      const names = staleBatchItems
        .map((item: any) => item.name || item.product_name || "item")
        .join(", ");
      alert(
        `This held invoice can't be recalled as-is: ${names} now require${staleBatchItems.length === 1 ? "s" : ""} a batch to be selected, but the held line has none. Delete this hold and re-add the item(s) with a batch, or edit the hold's items after deleting the hold.`,
      );
      return;
    }

    // Backfill line_key for holds saved before it existed (or any future
    // path that builds a cart array without going through
    // commitAddToCart) — without this, a recalled line with no line_key
    // never matches updateQty/updateCartItem's line_key comparison and
    // silently becomes un-editable (+/-/remove no-op on it).
    setCart(
      (hold.cart || []).map((item: any) => ({
        ...item,
        line_key:
          item.line_key ??
          makeLineKey(item.id ?? item.product_id, item.batch_id),
      })),
    );
    setSelectedCustomer(hold.customer || null);
    setSelectedEmployee(hold.employee || null);
    // Held sales may carry the old shape (series / ledger / pricelist / typed location): keep only
    // date + employee; the stock location always comes from the live preference.
    if (hold.salesInfo) {
      setSalesInfo((prev) => ({
        ...prev,
        date: hold.salesInfo.date || prev.date,
        employee: hold.salesInfo.employee || prev.employee,
      }));
    }
    setCartUndoStack([]);
    setCartRedoStack([]);
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
    setShowRecall(false);
  };

  // Maps a saved InvoiceOut's items into the cart-item shape POSSidebar /
  // CartItemCard / the grandTotal calc expect (price+rate both set,
  // line_key unique per row). batch_id is intentionally left undefined —
  // InvoiceItemOut doesn't carry it, and Pay/Hold are disabled in browse
  // mode anyway (see POSSidebar isBrowsing), so no stock/batch resolution
  // is ever attempted off this data.
  const mapInvoiceToCart = (full: InvoiceOut) =>
    (full.items || []).map((item) => ({
      id: item.product_id,
      product_id: item.product_id,
      name: item.product_name,
      product_name: item.product_name,
      unit: item.unit || "Nos",
      qty: Number(item.qty || 0),
      price: Number(item.rate || 0),
      rate: Number(item.rate || 0),
      discount_pct: Number(item.discount_pct || 0),
      tax_pct: Number(item.tax_pct || 0),
      line_key: `${item.product_id ?? "x"}::none::${item.id}`,
    }));

  const loadInvoiceIntoBrowse = async (invoiceId: number) => {
    setBrowseLoading(true);
    try {
      const res = await getInvoiceById(invoiceId);
      const full: InvoiceOut | undefined = res?.data?.data;
      if (!full) throw new Error("not found");

      // First saved-invoice load of this browse session: keep the active
      // sale aside instead of overwriting it. Later Previous/Next/search
      // loads leave that stashed sale untouched.
      const active = activeSaleRef.current;
      if (browseStashRef.current.enter(active) && active.cart.length > 0) {
        toast("Current sale kept aside. Click New Sale to return to it.", { icon: "ℹ️" });
      }

      setCart(mapInvoiceToCart(full));
      setSelectedCustomer(
        full.customer_name
          ? { id: full.customer_id, name: full.customer_name }
          : null,
      );
      setSelectedEmployee(null);
      setCartUndoStack([]);
      setCartRedoStack([]);
      setBrowsingInvoiceFull(full);
      setBrowsingInvoiceId(full.id);
      setBrowsingInvoiceMeta({
        invoice_no: full.invoice_no || "",
        invoice_date: full.invoice_date,
      });
    } catch {
      toast.error("Failed to load invoice");
    } finally {
      setBrowseLoading(false);
    }
  };

  // Back to a normal fresh-sale draft — same blank-cart state as
  // resetCart(), plus clearing browse tracking.
  const exitInvoiceBrowse = () => {
    // Hand back the sale that was active before browsing started (empty
    // when browsing began from a blank draft).
    const saved = browseStashRef.current.exit();
    const restoredCart = saved?.cart ?? [];
    latestCart.current = restoredCart;
    setCart(restoredCart);
    setSelectedCustomer(saved?.customer ?? null);
    setSelectedEmployee(saved?.employee ?? null);
    if (saved) {
      setSalesInfo(saved.salesInfo);
      setDeclinedOfferCampaignIds(saved.declinedOfferCampaignIds);
      setSelectedBundleIds(saved.selectedBundleIds);
      if (restoredCart.length > 0) toast.success("Unfinished sale restored");
    }
    setCartUndoStack([]);
    setCartRedoStack([]);
    setBrowsingInvoiceFull(null);
    setBrowsingInvoiceId(null);
    setBrowsingInvoiceMeta(null);
    setInvoiceSearch("");
  };

  const handlePrevInvoice = () => {
    if (posInvoices.length === 0) {
      toast.error("No invoices found for today");
      return;
    }
    if (browsingInvoiceId == null) {
      // Not browsing yet -- Previous starts at the most recently saved
      // invoice.
      loadInvoiceIntoBrowse(posInvoices[posInvoices.length - 1].id);
      return;
    }
    const idx = posInvoices.findIndex((inv) => inv.id === browsingInvoiceId);
    if (idx <= 0) {
      toast.error("No older invoices today");
      return;
    }
    loadInvoiceIntoBrowse(posInvoices[idx - 1].id);
  };

  const handleNextInvoice = () => {
    if (browsingInvoiceId == null) return; // already at the fresh draft
    const idx = posInvoices.findIndex((inv) => inv.id === browsingInvoiceId);
    if (idx === -1 || idx >= posInvoices.length - 1) {
      // Past the newest saved invoice -- back to a fresh draft.
      exitInvoiceBrowse();
      return;
    }
    loadInvoiceIntoBrowse(posInvoices[idx + 1].id);
  };

  const handleInvoiceSearchSubmit = () => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return;
    const match =
      posInvoices.find((inv) => (inv.invoice_no || "").toLowerCase() === q) ||
      allRecentInvoices.find((inv) => (inv.invoice_no || "").toLowerCase() === q) ||
      posInvoices.find((inv) =>
        (inv.invoice_no || "").toLowerCase().includes(q),
      ) ||
      allRecentInvoices.find((inv) =>
        (inv.invoice_no || "").toLowerCase().includes(q),
      );
    if (!match) {
      toast.error(`No invoice found for "${invoiceSearch}" in recent records`);
      return;
    }
    loadInvoiceIntoBrowse(match.id);
    setInvoiceSearch("");
  };

  const handleReprintBrowsedInvoice = async () => {
    if (!browsingInvoiceId) return;
    let full = browsingInvoiceFull;
    if (!full || full.id !== browsingInvoiceId) {
      try {
        const res = await getInvoiceById(browsingInvoiceId);
        full = res?.data?.data;
      } catch {
        toast.error("Failed to load invoice for reprint");
        return;
      }
    }
    if (full) {
      setReprintTarget(full);
    }
  };

  const handleExecuteReprint = async (mode: PrintMode) => {
    const full = reprintTarget;
    setReprintTarget(null);
    if (!full) return;
    openPrintForm("invoice", {
      ...(await buildSavedInvoicePrintSnapshot(full, banks)),
      _printMode: mode,
    });
  };

  // Dropdown-suggestion pick (merged invoice-no + search field in
  // POSSidebar) -- bypasses the exact/partial-match lookup above since the
  // id is already known from the suggestion the cashier clicked.
  const handleSelectInvoiceFromDropdown = (invoiceId: number) => {
    loadInvoiceIntoBrowse(invoiceId);
    setInvoiceSearch("");
  };

  const handleDeleteHold = (hold: HoldItem) => {
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
  };

  const handleSelectEmployee = (employee: any | null) => {
    if (blockEdit()) return;
    setSelectedEmployee(employee);
    setSalesInfo((prev) => ({
      ...prev,
      employee: employee?.name || employee?.employee_name || "Default",
    }));
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (error) {
      console.log(error);
    }
  };

  // Shared POSSidebar props -- identical cart/invoice-browse wiring is
  // reused by the desktop panel, the tablet-landscape narrow panel, and the
  // mobile/tablet-portrait bottom sheet so the three layout branches below
  // can never drift out of sync on business logic.
  const sidebarSharedProps = {
    cart: pricedCart,
    // Saved invoice view shows the saved grand total (adjustment/header discount included).
    total: browsedInvoiceTotal(browsingInvoiceFull, grandTotal),
    summary: browsingInvoiceId != null && browsingInvoiceFull
      ? {
          subTotal: Number(browsingInvoiceFull.sub_total ?? 0),
          discount: Number(browsingInvoiceFull.discount_amount ?? 0),
          tax: Number(browsingInvoiceFull.tax_amount ?? 0),
        }
      : cartSummary,
    currency: tenantCurrency,
    updateQty,
    onEditItem: (item: (typeof cart)[number]) => {
      if (blockEdit()) return;
      setEditingCartItem(cart.find((line) => line.line_key === item.line_key) || item);
    },
    offerPreviews,
    cartPromotionPreviews,
    rewardDisplayLines,
    declinedOfferCampaignIds,
    onToggleCartPromotion: toggleCartPromotion,
    selectedCustomer,
    selectedEmployee,
    onCustomerClick: () => {
      if (blockEdit()) return;
      setShowCustomer(true);
    },
    onEmployeeClick: () => {
      if (blockEdit()) return;
      setShowEmployee(true);
    },
    onMoreInfoClick: () => {
      if (blockEdit()) return;
      setShowSalesInfo(true);
    },
    onHoldClick: () => {
      if (browsingInvoiceId != null) return;
      setShowHoldInvoice(true);
      setCartSheetOpen(false);
    },
    onRecallClick: () => setShowRecall(true),
    recallCount: heldInvoices.length,
    onPayClick: () => {
      if (browsingInvoiceId != null) return;
      if (!selectedEmployee) {
        toast.error("Please select an employee");
        setShowEmployee(true);
        return;
      }
      if (!hasPayableItems(cart)) {
        toast.error("Add at least one item before payment.");
        return;
      }
      // Backend remains authoritative on availability. Block checkout when
      // a serial/IMEI line has no exact unit selection or qty is desynced.
      const incompleteUnitLine = cart.find(
        (item) =>
          isUnitTracked(item) &&
          (!Array.isArray(item.unit_ids) ||
            item.unit_ids.length === 0 ||
            item.unit_ids.length !== item.qty),
      );
      if (incompleteUnitLine) {
        toast.error(
          `${incompleteUnitLine.name || incompleteUnitLine.product_name || "Item"}: select the exact unit(s) before checkout.`,
        );
        return;
      }
      setShowPaymentPage(true);
      setCartSheetOpen(false);
    },
    onReload: () => window.location.reload(),
    invoiceNo:
      browsingInvoiceId != null
        ? browsingInvoiceMeta?.invoice_no
        : nextInvoiceNo,
    invoiceDate:
      browsingInvoiceId != null
        ? browsingInvoiceMeta?.invoice_date
        : undefined,
    isBrowsing: browsingInvoiceId != null,
    browseLoading,
    onPrevInvoice: handlePrevInvoice,
    onNextInvoice: handleNextInvoice,
    onExitBrowse: exitInvoiceBrowse,
    onReprint: handleReprintBrowsedInvoice,
    invoiceSearch,
    onInvoiceSearchChange: setInvoiceSearch,
    onInvoiceSearchSubmit: handleInvoiceSearchSubmit,
    invoiceOptions: posInvoices,
    onSelectInvoice: handleSelectInvoiceFromDropdown,
  };

  // Same idea for the POSActionRail actions -- reused by the desktop rail,
  // the tablet-landscape rail, and the stacked layout's collapsed menu.
  const closeMenuAnd = (fn: () => void) => () => {
    fn();
    setPosMenuOpen(false);
  };
  const actionRailProps = {
    onHome: () => navigate("/dashboard"),
    onResetCart: resetCart,
    onFullscreen: toggleFullscreen,
    isFullscreen,
    onSalesReport: () => navigate("/report/sales-report"),
    onSalesReturnReport: () => navigate("/report/sales-return-report"),
    gridLayout,
    onSelectLayout: setGridLayout,
    onQuickPayment: () => setShowQuickPayment(true),
    onInvoiceHistory: () => setShowInvoiceHistory(true),
  };
  const stackedActionRailProps = {
    ...actionRailProps,
    onHome: closeMenuAnd(actionRailProps.onHome),
    onResetCart: closeMenuAnd(actionRailProps.onResetCart),
    onFullscreen: closeMenuAnd(actionRailProps.onFullscreen),
    onSalesReport: closeMenuAnd(actionRailProps.onSalesReport),
    onSalesReturnReport: closeMenuAnd(actionRailProps.onSalesReturnReport),
    onQuickPayment: closeMenuAnd(actionRailProps.onQuickPayment),
    onInvoiceHistory: closeMenuAnd(actionRailProps.onInvoiceHistory),
  };

  return (
    // This screen's layout (fixed pixel widths, a top-left scale transform,
    // and absolute-positioned popovers) predates i18n and assumes LTR math
    // throughout. Mirroring it for RTL breaks the positioning, so it's kept
    // pinned to LTR structurally — the visible text still translates via
    // the language dictionary regardless of this.
    <>
      <div
        role="status"
        className="fixed right-3 top-2 z-[60] flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => setShowTerminalSetup(true)}
          title="Configure Terminal Register ID"
          className="rounded-md bg-gray-800/80 hover:bg-gray-900 px-2 py-1 text-xs font-mono font-semibold text-white shadow backdrop-blur transition-colors"
        >
          {terminalId}
        </button>
        {(!offlineSync.online || offlineSync.pending > 0 || offlineSync.conflicts > 0) && (
          <div
            className={`rounded-md px-3 py-1 text-xs font-bold text-white shadow ${
              offlineSync.conflicts > 0 ? "bg-orange-600" : offlineSync.online ? "bg-amber-500" : "bg-red-600"
            }`}
          >
            {offlineSync.online ? "Online" : "Offline Mode"}
            {offlineSync.pending > 0 ? ` · ${offlineSync.pending} bill(s) waiting to sync` : ""}
            {!offlineSync.online && offlineSync.numbersLeft !== null ? ` · ${offlineSync.numbersLeft} numbers left` : ""}
            {offlineSync.conflicts > 0 && (
              <button type="button" className="ml-2 underline" onClick={() => setShowOfflineConflicts(true)}>
                {offlineSync.conflicts} sync conflict{offlineSync.conflicts > 1 ? "s" : ""}
              </button>
            )}
          </div>
        )}
      </div>
      <TerminalSetupModal
        open={showTerminalSetup}
        onClose={() => setShowTerminalSetup(false)}
        onSaved={(newId) => {
          setTerminalIdState(newId);
          void offlineSync.runSync();
        }}
      />
      <OfflineConflictsModal
        open={showOfflineConflicts}
        onClose={() => { setShowOfflineConflicts(false); void offlineSync.refreshCounts(); }}
      />
      <div
        dir="ltr"
        className="h-dvh overflow-hidden bg-[#f1f4f8]"
        style={{ textAlign: "left" }}
      >
        {!isCompactPOS && (
          <div
            className="flex"
            style={{
              height: "125vh",
              transform: "scale(0.8)",
              transformOrigin: "top left",
              width: "125vw",
            }}
          >
            <POSActionRail {...actionRailProps} />

            <main className="flex min-w-0 flex-1 flex-col p-2">
              <POSHeader
                onAddItem={canCreateItem ? handleOpenCreateItem : undefined}
                search={search}
                setSearch={setSearch}
                onScan={handleScan}
                scanInputRef={scanInputRef}
              />

              <div className="min-h-0 flex-1 overflow-y-auto px-0 py-4">
                <ProductGrid
                  products={filteredProducts}
                  bundles={visibleBundles}
                  onAddBundle={handleBundleCard}
                  addToCart={addToCart}
                  layout={gridLayout}
                  loading={productsLoading}
                  onEditProduct={handleEditProductFromPOS}
                />
              </div>
            </main>

            <CategorySection
              categorySearch={categorySearch}
              setCategorySearch={setCategorySearch}
              categoryOptions={categoryOptions}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              totalCount={searchedProducts.length + searchedBundles.length}
            />

            <POSSidebar variant="panel" {...sidebarSharedProps} />
          </div>
        )}

        {isCompactPOS && !isStackedPOS && (
          // Tablet landscape (1024-1199px): keep the side-by-side workflow,
          // just as a real (non-scaled) layout with a narrower, always-
          // visible cart panel. Product grid is already fluid (auto-fill),
          // so it naturally lands around 3-4 columns in the space left.
          <div className="flex h-full min-h-0">
            <POSActionRail {...actionRailProps} />

            <main className="flex min-w-0 flex-1 flex-col p-2">
              <POSHeader
                onAddItem={canCreateItem ? handleOpenCreateItem : undefined}
                search={search}
                setSearch={setSearch}
                onScan={handleScan}
                scanInputRef={scanInputRef}
              />

              <div className="min-h-0 flex-1 overflow-y-auto px-0 py-4">
                <ProductGrid
                  products={filteredProducts}
                  bundles={visibleBundles}
                  onAddBundle={handleBundleCard}
                  addToCart={addToCart}
                  layout={gridLayout}
                  loading={productsLoading}
                  onEditProduct={handleEditProductFromPOS}
                />
              </div>
            </main>

            <CategorySection
              categorySearch={categorySearch}
              setCategorySearch={setCategorySearch}
              categoryOptions={categoryOptions}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              totalCount={searchedProducts.length + searchedBundles.length}
            />

            <POSSidebar variant="panel-narrow" {...sidebarSharedProps} />
          </div>
        )}

        {isStackedPOS && (
          // Tablet portrait (768-1023px) + mobile (<768px): product
          // browsing takes the full width; cart collapses to a sticky bar
          // that opens a bottom sheet. Same pattern at both widths -- the
          // fluid ProductGrid naturally shows denser columns as width grows.
          <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-2 py-2">
              <button
                type="button"
                onClick={() => setPosMenuOpen(true)}
                aria-label="Menu"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#081b3f] transition hover:bg-slate-100"
              >
                <Menu size={22} />
              </button>
              <span className="flex-1 truncate text-base font-bold text-[#081b3f]">
                POS
              </span>
            </div>

            <div className="border-b border-slate-200 bg-white p-2">
              <POSHeader
                onAddItem={canCreateItem ? handleOpenCreateItem : undefined}
                search={search}
                setSearch={setSearch}
                onScan={handleScan}
                scanInputRef={scanInputRef}
              />
            </div>

            <CategoryChipsBar
              categorySearch={categorySearch}
              setCategorySearch={setCategorySearch}
              categoryOptions={categoryOptions}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              totalCount={searchedProducts.length + searchedBundles.length}
            />

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] pt-3">
              <ProductGrid
                products={filteredProducts}
                bundles={visibleBundles}
                onAddBundle={handleBundleCard}
                addToCart={addToCart}
                layout={gridLayout}
                onEditProduct={handleEditProductFromPOS}
              />
            </div>

            <button
              type="button"
              onClick={() => setCartSheetOpen(true)}
              className="fixed inset-x-0 bottom-0 z-40 flex min-h-14 pb-[max(0px,env(safe-area-inset-bottom))] items-center justify-between gap-3 border-t border-slate-300 bg-[#0146AD] px-4 text-white shadow-[0_-4px_12px_rgba(0,0,0,0.18)]"
            >
              <span className="flex items-center gap-2 text-sm font-bold">
                <ShoppingCart size={20} />
                {cart.length} item{cart.length === 1 ? "" : "s"}
              </span>
              <span className="text-base font-bold">
                {tenantCurrency} {formatMoney(browsedInvoiceTotal(browsingInvoiceFull, grandTotal))}
              </span>
              <span className="rounded-md bg-white/15 px-3 py-2 text-sm font-bold">
                View Cart
              </span>
            </button>

            {posMenuOpen && (
              <div className="fixed inset-0 z-[80] flex">
                <div className="h-full">
                  <POSActionRail {...stackedActionRailProps} />
                </div>
                <div
                  className="flex-1 bg-black/40"
                  onClick={() => setPosMenuOpen(false)}
                />
              </div>
            )}

            {cartSheetOpen && (
              <div className="fixed inset-0 z-50 flex flex-col justify-end">
                <div
                  className="flex-1 bg-black/40"
                  onClick={() => setCartSheetOpen(false)}
                />
                <div className="flex h-[85vh] w-full flex-col rounded-t-2xl bg-white shadow-[0_-8px_30px_rgba(0,0,0,0.25)]">
                  <POSSidebar
                    variant="sheet"
                    onClose={() => setCartSheetOpen(false)}
                    {...sidebarSharedProps}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <BatchPickerModal
          open={!!batchPromptProduct}
          onClose={() => setBatchPromptProduct(null)}
          productId={batchPromptProduct?.id}
          productName={batchPromptProduct?.name}
          onSelect={(batch) => {
            if (batchPromptProduct) {
              commitAddToCart(
                batchPromptProduct,
                batch.id,
                batch.batch_no,
                batch.expiry_date,
                batch.purchase_cost,
                batch,
              );
            }
            setBatchPromptProduct(null);
          }}
        />

        <SelectInventoryUnitsModal
          open={!!unitSelectTarget}
          onClose={() => setUnitSelectTarget(null)}
          productId={unitSelectTarget ? Number(unitSelectTarget.id) : null}
          productName={
            unitSelectTarget
              ? String(unitSelectTarget.name || unitSelectTarget.product_name || "")
              : ""
          }
          trackingMode={unitSelectTarget?.tracking_mode === "imei" ? "imei" : "serial"}
          existingUnitIds={
            Array.isArray(unitSelectTarget?.unit_ids)
              ? unitSelectTarget.unit_ids
              : undefined
          }
          onSave={handleUnitSelectionSaved}
        />

        <MoreSalesInfoModal
          open={showSalesInfo}
          value={salesInfo}
          onChange={setSalesInfo}
          onClose={() => setShowSalesInfo(false)}
          employees={employees}
          selectedEmployee={selectedEmployee}
          onEmployeeSelect={handleSelectEmployee}
        />

        <RightDrawer
          open={openDrawer}
          onClose={() => setOpenDrawer(false)}
          title={productDrawerMode === "create" ? "Create Item" : "Edit Item"}
          submitLabel={productDrawerMode === "create" ? "CREATE" : "UPDATE"}
          onSubmit={handleProductFormSubmit}
        >
          <ItemForm
            key={`${productDrawerMode}-${editingProduct?.id ?? "new"}-${productFormKey}`}
            mode={productDrawerMode}
            initialData={editingProduct}
            setFormData={setProductFormData}
          />
        </RightDrawer>

        <CustomerModal
          open={showCustomer}
          onClose={() => setShowCustomer(false)}
          onSelect={setSelectedCustomer}
          customers={customers}
          onNewCustomer={() => {
            setShowCustomer(false);
            setShowNewCustomer(true);
          }}
        />

        <CustomerCreationDrawer
          open={showNewCustomer}
          onClose={() => setShowNewCustomer(false)}
          onCreated={(customer) => {
            setSelectedCustomer(customer);
            setShowNewCustomer(false);
            loadCustomers();
          }}
        />

        <EmployeeModal
          open={showEmployee}
          onClose={() => setShowEmployee(false)}
          onSelect={handleSelectEmployee}
          employees={employees}
          onNewEmployee={canAddEmployee ? () => {
            setShowEmployee(false);
            setShowNewEmployee(true);
          } : undefined}
        />

        <EmployeeCreationDrawer
          open={showNewEmployee}
          onClose={() => setShowNewEmployee(false)}
          onCreated={async (employee) => {
            setShowNewEmployee(false);
            const allowed = await loadEmployees();
            // A new employee is billable only once it is assigned to this account.
            if (allowed.some((row: any) => row.id === employee?.id)) handleSelectEmployee(employee);
          }}
        />

        <HoldInvoiceModal
          open={showHoldInvoice}
          onClose={() => setShowHoldInvoice(false)}
          onDone={handleHoldInvoice}
        />

        <RecallHoldModal
          open={showRecall}
          onClose={() => setShowRecall(false)}
          holds={heldInvoices}
          onRecall={handleRecallHold}
          onDelete={handleDeleteHold}
        />

        <QuickPaymentModal
          open={showQuickPayment}
          onClose={() => setShowQuickPayment(false)}
        />

        <InvoiceHistoryModal
          open={showInvoiceHistory}
          onClose={() => setShowInvoiceHistory(false)}
        />

        <PrinterTypeDialog
          open={Boolean(reprintTarget)}
          onClose={() => setReprintTarget(null)}
          onSelect={handleExecuteReprint}
          forceMode="thermal"
        />

        <CartItemEditModal
          item={editingCartItem}
          offerPreview={editingCartItem?.id ? offerPreviews[editingCartItem.id] : undefined}
          onClose={() => setEditingCartItem(null)}
          onDone={updateCartItem}
        />
      </div>

      {showPaymentPage && (
        <POSPaymentPage
          total={grandTotal}
          customerName={selectedCustomer?.name || "Cash Sale"}
          customer={selectedCustomer}
          customers={customers}
          onCustomerChange={setSelectedCustomer}
          employee={selectedEmployee}
          salesInfo={salesInfo}
          cart={cart}
          declinedOfferCampaignIds={declinedOfferCampaignIds}
          selectedBundleIds={selectedBundleIds}
          pricingCart={pricingCart}
          onCartAdjusted={setCart}
          onBack={() => setShowPaymentPage(false)}
          onSaved={() => {
            setCart([]);
            setCartUndoStack([]);
            setCartRedoStack([]);
            setShowPaymentPage(false);
            refreshNextInvoiceNo();
            loadStockByLocation(salesInfo.stockLocationId);
          }}
        />
      )}
    </>
  );
}

function CartItemEditModal({
  item,
  offerPreview,
  onClose,
  onDone,
}: {
  item: any | null;
  offerPreview?: OfferPreview;
  onClose: () => void;
  onDone: (item: any) => void;
}) {
  const [form, setForm] = useState({
    price: "0",
    qty: "1",
    unit: "Nos",
    discountPct: "0",
    discountAmount: "0.00",
    specification: "",
  });

  useEffect(() => {
    if (!item) return;
    const price = Number(item.price || item.rate || 0);
    const qty = Number(item.qty || 0);
    const discountPct = Number(item.discount_pct || 0);
    const amount = price * qty;

    setForm({
      price: String(price),
      qty: String(qty),
      unit: item.unit || "Nos",
      discountPct: String(discountPct),
      discountAmount: ((amount * discountPct) / 100).toFixed(currencyDecimals()),
      specification: item.specification || "",
    });
  }, [item]);

  const safePriceNum = Math.max(Number(form.price || 0) || 0, 0);
  const safeQtyNum = Math.max(Number(form.qty || 0) || 0, 0);
  const amount = safePriceNum * safeQtyNum;
  const itemName = item?.name || item?.product_name || "Item";

  const recalcDiscountAmount = (priceVal: string, qtyVal: string, pctVal: string) => {
    const lineAmt = Math.max(Number(priceVal || 0) || 0, 0) * Math.max(Number(qtyVal || 0) || 0, 0);
    const pct = Math.min(Math.max(Number(pctVal || 0) || 0, 0), 100);
    return ((lineAmt * pct) / 100).toFixed(currencyDecimals());
  };

  const updateDiscountPct = (value: string) => {
    if (value === "") {
      setForm((prev) => ({ ...prev, discountPct: "", discountAmount: (0).toFixed(currencyDecimals()) }));
      return;
    }
    const raw = Number(value);
    if (Number.isNaN(raw)) return;
    const pct = Math.min(Math.max(raw, 0), 100);
    setForm((prev) => ({
      ...prev,
      discountPct: raw !== pct ? String(pct) : value,
      discountAmount: ((amount * pct) / 100).toFixed(currencyDecimals()),
    }));
  };

  const updateDiscountAmount = (value: string) => {
    if (value === "") {
      setForm((prev) => ({ ...prev, discountAmount: "", discountPct: "0" }));
      return;
    }
    const raw = Number(value);
    if (Number.isNaN(raw)) return;
    const clampedAmt = Math.min(Math.max(raw, 0), amount);
    const pct = amount > 0 ? (clampedAmt / amount) * 100 : 0;
    setForm((prev) => ({
      ...prev,
      discountAmount: raw !== clampedAmt ? clampedAmt.toFixed(currencyDecimals()) : value,
      discountPct: pct.toFixed(2),
    }));
  };

  const handleDone = () => {
    if (!item) return;
    const editedPrice = Math.max(Number(form.price || 0) || 0, 0);
    const editedQty = Math.max(Number(form.qty || 0) || 0, 0);
    const editedPct = Math.min(Math.max(Number(form.discountPct || 0) || 0, 0), 100);

    onDone({
      ...item,
      price: editedPrice,
      rate: editedPrice,
      qty: editedQty,
      unit: form.unit || "Nos",
      discount_pct: editedPct,
      specification: form.specification,
    });
  };

  const fieldCls =
    "h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
  const labelCls = "text-xs font-semibold text-[#081b3f]";

  return (
    <CommonModal
      open={Boolean(item)}
      onClose={onClose}
      title="Edit"
      width="max-w-md"
    >
      <div className="space-y-3">
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
          <p className="font-semibold text-[#081b3f]">{itemName}</p>
          {item?.batch_no ? (
            <p className="mt-0.5 text-xs text-slate-500">
              Batch:{" "}
              <span className="font-medium text-[#0146AD]">
                {item.batch_no}
              </span>
              {item?.expiry_date ? ` · Expiry: ${item.expiry_date}` : ""}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-400">
              No batch (not batch-tracked)
            </p>
          )}
        </div>

        {offerPreview?.applies ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <p className="font-semibold">
              Offer: {offerPreview.campaign_name || "Campaign"} — Normal {formatMoney(offerPreview.normal_rate)} to Rate {offerPreview.offer_rate ?? "-"}
              {offerPreview.offer_percent != null ? ` (${offerPreview.offer_percent}% off)` : ""}
            </p>
            {offerPreview.offer_rate != null && (
              <p className="mt-0.5">
                Discount: {formatMoney(offerPreview.normal_rate - offerPreview.offer_rate)}/unit
              </p>
            )}
            {offerPreview.normal_qty > 0 ? (
              <p className="mt-0.5">
                Partial: {offerPreview.eligible_qty} qty at offer rate, {offerPreview.normal_qty} qty at normal rate
                (cap reached).
              </p>
            ) : (
              <p className="mt-0.5">Eligible qty: {offerPreview.eligible_qty}</p>
            )}
          </div>
        ) : offerPreview && offerPreview.reason === "limit_exhausted" ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Offer cap already used for this customer. Normal rate applies.
          </div>
        ) : null}

        <label className="block space-y-2">
          <span className={labelCls}>Rate (Exc Rate)</span>
          <input
            type="number"
            min="0"
            step={moneyStep()}
            value={form.price}
            onChange={(event) => {
              const raw = event.target.value;
              const nextPrice = raw !== "" && Number(raw) < 0 ? "0" : raw;
              setForm((prev) => ({
                ...prev,
                price: nextPrice,
                discountAmount: recalcDiscountAmount(nextPrice, prev.qty, prev.discountPct),
              }));
            }}
            className={fieldCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-2">
            <span className={labelCls}>Quantity</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.qty}
              onChange={(event) => {
                const raw = event.target.value;
                const nextQty = raw !== "" && Number(raw) < 0 ? "0" : raw;
                setForm((prev) => ({
                  ...prev,
                  qty: nextQty,
                  discountAmount: recalcDiscountAmount(prev.price, nextQty, prev.discountPct),
                }));
              }}
              className={fieldCls}
            />
          </label>

          <label className="block space-y-2">
            <span className={labelCls}>Unit</span>
            <Select
              value={form.unit}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, unit: event.target.value }))
              }
              className={fieldCls}
            >
              {[form.unit, "Nos", "Pcs", "Kg", "Ltr", "Cm", "Sq.Cm"]
                .filter(Boolean)
                .filter((unit, index, units) => units.indexOf(unit) === index)
                .map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
            </Select>
          </label>
        </div>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Percentage</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.discountPct}
            onChange={(event) => updateDiscountPct(event.target.value)}
            className={fieldCls}
          />
          {offerPreview?.applies && Number(form.discountPct || 0) > 0 ? (
            <span className="block text-xs font-medium text-red-600">
              Manual discount + campaign offer cannot combine on same line. Server will reject this.
            </span>
          ) : null}
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Amount</span>
          <input
            type="number"
            min="0"
            step={moneyStep()}
            value={form.discountAmount}
            onChange={(event) => updateDiscountAmount(event.target.value)}
            className={fieldCls}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Specification</span>
          <textarea
            value={form.specification}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                specification: event.target.value,
              }))
            }
            placeholder="Specification"
            className={`${fieldCls} min-h-14 resize-none py-2`}
          />
        </label>
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-md bg-red-500 px-5 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-9 rounded-md bg-[#0146AD] px-7 text-sm font-bold text-white transition hover:bg-[#003f98]"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}

function POSActionRail({
  onHome,
  onResetCart,
  onFullscreen,
  isFullscreen,
  onSalesReport,
  onSalesReturnReport,
  gridLayout,
  onSelectLayout,
  onQuickPayment,
  onInvoiceHistory,
}: {
  onHome: () => void;
  onResetCart: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  onSalesReport: () => void;
  onSalesReturnReport: () => void;
  gridLayout: "compact" | "normal" | "large";
  onSelectLayout: (layout: "compact" | "normal" | "large") => void;
  onQuickPayment: () => void;
  onInvoiceHistory: () => void;
}) {
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);
  // Quick Payment is hidden for everyone: it posts a GL-only Payment voucher that never
  // reaches the POS shift's cash movements, so the drawer count would show a false variance.
  // Re-enable only once it goes through the shift payout workflow (needs an open shift).
  const QUICK_PAYMENT_ENABLED = false;

  const actions: {
    label: string;
    icon: ComponentType<{ size?: number; strokeWidth?: number }>;
    onClick: () => void;
    disabled?: boolean;
  }[] = [
    { label: "Home", icon: Home, onClick: onHome },
    { label: "Reset Cart", icon: SlashedCartIcon, onClick: onResetCart },
    {
      label: isFullscreen ? "Exit Fullscreen" : "Fullscreen",
      icon: isFullscreen ? Minimize2 : Maximize2,
      onClick: onFullscreen,
    },
    { label: "Sales Report", icon: BarChart3, onClick: onSalesReport },
    {
      label: "Sales Return Report",
      icon: ArrowLeft,
      onClick: onSalesReturnReport,
    },
    ...(QUICK_PAYMENT_ENABLED
      ? [{ label: "Quick Payment", icon: Wallet, onClick: onQuickPayment }]
      : []),
    { label: "Invoice History", icon: History, onClick: onInvoiceHistory },
    {
      label: "Select Layout",
      icon: LayoutGrid,
      onClick: () => setLayoutOpen((open) => !open),
    },
  ];

  return (
    <aside className="flex h-full w-18 shrink-0 flex-col items-center border-r border-slate-200 bg-white py-2.5">
      <div className="relative flex flex-1 flex-col items-center gap-8.5">
        {actions.map(({ label, icon: Icon, onClick, disabled }) => (
          <div key={label} className="relative">
            <button
              type="button"
              onClick={disabled ? undefined : onClick}
              onMouseEnter={() => setHoveredAction(label)}
              onMouseLeave={() =>
                setHoveredAction((current) =>
                  current === label ? null : current,
                )
              }
              onFocus={() => setHoveredAction(label)}
              onBlur={() =>
                setHoveredAction((current) =>
                  current === label ? null : current,
                )
              }
              disabled={disabled}
              aria-label={label}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#0146AD]"
            >
              <Icon size={23} strokeWidth={3} />
            </button>
            {hoveredAction === label && (
              <div className="pointer-events-none absolute left-[46px] top-1/2 z-[70] -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-100 shadow-lg">
                {label}
              </div>
            )}
          </div>
        ))}

        {layoutOpen && (
          <div className="absolute bottom-0 left-13.5 z-50 w-59 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_16px_38px_rgba(15,23,42,0.22)]">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-bold text-[#081b3f]">Select Layout</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                Change product grid size
              </p>
            </div>

            <div className="space-y-1 p-2">
              {[
                { key: "compact", label: "Compact Grid", hint: "More items" },
                { key: "normal", label: "Normal Grid", hint: "Default" },
                { key: "large", label: "Large Grid", hint: "Bigger cards" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    onSelectLayout(
                      option.key as "compact" | "normal" | "large",
                    );
                    setLayoutOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition hover:bg-slate-50 ${
                    gridLayout === option.key
                      ? "bg-blue-50 text-[#0146AD]"
                      : "text-[#081b3f]"
                  }`}
                >
                  <LayoutPreviewIcon
                    variant={option.key as "compact" | "normal" | "large"}
                    active={gridLayout === option.key}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">
                      {option.label}
                    </span>
                    <span className="block text-[11px] font-medium text-slate-400">
                      {option.hint}
                    </span>
                  </span>
                  {gridLayout === option.key && (
                    <span className="rounded-full bg-[#0146AD] px-2 py-0.5 text-[10px] font-bold text-white">
                      ON
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function LayoutPreviewIcon({
  variant,
  active,
}: {
  variant: "compact" | "normal" | "large";
  active: boolean;
}) {
  const cells = {
    compact: 9,
    normal: 6,
    large: 4,
  }[variant];

  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-md border ${
        active
          ? "border-[#0146AD] bg-white text-[#0146AD]"
          : "border-slate-200 bg-slate-50 text-slate-400"
      }`}
    >
      <span
        className={`grid gap-0.5 ${
          variant === "large" ? "grid-cols-2" : "grid-cols-3"
        }`}
      >
        {Array.from({ length: cells }).map((_, index) => (
          <span
            key={index}
            className="block h-1.5 w-1.5 rounded-[1px] bg-current"
          />
        ))}
      </span>
    </span>
  );
}

function SlashedCartIcon({
  size = 29,
  strokeWidth = 3,
}: {
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 3l18 18M3.8 6h2.6l2.1 9.2h8.3c.9 0 1.7-.6 2-1.4l1.1-3.5H8.1M9.2 19.2h.1M17.2 19.2h.1"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CategorySection({
  categorySearch,
  setCategorySearch,
  categoryOptions,
  selectedCategory,
  onSelectCategory,
  totalCount,
}: {
  categorySearch: string;
  setCategorySearch: (value: string) => void;
  categoryOptions: { key: string; name: string; count: number }[];
  selectedCategory: string;
  onSelectCategory: (value: string) => void;
  totalCount: number;
}) {
  const term = categorySearch.trim().toLowerCase();
  const visibleCategories = categoryOptions.filter((category) =>
    category.name.toLowerCase().includes(term),
  );

  return (
    <aside className="h-full w-63.75 shrink-0 border-l border-r border-slate-200 bg-white p-3">
      <h2 className="mb-3 text-base font-bold text-[#081b3f]">Categories</h2>

      <div className="relative mb-3">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <input
          value={categorySearch}
          onChange={(event) => setCategorySearch(event.target.value)}
          placeholder="Search category..."
          className="h-10 w-full cursor-text rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm caret-[#0146AD] outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
        />
      </div>

      <div className="space-y-2 overflow-y-auto pb-3">
        {!term && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              selectedCategory === ""
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
            }`}
          >
            <span>All Items</span>

            <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {totalCount}
            </span>
          </button>
        )}

        {visibleCategories.map((category) => (
          <button
            key={category.key}
            type="button"
            onClick={() => onSelectCategory(category.key)}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.key)
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
            }`}
          >
            <span className="truncate">{category.name}</span>

            <span className="ml-2 rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {category.count}
            </span>
          </button>
        ))}

        {visibleCategories.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">
            No categories found
          </div>
        )}
      </div>
    </aside>
  );
}

// Same data/selection logic as CategorySection (search + select) but laid
// out as a horizontally-scrolling chip row for the mobile/tablet-portrait
// stacked layout, where a permanent vertical category sidebar would eat
// into the full-width product browsing area.
function CategoryChipsBar({
  categorySearch,
  setCategorySearch,
  categoryOptions,
  selectedCategory,
  onSelectCategory,
  totalCount,
}: {
  categorySearch: string;
  setCategorySearch: (value: string) => void;
  categoryOptions: { key: string; name: string; count: number }[];
  selectedCategory: string;
  onSelectCategory: (value: string) => void;
  totalCount: number;
}) {
  const term = categorySearch.trim().toLowerCase();
  const visibleCategories = categoryOptions.filter((category) =>
    category.name.toLowerCase().includes(term),
  );

  return (
    <div className="border-b border-slate-200 bg-white px-2 pb-2 pt-2">
      <div className="relative mb-2">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
        <input
          value={categorySearch}
          onChange={(event) => setCategorySearch(event.target.value)}
          placeholder="Search category..."
          className="h-10 w-full cursor-text rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm caret-[#0146AD] outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {!term && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-sm font-semibold transition ${
              selectedCategory === ""
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span>All Items</span>
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[11px]">
              {totalCount}
            </span>
          </button>
        )}

        {visibleCategories.map((category) => (
          <button
            key={category.key}
            type="button"
            onClick={() => onSelectCategory(category.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.key)
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span className="max-w-[140px] truncate">{category.name}</span>
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[11px]">
              {category.count}
            </span>
          </button>
        ))}

        {term && visibleCategories.length === 0 && (
          <span className="shrink-0 text-sm text-slate-400">No categories found</span>
        )}
      </div>
    </div>
  );
}

type SalesInfo = {
  date: string;
  employee: string;
  stockLocation: string;
  stockLocationId: number | null;
};

function MoreSalesInfoModal({
  open,
  value,
  onChange,
  onClose,
  employees,
  selectedEmployee,
  onEmployeeSelect,
}: {
  open: boolean;
  value: SalesInfo;
  onChange: (value: SalesInfo) => void;
  onClose: () => void;
  employees: any[];
  selectedEmployee: any;
  onEmployeeSelect: (employee: any | null) => void;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const update = (key: keyof SalesInfo, nextValue: string) => {
    onChange({ ...value, [key]: nextValue });
  };

  const employeeOptions = [
    "Default",
    ...employees
      .map((employee) => employee.name || employee.employee_name)
      .filter(Boolean),
  ];

  const updateEmployee = (nextValue: string) => {
    if (nextValue === "Default") {
      onEmployeeSelect(null);
      onChange({ ...value, employee: "Default" });
      return;
    }

    const employee = employees.find(
      (item) => (item.name || item.employee_name) === nextValue,
    );

    onEmployeeSelect(employee || null);
    onChange({ ...value, employee: nextValue });
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-1000 flex justify-end bg-black/30 backdrop-blur-sm">
      <aside className="flex h-full w-full max-w-117.5 flex-col bg-white shadow-xl">
        <header className="flex items-center justify-between bg-[#24395d] px-4 py-3 text-white">
          <h2 className="text-sm font-semibold">More Sales Info</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-white/10"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          <InfoInput
            label="Date"
            type="date"
            value={value.date}
            onChange={(nextValue) => update("date", nextValue)}
          />

          <InfoSelect
            label="Employee"
            value={
              selectedEmployee?.name ||
              selectedEmployee?.employee_name ||
              value.employee
            }
            options={employeeOptions}
            onChange={updateEmployee}
          />

          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-[#263955]">Stock Location</span>
            <input
              value={value.stockLocation || "Not set"}
              readOnly
              disabled
              className="input"
              title="Change your stock location from a Sales page header"
            />
          </label>
        </div>

        <footer className="flex gap-3 bg-[#24395d] p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-md bg-[#0146AD] py-2 text-sm font-semibold text-white transition hover:bg-[#003f98]"
          >
            Done
          </button>
        </footer>
      </aside>
    </div>
  );
}

function InfoInput({
  label,
  type = "text",
  value,
  onChange,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#263955]">
        {label}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input"
      />
    </label>
  );
}

function InfoSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#263955]">
        {label}
      </span>

      <Select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input bg-white"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </label>
  );
}

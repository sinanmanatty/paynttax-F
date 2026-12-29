import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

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


import {
  CustomerModal,
  EmployeeModal,
  HoldInvoiceModal,
  RecallHoldModal,
} from "../../components/POS/modals";
import type { HoldItem } from "../../components/POS/RecallHoldModal";

import POSPaymentPage from "../../components/payment/POSPaymentPage";
import { posCheckoutStore } from "../../components/payment/checkoutIdempotency";
import { getDocumentPriceApprovals } from "../../services/inventory/uomV3Service";
import { enteredRate, offerPreviewKey, previewPrice, selectedPreviewRewardLines, setOfferApplied } from "../../services/billing/promotionSelection";
import BatchPickerModal from "../../components/Billing/BatchPickerModal";
import SelectInventoryUnitsModal from "../../components/Billing/SelectInventoryUnitsModal";
import { getAvailableInventoryUnits } from "../../services/inventory/inventoryUnitService";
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
  getBatches,
  resolveBatchForSale,
  getBatchByBarcode,
  type Batch,
} from "../../services/inventory/batchService";
import { getAllBundles, getBundleByBarcode, type Bundle } from "../../services/inventory/bundleService";
import { bundleAllocatedRate, bundlePriceScale, comboEndedMessage, comboExtraMessage } from "../../services/inventory/bundleCart";
import { getStockReport } from "../../services/inventory/StockService";
import { getCategories } from "../../services/creations/categoryService";
import { getStockLocationPreference } from "../../services/creations/stockLocationService";
import { getEmployeeSelection } from "../../services/creations/employeeService";
import { getAllCustomers } from "../../services/creations/customerService";
import {
  getInvoiceById,
  type InvoiceOut,
} from "../../services/billing/invoiceService";
import { findProductByBarcode } from "../../utils/barcodeMatch";
import { getPaymentBlock } from "./posCheckoutGuards";
import { useOfflineSync } from "../../offline/useOfflineSync";
import OfflineConflictsModal from "../../components/offline/OfflineConflictsModal";
import TerminalSetupModal from "../../components/offline/TerminalSetupModal";
import { getTerminalId, isNetworkFailure } from "../../offline/offlineBilling";
import { withOfflineCopy } from "../../offline/offlineCopy";
import { outOfReach } from "../../offline/serverReach";
import { lessPending, pendingOfferUsage, pendingOfflineQuantities } from "../../offline/offlineStock";
import {
  companyNow, localBatchByBarcode, localBatchResolution, localBundleByBarcode, packListPrice, packNormalPrice,
  packOfferBase, readPosPack, refreshPosPack, removedComboRate, validBatchesForSale, type PosPack,
} from "../../offline/posPack";
import { listPriceFrom } from "../../components/Billing/usePriceListResolver";
import { localOfferPreviews } from "../../offline/localOffers";
import { loadBanks as keepBanks, loadPaymentModeLedgers as keepPaymentModes } from "../../offline/paymentCopies";
import { blockEditWhileBrowsing, browsedInvoiceTotal, createBrowseStash, type ActiveSaleSnapshot } from "./posBrowseStash";
import { round4 } from "../../utils/taxCalculation";
import { resolveBatchPrice, type BatchPricingSource } from "../../utils/batchPricing";
import { calcPreviewSalesLine, registerMarginProducts } from "../../utils/marginPreview";
import { useOfferPreviews, type LocalOfferPreviews } from "../../components/hooks/useOfferPreviews";
import { useCartPromotionPreviews } from "../../components/hooks/useCartPromotionPreviews";
import { ANSWER_LIMIT_MS, usePosListPrices } from "../../components/hooks/usePosListPrices";
import { formatMoney } from "../../utils/currency";
import { POS_GRID_LAYOUT_STORAGE_KEY, todayISO, extractRows, normalizeProduct } from "./pos/posHelpers";
import { usePosCatalog } from "./pos/usePosCatalog";
import { POSStackedLayout, POSWideLayout } from "./pos/POSLayouts";
import { addProductLine, changeLineQty, editedCartLine, getUnsellableReason, isStockTracked, isUnitTracked, makeLineKey, setComboLineQty } from "./pos/posCartRules";
import { usePosHolds } from "./pos/usePosHolds";
import { usePosInvoiceLists } from "./pos/usePosInvoiceLists";
import { findInvoiceByQuery, mapInvoiceToCart, nextInvoiceStep, previousInvoiceStep, type BrowseStep } from "./pos/invoiceBrowseNav";
import CartItemEditModal from "./pos/CartItemEditModal";
import MoreSalesInfoModal, { type SalesInfo } from "./pos/MoreSalesInfoModal";
import { useTill } from "../../components/POS/till/useTill";
import { OpenCounterModal, TillPanel } from "../../components/POS/till/TillModals";


export default function POS() {
  const offlineSync = useOfflineSync();
  const [showOfflineConflicts, setShowOfflineConflicts] = useState(false);
  const [showTerminalSetup, setShowTerminalSetup] = useState(false);
  const [terminalId, setTerminalIdState] = useState(() => getTerminalId());
  // Billing counters (2026-12-25): only when the company has added counters; otherwise none of this shows.
  const till = useTill({
    online: offlineSync.online,
    pendingOffline: offlineSync.pending,
    onTerminalChange: (id) => {
      setTerminalIdState(id);
      void offlineSync.runSync();
    },
  });
  const [showOpenCounter, setShowOpenCounter] = useState(false);
  const [showTillPanel, setShowTillPanel] = useState(false);
  const askedToOpenCounter = useRef(false);
  useEffect(() => {
    if (till.needsOpen && !askedToOpenCounter.current) {
      askedToOpenCounter.current = true;
      setShowOpenCounter(true);
    }
  }, [till.needsOpen]);
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const canAddEmployee = useAuthStore((state) => canManageEmployees(state.role, state.permissions));
  const canCreateItem = useAuthStore((state) => canWrite(state.role, state.permissions, "ITEM"));
  const canUseSerializedInventory = businessCategory === "HYPERMARKET";
  const navigate = useNavigate();
  const { currencySymbol: tenantCurrency, companyName: tenantCompanyName } = usePrintCompanyProfile();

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
  const [cart, setCartState] = useState<any[]>([]);
  // The cart as it is now. Server answers (batch check, list price) come in between two renders, so every cart
  // change starts from this one, never from a render's `cart`: a second quick tap would overwrite the first.
  const latestCart = useRef(cart);
  const setCart = useCallback((nextCart: any[]) => {
    latestCart.current = nextCart;
    setCartState(nextCart);
  }, []);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const { heldInvoices, addHold, removeHold } = usePosHolds();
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
  const { posInvoices, allRecentInvoices, nextInvoiceNo, refreshNextInvoiceNo } = usePosInvoiceLists();
  const [showInvoiceHistory, setShowInvoiceHistory] = useState(false);
  const [reprintTarget, setReprintTarget] = useState<InvoiceOut | null>(null);
  const [browsingInvoiceFull, setBrowsingInvoiceFull] = useState<InvoiceOut | null>(null);
  const { openPrintForm } = usePrintModal();
  const banks = usePrintableBanks();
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
  // The Hold list entry of the sale on screen, when a minimum-price request was sent for it.
  const [priceHoldId, setPriceHoldId] = useState<string | null>(null);

  // The sale left the screen (held, saved, cleared): the next one gets its own checkout key.
  useEffect(() => {
    if (cart.length) return;
    posCheckoutStore.releaseKey();
    const timer = setTimeout(() => setPriceHoldId(null), 0);
    return () => clearTimeout(timer);
  }, [cart.length]);

  // Without internet the POS answers from what it keeps (offline/posPack.ts): the POS pack (price-list prices,
  // product offers, the company's time zone) and the batches in stock.
  const packRef = useRef<PosPack | null>(null);
  // Raised each time a pack is read, so what is drawn from it (the tiles' prices) is drawn again.
  const [packReadAt, setPackReadAt] = useState(0);
  const batchesRef = useRef<Batch[]>([]);
  const pendingBatchesRef = useRef(new Map<number, number>());
  const offlineCartRef = useRef<any[]>(cart);
  offlineCartRef.current = cart;
  const companyClock = () => companyNow(packRef.current?.timezone);
  const companyToday = () => companyClock().slice(0, 10);
  // The product offers of the sale worked out here when the server cannot be reached (offline/localOffers.ts).
  const localOffers: LocalOfferPreviews = async (lines, customerId, declined) => {
    const pack = packRef.current;
    const pendingUsage = await pendingOfferUsage();
    return localOfferPreviews({
      pack, lines, customerId, declined, now: companyClock(), pendingUsage,
      base: (productId) => packOfferBase(pack, productId, customerId),
      normal: (productId) => packNormalPrice(pack, productId, customerId),
      comboRate: (line) => removedComboRate(pack, bundles.find((row) => Number(row.id) === Number(line.bundle_id)),
        Number(line.product_id)),
      cartRate: (line) => {
        const rows = offlineCartRef.current.filter((row) =>
          offerPreviewKey(row.id, row.bundle_id, row.bundle_instance_id, row.sales_unit_id) === line.preview_key);
        const qty = rows.reduce((sum, row) => sum + Number(row.qty || 0), 0);
        return qty ? rows.reduce((sum, row) => sum + Number(row.price ?? row.rate ?? 0) * Number(row.qty || 0), 0) / qty : 0;
      },
    });
  };

  // Display-only Offer Campaigns preview -- see useOfferPreviews.ts.
  // create_invoice always re-resolves every line itself (existing
  // authoritative pricing, unchanged); this only lets the cashier see the
  // same price/cap before Pay.
  const offerPreviews = useOfferPreviews(
    browsingInvoiceId == null ? cart.map((item) => ({ product_id: item.id, qty: item.qty, sales_unit_id: item.sales_unit_id, bundle_id: item.bundle_id, bundle_instance_id: item.bundle_instance_id })) : [],
    selectedCustomer?.id ?? null,
    declinedOfferCampaignIds,
    selectedBundleIds,
    "exclusive",
    localOffers,
  );
  const cartPromotionPreviews = useCartPromotionPreviews(
    browsingInvoiceId == null ? cart.map((item) => ({ product_id: item.id, qty: item.qty, sales_unit_id: item.sales_unit_id, bundle_id: item.bundle_id, bundle_instance_id: item.bundle_instance_id })) : [],
    selectedCustomer?.id ?? null,
    "exclusive",
    declinedOfferCampaignIds,
    selectedBundleIds,
    setSelectedBundleIds,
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
    void withOfflineCopy("stock-location", () => getStockLocationPreference())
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
    withOfflineCopy("products", () => getProducts())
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
    withOfflineCopy("bundles", () => getAllBundles()).then((response) => {
      if (!cancelled) setBundles(response.data.data);
    }).catch(() => {
      if (!cancelled) toast.error("Combo catalog unavailable. Check connection and BUNDLE permission.");
    });
    return () => { cancelled = true; };
  }, []);

  // The POS pack is asked for whenever the server can be reached (opening, reconnecting, every 10 minutes) and kept;
  // without the server the kept one is used.
  useEffect(() => {
    let alive = true;
    const load = () => (offlineSync.online ? refreshPosPack().catch(() => undefined) : Promise.resolve())
      .then(() => readPosPack())
      .then((pack) => {
        if (alive && pack) {
          packRef.current = pack;
          setPackReadAt(Date.now());
        }
      })
      .catch(() => undefined);
    void load();
    // The payment screen's modes and banks, kept once per opening: offline a sale can be paid by UPI, card or bank.
    if (offlineSync.online) for (const keep of [keepPaymentModes, keepBanks]) void keep().catch(() => undefined);
    const timer = offlineSync.online ? setInterval(() => void load(), 10 * 60_000) : null;
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [offlineSync.online]);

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
    withOfflineCopy(`stock:${locationId ? Number(locationId) : "all"}`,
      () => getStockReport(locationId ? Number(locationId) : undefined))
      .then(async (res) => {
        const raw = extractRows(res);
        const map = new Map<number, number>();
        (Array.isArray(raw) ? raw : []).forEach((row: any) => {
          const pid = Number(row.product_id);
          // UOM v3 S9: stock in non-sellable locations (damaged, expired) is not offered for sale.
          if (pid) map.set(pid, Number(row.sellable_stock ?? row.stock ?? 0));
        });
        // Bills saved offline and not sent yet are in neither the server's stock nor the kept copy.
        const pending = await pendingOfflineQuantities();
        pendingBatchesRef.current = pending.batches;
        setStockByProductId(lessPending(map, pending.products));
      })
      .catch(() => setStockByProductId(null));
    // The batches in stock, for picking one without internet (offline/posPack.ts).
    withOfflineCopy("batches", () => getBatches({ in_stock_only: true }))
      .then((res: any) => {
        const rows = res?.data?.data;
        if (Array.isArray(rows)) batchesRef.current = rows;
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadStockByLocation(salesInfo.stockLocationId);
  }, [loadStockByLocation, salesInfo.stockLocationId]);

  useEffect(() => {
    withOfflineCopy("categories", () => getCategories())
      .then((res) => {
        const raw = extractRows(res);

        setMasterCategories(Array.isArray(raw) ? raw : []);
      })
      .catch(() => {
        setMasterCategories([]);
      });
  }, []);

  // Only the employees this account may bill as (the server refuses any other),
  // so staff never see colleagues they are not assigned to.
  const loadEmployees = async (): Promise<any[]> => {
    try {
      const res = await withOfflineCopy("employee-selection", () => getEmployeeSelection());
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
      const res = await withOfflineCopy("customers", () => getAllCustomers({ direct_only: false }));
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

  const {
    productsForPos,
    searchedProducts,
    searchedBundles,
    visibleBundles,
    categoryOptions,
    filteredProducts,
  } = usePosCatalog({
    products,
    masterCategories,
    bundles,
    stockByProductId,
    canUseSerializedInventory,
    search,
    selectedCategory,
    setSelectedCategory,
  });







  // What a tile shows for an item: the price its new line gets from the customer's or the default price list, the
  // same answer usePosListPrices puts on the line (before tax; a list priced with tax does not apply). Items without
  // a list price keep their own price. Display only: the line still asks the server for its price when added.
  const tilePrices = useMemo(() => {
    const pack = packRef.current;
    const prices: Record<number, number> = {};
    if (!pack?.list_prices?.enabled) return prices;
    const customerId = Number(selectedCustomer?.id) > 0 ? Number(selectedCustomer?.id) : undefined;
    for (const product of filteredProducts) {
      const listed = listPriceFrom(packListPrice(pack, Number(product.id), customerId), "exclusive");
      if (listed) prices[Number(product.id)] = listed.price;
    }
    return prices;
    // packReadAt: the pack is kept in a ref; this redraws the prices once a new one has been read.
  }, [filteredProducts, selectedCustomer?.id, packReadAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Price-list prices of the active sale (rules in usePosListPrices). Declared after latestCart, which it updates.
  const { priceProduct, priceAll, changeCustomer: changeListPriceCustomer, trackSale, pricesComing } =
    usePosListPrices(latestCart, setCart);
  const changeCustomer = (customer: any) => {
    setSelectedCustomer(customer);
    changeListPriceCustomer(customer);
  };

  // Tapped or scanned items the server has not answered for yet: they are not in the cart. The sale is not paid,
  // held, cleared or replaced meanwhile, because an item that comes later would land in the next customer's bill.
  const [itemsComing, setItemsComing] = useState(0);
  const untilAdded = async <T,>(add: () => Promise<T>): Promise<T> => {
    setItemsComing((count) => count + 1);
    try {
      return await add();
    } finally {
      setItemsComing((count) => count - 1);
    }
  };
  const saleChanging = itemsComing > 0 || pricesComing > 0;
  const refuseWhileChanging = () => {
    if (saleChanging) toast("An item is still being added. Try again in a moment.", { id: "sale-changing", icon: "⏳" });
    return saleChanging;
  };

  const commitCartChange = (nextCart: any[]) => {
    // Backstop: every cart edit funnels through here.
    if (blockEdit()) return;
    const previousCart = latestCart.current;
    setCartUndoStack((prev) => [...prev, previousCart]);
    setCartRedoStack([]);
    setCart(nextCart);
  };

  const resetCart = () => {
    if (blockEdit() || refuseWhileChanging()) return;
    if (cart.length === 0) return;
    commitCartChange([]);
  };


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
    const added = addProductLine(
      latestCart.current,
      product,
      batchId,
      batchNo,
      expiryDate,
      batchCost,
      batchRates,
    );
    commitCartChange(added.cart);
    if (added.isNew && !batchId) {
      priceProduct(Number(product.id));
    }
  };

  // The server's answer; when it cannot be reached, the same answer worked out from what the POS keeps, marked local.
  const orLocal = async <T,>(online: () => Promise<T>, local: () => any): Promise<T> => {
    try {
      return await online();
    } catch (error) {
      if (!isNetworkFailure(error) || !(await outOfReach())) throw error;
      return { data: { success: true, data: local() }, local: true } as T;
    }
  };
  const batchResolution = (product: any) => orLocal(() => resolveBatchForSale(Number(product.id), ANSWER_LIMIT_MS),
    () => localBatchResolution(product, batchesRef.current, pendingBatchesRef.current, companyToday()));
  const bundleByBarcode = (code: string) => orLocal(() => getBundleByBarcode(code, ANSWER_LIMIT_MS),
    () => localBundleByBarcode(code, bundles, companyClock()));
  const batchByBarcode = (code: string) => orLocal(() => getBatchByBarcode(code, ANSWER_LIMIT_MS),
    () => localBatchByBarcode(code, batchesRef.current, productsForPos as any[], pendingBatchesRef.current, companyToday()));

  // Resolves which batch (if any) a stock-out of `product` should use,
  // per the mandatory-batch-resolution design: 0 valid batches + required
  // -> block, exactly 1 -> silently auto-assign (FEFO), >1 -> open a
  // picker and let the cashier choose. Products with requires_batch=false
  // and no batches at all skip straight through unaffected (action="none").
  const addToCart = (product: any) => untilAdded(async () => {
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
      const existingLine = latestCart.current.find((item) => item.line_key === lineKey);
      setUnitSelectTarget(existingLine || product);
      return;
    }

    if (!isStockTracked(product)) {
      commitAddToCart(product);
      return;
    }

    try {
      const res = await batchResolution(product);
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
  });

  // Adds every component of a scanned Bundle/Combo to the cart as ONE
  // user action. Each component gets the same FEFO/batch resolution a
  // normal single-item scan would (resolveBatchForSale), but nothing is
  // committed to `cart` until every component has resolved — folding all
  // of them into a single commitCartChange call at the end. This matters:
  // a combo is accepted only complete, so a component that cannot be sold
  // must leave the cart untouched — and it also keeps the combo as one
  // undo-stack entry rather than N.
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
      batchRates?: BatchPricingSource;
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
        const res = await batchResolution(product);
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
            batchRates: batch,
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
      const price = bundleAllocatedRate(Number(r.product.price) || 0, scale);
      const normal = resolveBatchPrice(r.batchRates, r.product, "exclusive");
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
          // Price outside the combo, for a part that leaves it (setComboLineQty).
          list_base_price: normal.price,
          list_base_rate: normal.rate,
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

  const handleBundleCard = (bundle: Bundle) => untilAdded(async () => {
    if (blockEdit()) return;
    try {
      // Revalidate active status and tenant scope through the existing scan API.
      const response = await bundleByBarcode(bundle.barcode);
      const current = response.data.data;
      if (await addBundleToCart(current)) toast.success(`${current.name} added (${current.items.length} items).`);
    } catch {
      toast.error("Combo unavailable. Refresh the catalog or check scan permission.");
    }
  });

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
  const handleScan = (rawValue: string) => untilAdded(async () => {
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
      bundleByBarcode(value),
      batchByBarcode(value),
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
          latestCart.current.find((item) => item.line_key === lineKey)?.qty || 0;
        if (batch.quantity <= 0 || alreadyInCart + 1 > batch.quantity) {
          toast.error(
            `Batch ${batch.batch_no} does not have enough stock (${batch.quantity} available).`,
          );
          return;
        }

        if (batch.isExpired && (batchResult.value as any)?.local) {
          // Without the server its expiry rule (allow, warn or block) cannot be asked, and an offline bill is already
          // paid when the server sees it: expired stock is not sold offline.
          toast.error(`Batch ${batch.batch_no} expired on ${batch.expiry_date}. Expired stock cannot be sold offline.`);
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

    if (await addScannedUnit(value)) return;
    toast.error(`Barcode not found: ${value}`);
  });

  // A combo's line got another quantity (rules in setComboLineQty). `lines` is the cart it starts from.
  const commitComboQty = (lines: any[], line: any, qty: number) => {
    const priceRemoved = declinedOfferCampaignIds.includes(-Number(line.bundle_id));
    const next = setComboLineQty(lines, line.line_key, qty, priceRemoved);
    commitCartChange(next);
    const ordinary = next.filter((item) => !item.bundle_id && !lines.includes(item));
    new Set(ordinary.map((item) => Number(item.id))).forEach(priceProduct);
    if (priceRemoved || !ordinary.length) return;
    const held = Number(line.qty);
    toast(qty > held ? comboExtraMessage(line.name || "item", held) : comboEndedMessage(line.bundle_name),
      { id: "combo-change", icon: "ℹ️" });
  };

  // `lineKey` — the (product_id, batch_id) composite identity, NOT just
  // product id — see makeLineKey above. Targets exactly one cart line even
  // when the same product appears on multiple lines for different batches.
  const updateQty = (lineKey: string, type: string) => {
    if (blockEdit()) return;
    // A serial/IMEI line's qty is its selected-unit count: "+" reopens the
    // unit picker (addToCart pre-checks the current selection); "-" drops the
    // last unit; "remove" removes the line. Nothing is reserved server-side
    // for a draft selection, so there is nothing to release here.
    const change = changeLineQty(latestCart.current, lineKey, type);
    if (change.kind === "reopen-picker") {
      addToCart(change.item);
      return;
    }
    if (change.kind === "combo") {
      commitComboQty(latestCart.current, change.item, change.qty);
      return;
    }
    commitCartChange(change.cart);
  };

  // Phase 3D -- commits the InventoryUnit picker's selection onto the
  // target line (a fresh product, a tile tapped again, or the cart's own
  // "+"). qty is ALWAYS the selection count, mirroring ProductTable's
  // handleSellUnitsSaved -- never independently incremented for a
  // tracked line. The modal itself never calls onSave with an empty
  // selection (Select is disabled at 0), so unit_ids here is never []
  // when this runs.
  const commitUnitSelection = (target: any, unitIds: number[]) => {
    const lineKey = makeLineKey(target.id);
    const exist = latestCart.current.find((item) => item.line_key === lineKey);

    if (exist) {
      commitCartChange(
        latestCart.current.map((item) =>
          item.line_key === lineKey
            ? { ...item, qty: unitIds.length, unit_ids: unitIds }
            : item,
        ),
      );
    } else {
      commitCartChange([
        ...latestCart.current,
        {
          ...target,
          qty: unitIds.length,
          unit_ids: unitIds,
          line_key: lineKey,
        },
      ]);
      priceProduct(Number(target.id));
    }
  };

  const handleUnitSelectionSaved = (unitIds: number[]) => {
    if (blockEdit()) return;
    if (!unitSelectTarget) return;
    commitUnitSelection(unitSelectTarget, unitIds);
    setUnitSelectTarget(null);
  };

  // A scanned IMEI / serial puts that exact unit on the bill, without opening the picker.
  const addScannedUnit = async (value: string): Promise<boolean> => {
    if (!canUseSerializedInventory) return false;
    let unit: { id: number; product_id?: number } | undefined;
    try {
      unit = (await getAvailableInventoryUnits({ identifier: value }))?.data?.data?.[0];
    } catch {
      return false;
    }
    const product = unit && (productsForPos as any[]).find((p) => Number(p.id) === Number(unit?.product_id));
    if (!unit || !product) return false;
    if (blockEdit()) return true;
    const reason = getUnsellableReason(product);
    if (reason) {
      toast.error(reason);
      return true;
    }
    const line = latestCart.current.find((item) => item.line_key === makeLineKey(product.id));
    const chosen: number[] = line?.unit_ids ?? [];
    if (chosen.includes(unit.id)) {
      toast.error(`${value} is already on this bill.`);
      return true;
    }
    commitUnitSelection(line ?? product, [...chosen, unit.id]);
    return true;
  };

  const updateCartItem = (updatedItem: any) => {
    if (blockEdit()) return;
    const lines = latestCart.current;
    const line = lines.find((item) => item.line_key === updatedItem.line_key);
    if (line) {
      const edited = editedCartLine(line, updatedItem);
      if (line.bundle_id && edited.qty !== Number(line.qty)) {
        const kept = { ...edited, qty: line.qty };
        commitComboQty(lines.map((item) => (item === line ? kept : item)), kept, edited.qty);
      } else {
        commitCartChange(lines.map((item) => (item === line ? edited : item)).filter((item) => Number(item.qty || 0) > 0));
      }
    }
    setEditingCartItem(null);
  };

  const pricedCart = cart.map((item) => {
    const preview = offerPreviews[offerPreviewKey(item.id, item.bundle_id, item.bundle_instance_id, item.sales_unit_id)];
    const price = previewPrice(Number(item.price || item.rate || 0), Number(item.discount_pct || 0), preview);
    return { ...item, ...price, price: price.rate, offer_segments: preview?.applies ? preview.segments : undefined };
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

  // The sale on screen as a Hold list entry. With a price request (priceHoldId) it also keeps the checkout key the
  // request is bound to, and it stays in the list until it is saved or cancelled, like an invoice draft.
  const holdOfSale = (id: string, description: string, withRequest: boolean): HoldItem => ({
    id,
    invoiceNo: heldInvoices.find((held) => held.id === id)?.invoiceNo ?? heldInvoices.length + 1,
    customerName: selectedCustomer?.name || "Cash Sale",
    description: description.trim() || selectedCustomer?.name || "Cash Sale",
    heldAt: new Date().toISOString(),
    total: grandTotal,
    cart,
    customer: selectedCustomer,
    employee: selectedEmployee,
    salesInfo,
    ...(withRequest
      ? { approvalKey: posCheckoutStore.reserveKey(), declinedOfferCampaignIds, selectedBundleIds }
      : {}),
  });

  // The sale is over (held or saved): the next one starts as a walk-in, never on the last customer's account.
  const clearSale = () => {
    setCartUndoStack([]);
    setCartRedoStack([]);
    setCart([]);
    changeCustomer(null);
  };

  // A price request was sent from the payment screen: hold the sale at once so it cannot be lost. Once no line is
  // left to ask for, the screen is freed for the next customer.
  const handlePriceRequested = (linesLeft: number) => {
    const id = priceHoldId ?? `${Date.now()}`;
    if (!addHold(holdOfSale(id, "Price approval requested", true))) {
      alert("Could not hold this invoice. Do not clear it until the price is approved and it is saved.");
      return;
    }
    setPriceHoldId(id);
    if (linesLeft > 0) return;
    setShowPaymentPage(false);
    clearSale();
    toast.success("Bill held. Recall it after the price is approved.");
  };

  const handleCancelRefusedSale = () => {
    if (!priceHoldId || !window.confirm("Cancel this bill? It is removed from the Hold list.")) return;
    removeHold(priceHoldId);
    setShowPaymentPage(false);
    clearSale();
    toast.success("Bill cancelled");
  };

  const handleHoldInvoice = (description: string) => {
    if (cart.length === 0) {
      setShowHoldInvoice(false);
      return;
    }

    if (!addHold(holdOfSale(priceHoldId ?? `${Date.now()}`, description, priceHoldId != null))) {
      alert(
        "Could not hold this invoice. Please try again or complete the sale.",
      );
      setShowHoldInvoice(false);
      return;
    }
    clearSale();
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
    trackSale(hold.customer);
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
    if (hold.approvalKey) {
      // Stays in the list (like a draft) until saved or cancelled; Save sends the key the request is bound to.
      posCheckoutStore.adoptKey(hold.approvalKey);
      setPriceHoldId(hold.id);
      setDeclinedOfferCampaignIds(hold.declinedOfferCampaignIds ?? []);
      setSelectedBundleIds(hold.selectedBundleIds ?? []);
    } else {
      posCheckoutStore.releaseKey();
      setPriceHoldId(null);
      removeHold(hold.id);
    }
    setShowRecall(false);
  };

  const loadInvoiceIntoBrowse = async (invoiceId: number) => {
    if (refuseWhileChanging()) return;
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

      trackSale(null, true);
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
    setCart(restoredCart);
    setSelectedCustomer(saved?.customer ?? null);
    trackSale(saved?.customer);
    priceAll(); // answers that were still on their way when the invoice was opened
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

  const runBrowseStep = (step: BrowseStep) => {
    if (step.kind === "load") loadInvoiceIntoBrowse(step.id);
    else if (step.kind === "exit") exitInvoiceBrowse();
    else if (step.message) toast.error(step.message);
  };

  const handlePrevInvoice = () =>
    runBrowseStep(previousInvoiceStep(posInvoices, browsingInvoiceId));

  const handleNextInvoice = () =>
    runBrowseStep(nextInvoiceStep(posInvoices, browsingInvoiceId));

  const handleInvoiceSearchSubmit = () => {
    if (!invoiceSearch.trim()) return;
    const match = findInvoiceByQuery(invoiceSearch, posInvoices, allRecentInvoices);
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

  // A held sale whose price request is still waiting stays until the request is approved or rejected.
  const handleDeleteHold = async (hold: HoldItem) => {
    if (hold.approvalKey) {
      try {
        const res = await getDocumentPriceApprovals({ documentKey: hold.approvalKey });
        if ((res.data?.data ?? []).some((row: any) => row.status === "PENDING")) {
          toast.error("This bill has a price request waiting. Approve or reject it in Price approvals first.");
          return;
        }
      } catch {
        toast.error("Could not check the price request. The bill was not deleted.");
        return;
      }
    }
    removeHold(hold.id);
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
      const line = cart.find((row) => row.line_key === item.line_key) || item;
      const rate = enteredRate(Number(line.price || line.rate || 0),
        offerPreviews[offerPreviewKey(line.id, line.bundle_id, line.bundle_instance_id, line.sales_unit_id)]);
      setEditingCartItem({ ...line, price: rate, rate });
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
      if (browsingInvoiceId != null || refuseWhileChanging()) return;
      setShowHoldInvoice(true);
      setCartSheetOpen(false);
    },
    onRecallClick: () => {
      if (!refuseWhileChanging()) setShowRecall(true);
    },
    recallCount: heldInvoices.length,
    onPayClick: () => {
      if (browsingInvoiceId != null || refuseWhileChanging()) return;
      const block = getPaymentBlock(cart, !!selectedEmployee);
      if (block) {
        toast.error(block.message);
        if (block.openEmployee) setShowEmployee(true);
        return;
      }
      if (till.needsOpen) {
        toast.error("Open your counter before billing.");
        setShowOpenCounter(true);
        return;
      }
      setShowPaymentPage(true);
      setCartSheetOpen(false);
    },
    // A reload starts a fresh page and the cart lives only in memory: ask before a bill in progress is lost.
    onReload: () => {
      if (latestCart.current.length > 0
        && !window.confirm("Reload the page? The current bill will be cleared. Hold it first to keep it.")) return;
      window.location.reload();
    },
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

  const headerProps = {
    onAddItem: canCreateItem ? handleOpenCreateItem : undefined,
    search,
    setSearch,
    onScan: handleScan,
    scanInputRef,
  };
  const gridProps = {
    products: filteredProducts,
    listPrices: tilePrices,
    bundles: visibleBundles,
    onAddBundle: handleBundleCard,
    addToCart,
    layout: gridLayout,
    onEditProduct: handleEditProductFromPOS,
  };
  const categoryProps = {
    categorySearch,
    setCategorySearch,
    categoryOptions,
    selectedCategory,
    onSelectCategory: setSelectedCategory,
    totalCount: searchedProducts.length + searchedBundles.length,
  };
  const wideLayoutProps = {
    header: headerProps,
    grid: gridProps,
    loading: productsLoading,
    actionRail: actionRailProps,
    categories: categoryProps,
    sidebar: sidebarSharedProps,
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
        {till.enabled ? (
          <button
            type="button"
            onClick={() => (till.shift ? setShowTillPanel(true) : setShowOpenCounter(true))}
            title={till.shift ? "Counter: cash in, cash out, close" : "Open your counter"}
            className={`rounded-md px-2 py-1 text-xs font-semibold text-white shadow backdrop-blur transition-colors ${
              till.shift ? "bg-green-700/90 hover:bg-green-800" : "bg-amber-600/90 hover:bg-amber-700"
            }`}
          >
            {till.shift
              ? `${till.shift.counter_code} · ${till.shift.counter_name} · open`
              : offlineSync.online ? "Open counter" : "Counter not open"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowTerminalSetup(true)}
            title="Configure Terminal Register ID"
            className="rounded-md bg-gray-800/80 hover:bg-gray-900 px-2 py-1 text-xs font-mono font-semibold text-white shadow backdrop-blur transition-colors"
          >
            {terminalId}
          </button>
        )}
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
      <OpenCounterModal till={till} open={showOpenCounter} onClose={() => setShowOpenCounter(false)} />
      <TillPanel
        till={till}
        open={showTillPanel}
        companyName={tenantCompanyName}
        onClose={() => setShowTillPanel(false)}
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
          <POSWideLayout scaled {...wideLayoutProps} />
        )}

        {isCompactPOS && !isStackedPOS && (
          // Tablet landscape (1024-1199px): same side-by-side workflow at
          // real size with a narrower, always-visible cart panel.
          <POSWideLayout scaled={false} {...wideLayoutProps} />
        )}

        {isStackedPOS && (
          // Tablet portrait (768-1023px) + mobile (<768px): products take the
          // full width; the cart collapses to a sticky bar + bottom sheet.
          <POSStackedLayout
            header={headerProps}
            grid={gridProps}
            categories={categoryProps}
            actionRail={stackedActionRailProps}
            sidebar={sidebarSharedProps}
            menuOpen={posMenuOpen}
            setMenuOpen={setPosMenuOpen}
            cartSheetOpen={cartSheetOpen}
            setCartSheetOpen={setCartSheetOpen}
            cartCount={cart.length}
            currency={tenantCurrency}
            totalLabel={formatMoney(browsedInvoiceTotal(browsingInvoiceFull, grandTotal))}
          />
        )}

        <BatchPickerModal
          open={!!batchPromptProduct}
          onClose={() => setBatchPromptProduct(null)}
          productId={batchPromptProduct?.id}
          productName={batchPromptProduct?.name}
          offlineBatches={batchPromptProduct
            ? validBatchesForSale(batchesRef.current, Number(batchPromptProduct.id), pendingBatchesRef.current, companyToday())
            : undefined}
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
          onSelect={changeCustomer}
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
            changeCustomer(customer);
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
          offerPreview={editingCartItem?.id ? offerPreviews[offerPreviewKey(editingCartItem.id, editingCartItem.bundle_id,
            editingCartItem.bundle_instance_id, editingCartItem.sales_unit_id)] : undefined}
          onClose={() => setEditingCartItem(null)}
          onDone={updateCartItem}
        />
      </div>

      {showPaymentPage && (
        <POSPaymentPage
          shiftId={till.shift?.id ?? null}
          total={grandTotal}
          customerName={selectedCustomer?.name || "Cash Sale"}
          customer={selectedCustomer}
          customers={customers}
          onCustomerChange={changeCustomer}
          employee={selectedEmployee}
          salesInfo={salesInfo}
          cart={cart}
          declinedOfferCampaignIds={declinedOfferCampaignIds}
          selectedBundleIds={selectedBundleIds}
          pricingCart={pricingCart}
          saleChanging={saleChanging}
          onCartAdjusted={setCart}
          onBack={() => setShowPaymentPage(false)}
          priceHeld={priceHoldId != null}
          onPriceRequested={handlePriceRequested}
          onCancelBill={handleCancelRefusedSale}
          onSaved={() => {
            if (priceHoldId) removeHold(priceHoldId);
            clearSale();
            setShowPaymentPage(false);
            refreshNextInvoiceNo();
            loadStockByLocation(salesInfo.stockLocationId);
          }}
        />
      )}
    </>
  );
}

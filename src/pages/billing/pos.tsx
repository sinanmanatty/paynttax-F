import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileText,
  Home,
  LayoutGrid,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
} from "lucide-react";

import RightDrawer from "../../components/common/RightDrawer";
import ItemForm from "../../components/creation/productForm";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import EmployeeCreationDrawer from "../../components/POS/EmployeeCreationDrawer";

import POSHeader from "../../components/POS/POSHeader";
import ProductGrid from "../../components/POS/ProductGrid";
import POSSidebar from "../../components/POS/POSSidebar";
import CommonModal from "../../components/POS/CommonModal";
import KotBillingPickerModal from "../../components/POS/KotBillingPickerModal";

import {
  CustomerModal,
  EmployeeModal,
  HoldInvoiceModal,
  RecallHoldModal,
} from "../../components/POS/modals";
import type { HoldItem } from "../../components/POS/RecallHoldModal";

import POSPaymentPage from "../../components/payment/POSPaymentPage";
import BatchPickerModal from "../../components/Billing/BatchPickerModal";

import { getProducts } from "../../services/creations/productService";
import { resolveBatchForSale, getBatchByBarcode } from "../../services/inventory/batchService";
import { getStockReport } from "../../services/inventory/StockService";
import { getCategories } from "../../services/creations/categoryService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllCustomers } from "../../services/creations/customerService";
import { getKotById } from "../../services/creations/kotMasterService";
import { todayLocalDate } from "../../utils/localDate";
import { calcTaxLine, round4 } from "../../utils/taxCalculation";
import { isKotBillable } from "../../utils/kotBilling";

// Maps one fetched KOTItem (raw backend row) into a POS cart line carrying
// the KOT-billing metadata (kot_item_id/ordered_qty/billed_qty) needed by
// POSPaymentPage.buildPayload() to populate InvoiceCreate.kot_items later.
// Mirrors mapKotItemToInvoiceItem() in KotListPage.tsx — same shape, kept
// in sync manually (see note above).
const mapKotItemToCartLine = (item: any) => {
  const qty = Number(item.qty || 0);
  const billedQty = Number(item.billed_qty || 0);
  const remainingQty = Math.max(qty - billedQty, 0);

  return {
    id: item.product_id ?? undefined,
    product_id: item.product_id ?? undefined,
    name: item.product_name || "KOT Item",
    product_name: item.product_name || "KOT Item",
    product_code: item.product_code || "",
    qty: remainingQty,
    unit: item.unit || "Nos",
    price: Number(item.rate || 0),
    rate: Number(item.rate || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_pct: Number(item.tax_pct || 0),
    specification: item.specification || "",
    // KOT-billing linkage — consumed by POSPaymentPage.buildPayload().
    kot_item_id: item.id,
    ordered_qty: qty,
    billed_qty: billedQty,
    // Distinct per KOT item (not per product+batch) so multiple KOTs/items
    // for the same product never silently merge into one cart line and
    // lose their individual kot_item_id linkage.
    line_key: `kot-item-${item.id}`,
  };
};

const normalizeText = (value: any) => String(value || "").trim().toLowerCase();
const POS_HOLDS_STORAGE_KEY = "paynttax_pos_holds";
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
    tax_pct:
      Number(product.sale_tax_percent ?? product.tax_pct ?? product.tax_rate ?? product.vat ?? 0) || 0,
  };
};

export default function POS() {
  const navigate = useNavigate();
  const location = useLocation();

  const [openDrawer, setOpenDrawer] = useState(false);

  // Active KOT Context — only identifiers are retained (kotIds), never the
  // full KOT objects. Whenever POS opens with a KOT context (route state
  // from KotListPage/KitchenPage "Pay via POS"), the actual KOT data is
  // always re-fetched fresh from the backend below (never trusted from
  // route state), so a stale/already-billed/cancelled KOT can't silently
  // ride along into the cart.
  const [activeKotIds, setActiveKotIds] = useState<number[]>([]);
  const [loadingKotContext, setLoadingKotContext] = useState(false);
  const consumedKotRouteState = useRef(false);

  // "Bill from KOT" picker — the in-POS entry point matching the reference
  // flow (POS -> KOT button -> picker -> cart -> Pay). See
  // handleBillFromKotClick/loadKotsIntoCart below.
  const [showKotBillPicker, setShowKotBillPicker] = useState(false);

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
  const [stockByProductId, setStockByProductId] = useState<Map<number, number>>(new Map());
  const [masterCategories, setMasterCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [heldInvoices, setHeldInvoices] = useState<HoldItem[]>([]);
  const [cartUndoStack, setCartUndoStack] = useState<any[][]>([]);
  const [cartRedoStack, setCartRedoStack] = useState<any[][]>([]);

  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);

  const [showCustomer, setShowCustomer] = useState(false);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [showEmployee, setShowEmployee] = useState(false);
  const [showNewEmployee, setShowNewEmployee] = useState(false);

  const [showHoldInvoice, setShowHoldInvoice] = useState(false);
  const [showRecall, setShowRecall] = useState(false);
  const [editingCartItem, setEditingCartItem] = useState<any | null>(null);

  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [showSalesInfo, setShowSalesInfo] = useState(false);

  const [salesInfo, setSalesInfo] = useState({
    date: todayISO(),
    series: "BL-SALE",
    employee: "Default",
    stockLocation: "IN Store",
    salesLedger: "SALE",
    pricelist: "Default",
    storeLocation: "INSTORE",
  });

  const [isFullscreen, setIsFullscreen] = useState(false);

  // Batch resolution for a product awaiting a manual pick (>1 valid batch
  // found) — set by addToCart, resolved by the user picking from
  // BatchPickerModal, which then re-adds the item with batch_id attached.
  const [batchPromptProduct, setBatchPromptProduct] = useState<any | null>(null);

  const [search, setSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [gridLayout, setGridLayout] = useState<"compact" | "normal" | "large">("normal");

  useEffect(() => {
    getProducts()
      .then((res) => {
        const raw = extractRows(res);

        const backendProducts = Array.isArray(raw)
          ? raw
              .map(normalizeProduct)
              .filter((product) => product.id && product.name)
          : [];

        if (backendProducts.length > 0) {
          setProducts(backendProducts);
        }
      })
      .catch(() => {
        setProducts([]);
      });
  }, []);

  useEffect(() => {
    getStockReport()
      .then((res) => {
        const raw = extractRows(res);
        const map = new Map<number, number>();
        (Array.isArray(raw) ? raw : []).forEach((row: any) => {
          const pid = Number(row.product_id);
          if (pid) map.set(pid, Number(row.stock ?? 0));
        });
        setStockByProductId(map);
      })
      .catch(() => setStockByProductId(new Map()));
  }, []);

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

  const loadEmployees = async () => {
    try {
      const res = await getEmployees();
      const raw = extractRows(res);
      const employeeRows = Array.isArray(raw)
        ? raw
            .map((employee: any) => ({
              ...employee,
              id: employee.id,
              name:
                employee.name ??
                employee.employee_name ??
                employee.ledger_name ??
                `Employee #${employee.id}`,
            }))
            .filter((employee) => employee.id && employee.name)
        : [];

      setEmployees(employeeRows);
    } catch {
      setEmployees([]);
    }
  };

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
              code: customer.code ?? customer.customer_code ?? customer.ledger_code ?? "",
            }))
            .filter((customer) => customer.id && customer.name)
        : [];

      setCustomers([
        { id: 0, name: "Cash Sale", code: "CashSale" },
        ...customerRows,
      ]);
    } catch {
      setCustomers([{ id: 0, name: "Cash Sale", code: "CashSale" }]);
    }
  };

  useEffect(() => {
    loadEmployees();
    loadCustomers();
  }, []);

  // Consume an incoming Active KOT Context (route state from KotListPage's
  // "Pay via POS" action) exactly once. Supports one or many kot ids
  // (single KOT or merged-billing selection) — mirrors the shape
  // KotListPage already navigates with (kotIds: number[]). Walk-in mode
  // (no route state) is completely unaffected: this effect no-ops.
  useEffect(() => {
    const state = location.state as { source?: string; kotIds?: number[] } | null;
    if (!state || state.source !== "kot-pay" || consumedKotRouteState.current) return;
    consumedKotRouteState.current = true;

    const kotIds = (state.kotIds || []).filter((id) => Number(id) > 0);
    if (kotIds.length === 0) return;

    // Delegates to the same loader the in-POS Bill-from-KOT picker uses
    // (loadKotsIntoCart, defined below) — one fetch/filter/cart-build/
    // jump-to-payment path for both entry points.
    void loadKotsIntoCart(kotIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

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
      window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, JSON.stringify(nextHolds));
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
          stock: stockByProductId.get(Number(normalizedProduct.id)) ?? 0,
        };
      });
  }, [products, categoryNameById, stockByProductId]);

  // Services and Non-Inventory items never carry stock — same rule the rest
  // of the app uses (see is_inventory_tracked backend-side, and the same
  // prefer-backend-flag/case-normalized-fallback pattern as
  // ProductSearchInput.tsx's isProductInventoryTracked). Only actual
  // stock-tracked products need a stock check before sale.
  const isStockTracked = (product: any) =>
    product.is_inventory_tracked ??
    (!product.is_non_inventory && String(product.item_type || "product").toLowerCase() !== "service");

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
    if (isStockTracked(product) && !(Number(product.stock) > 0)) {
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
        name,
        count: countMap.get(key) || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return categories;
  }, [searchedProducts, masterCategories]);

  const filteredProducts = useMemo(() => {
    if (!selectedCategory) return searchedProducts;

    return searchedProducts.filter((product: any) =>
      isSameCategory(product.category, selectedCategory),
    );
  }, [searchedProducts, selectedCategory]);

  useEffect(() => {
    if (!selectedCategory) return;

    const selectedStillExists = categoryOptions.some((category) =>
      isSameCategory(category.name, selectedCategory),
    );

    if (!selectedStillExists) {
      setSelectedCategory("");
    }
  }, [categoryOptions, selectedCategory]);

  const commitCartChange = (nextCart: any[]) => {
    setCartUndoStack((prev) => [...prev, cart]);
    setCartRedoStack([]);
    setCart(nextCart);
  };

  const undoCartChange = () => {
    setCartUndoStack((prev) => {
      if (prev.length === 0) return prev;

      const previousCart = prev[prev.length - 1];
      setCartRedoStack((redoPrev) => [...redoPrev, cart]);
      setCart(previousCart);

      return prev.slice(0, -1);
    });
  };

  const redoCartChange = () => {
    setCartRedoStack((prev) => {
      if (prev.length === 0) return prev;

      const nextCart = prev[prev.length - 1];
      setCartUndoStack((undoPrev) => [...undoPrev, cart]);
      setCart(nextCart);

      return prev.slice(0, -1);
    });
  };

  const resetCart = () => {
    if (cart.length === 0) return;
    commitCartChange([]);
    // Clearing the cart invalidates any KOT linkage it carried — a fresh
    // walk-in cart must not silently inherit a stale kot_items payload.
    setActiveKotIds([]);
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
  ) => {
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
        batch_id: batchId,
        batch_no: batchNo,
        expiry_date: expiryDate ?? null,
        line_key: lineKey,
      },
    ]);
  };

  // Resolves which batch (if any) a stock-out of `product` should use,
  // per the mandatory-batch-resolution design: 0 valid batches + required
  // -> block, exactly 1 -> silently auto-assign (FEFO), >1 -> open a
  // picker and let the cashier choose. Products with requires_batch=false
  // and no batches at all skip straight through unaffected (action="none").
  const addToCart = async (product: any) => {
    const blockReason = getUnsellableReason(product);
    if (blockReason) {
      toast.error(blockReason);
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
        commitAddToCart(product, batch.id, batch.batch_no, batch.expiry_date);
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
      toast.error(`Could not check batch availability for ${product.name || "item"}. Try again.`);
    }
  };

  // Barcode scanner input (keyboard-wedge: types the barcode, sends Enter).
  // Hybrid resolution (Part 10/11 of the batch-barcode design):
  //   1. Try Batch barcode first — an EXACT batch, scanned intentionally.
  //      If found: validate quantity/expiry, add that exact batch, bypass
  //      FEFO entirely (the whole point of scanning a specific batch).
  //   2. Not a batch barcode (404) -> fall through to the existing Product
  //      barcode + FEFO/mandatory-batch resolution path (addToCart), fully
  //      unchanged from before this task.
  //   3. Neither resolves -> "barcode not found".
  // Batch quantity is NOT mutated here — only validated for a clear error
  // message. The backend (expiryPolicyService.validate_and_consume_batches)
  // remains the sole place batch.quantity is actually decremented, at
  // invoice save.
  const handleScan = async (rawValue: string) => {
    const value = rawValue.trim();
    if (!value) return;

    try {
      const res = await getBatchByBarcode(value);
      const batch = res?.data?.data;
      if (batch) {
        const product = productsForPos.find((p: any) => Number(p.id) === Number(batch.product_id));
        if (!product) {
          toast.error(`Batch ${batch.batch_no} found, but its product is no longer available.`);
          return;
        }

        const lineKey = makeLineKey(product.id, batch.batch_id);
        const alreadyInCart = cart.find((item) => item.line_key === lineKey)?.qty || 0;
        if (batch.quantity <= 0 || alreadyInCart + 1 > batch.quantity) {
          toast.error(`Batch ${batch.batch_no} does not have enough stock (${batch.quantity} available).`);
          return;
        }

        if (batch.isExpired) {
          // Warn only — do not block here. The server (expiryPolicyService,
          // reused unchanged) is the single source of truth for whether an
          // expired batch is allow/warn/block at actual invoice save; this
          // is just an immediate heads-up for the cashier at scan time.
          toast.error(`Batch ${batch.batch_no} expired on ${batch.expiry_date}.`, { duration: 6000 });
        }

        commitAddToCart(product, batch.batch_id, batch.batch_no, batch.expiry_date);
        return;
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status !== 404) {
        // A genuine server/network failure — NOT "this barcode isn't a
        // batch", which is the only case a silent fall-through is correct
        // for. Surface it so the cashier knows the batch-lookup step
        // itself failed, rather than silently proceeding as if this were
        // just a normal product barcode. Still fall through to the
        // product-barcode path below afterward — that lookup is purely
        // client-side against the already-loaded product list and doesn't
        // depend on this failed request, so one flaky batch-lookup call
        // shouldn't block normal product scanning.
        toast.error(
          `Batch lookup failed (${status ? `HTTP ${status}` : "network error"}) — checked product barcode instead.`,
        );
      }
      // status === 404 -> no batch matches this barcode, fall through
      // silently to the product-barcode path below (the expected/common
      // case for a normal product barcode scan).
    }

    const product = productsForPos.find(
      (p: any) => p.barcode && String(p.barcode) === value,
    );

    if (!product) {
      toast.error(`Barcode not found: ${value}`);
      return;
    }

    void addToCart(product);
  };

  // `lineKey` — the (product_id, batch_id) composite identity, NOT just
  // product id — see makeLineKey above. Targets exactly one cart line even
  // when the same product appears on multiple lines for different batches.
  const updateQty = (lineKey: string, type: string) => {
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

  const updateCartItem = (updatedItem: any) => {
    commitCartChange(
      cart.map((item) => {
        if (item.line_key !== updatedItem.line_key) return item;
        const merged = {
          ...item,
          ...updatedItem,
          price: Number(updatedItem.price || 0),
          qty: Number(updatedItem.qty || 0),
          discount_pct: Number(updatedItem.discount_pct || 0),
          unit: updatedItem.unit || item.unit || "Nos",
          specification: updatedItem.specification || "",
        };
        // Defensive regen, not currently reachable: CartItemEditModal has
        // no batch/product selector today, so product_id/batch_id never
        // actually change here. If a future edit flow adds one, this keeps
        // line_key correct instead of silently going stale (see the RULE
        // comment on makeLineKey above).
        merged.line_key = makeLineKey(merged.id ?? merged.product_id, merged.batch_id);
        return merged;
      }).filter((item) => Number(item.qty || 0) > 0),
    );
    setEditingCartItem(null);
  };

  const grandTotal = round4(
    cart.reduce((sum, item) => {
      const calc = calcTaxLine(
        {
          qty: item.qty,
          rate: item.price,
          discount_pct: item.discount_pct,
          tax_pct: item.tax_pct,
        },
        "exclusive",
      );
      return sum + calc.total;
    }, 0),
  );

  // Creates a brand-new KOT (kitchen ticket) from whatever is in the cart
  // right now — order-taking, not billing. Distinct from handleBillFromKotClick
  // below, which bills an already-existing KOT. Kept on its own small
  // "New KOT" trigger in POSSidebar so the two don't collide on one button.
  const handleNewKotClick = () => {
    if (activeKotIds.length > 0) {
      toast.error("This cart is already linked to an existing KOT — use Pay to bill it, not New KOT.");
      return;
    }
    navigate("/kot/new", {
      state: {
        source: "pos",
        customer: selectedCustomer,
        employee: selectedEmployee,
        salesInfo,
        cart: cart.map((item) => ({
          product_id: item.id,
          product_name: item.product_name || item.name,
          product_code: item.product_code || "",
          qty: Number(item.qty || 0),
          unit: item.unit || "Nos",
          rate: Number(item.price || 0),
          discount_pct: Number(item.discount_pct || 0),
          tax_pct: Number(item.tax_pct || 0),
          specification: item.specification || "",
        })),
      },
    });
  };

  // Opens the "Bill from KOT" picker — the actual KOT-billing entry point
  // (matches the reference flow: POS -> KOT -> picker -> cart -> Pay). Warns
  // before clobbering a walk-in cart the cashier already built by hand,
  // since loadKotsIntoCart below replaces the cart wholesale rather than
  // merging into it.
  const handleBillFromKotClick = () => {
    if (cart.length > 0 && activeKotIds.length === 0) {
      const proceed = window.confirm(
        "This will replace your current cart with the selected KOT's items. Continue?",
      );
      if (!proceed) return;
    }
    setShowKotBillPicker(true);
  };

  // Shared by the route-state auto-load effect (KotListPage's "Pay via
  // POS") and the in-POS Bill-from-KOT picker: fetches each kotId fresh
  // (never trusts stale data), drops anything no longer billable, converts
  // the rest into cart lines, and jumps straight to the payment screen.
  const loadKotsIntoCart = async (kotIds: number[]) => {
    setLoadingKotContext(true);
    try {
      const results = await Promise.all(
        kotIds.map((id) =>
          getKotById(id).then(
            (res) => res?.data?.data ?? null,
            () => null,
          ),
        ),
      );

      if (!isMountedRef.current) return;

      const validKots = results.filter(Boolean);
      const missingCount = kotIds.length - validKots.length;
      if (missingCount > 0) {
        toast.error(
          `${missingCount} selected KOT${missingCount > 1 ? "s" : ""} could not be loaded and ${missingCount > 1 ? "were" : "was"} skipped.`,
        );
      }

      const billableKots = validKots.filter((kot) => isKotBillable(kot));
      const skippedCount = validKots.length - billableKots.length;
      if (skippedCount > 0) {
        toast.error(
          `${skippedCount} selected KOT${skippedCount > 1 ? "s are" : " is"} no longer billable (already fully billed, cancelled, or merged) and ${skippedCount > 1 ? "were" : "was"} skipped.`,
        );
      }

      if (billableKots.length === 0) {
        toast.error("No billable KOTs to load.");
        return;
      }

      const cartLines = billableKots
        .flatMap((kot) => (kot.items ?? []).map(mapKotItemToCartLine))
        .filter((line) => Number(line.qty || 0) > 0);

      if (cartLines.length === 0) {
        toast.error("Selected KOT(s) have nothing left to bill.");
        return;
      }

      const firstKot = billableKots[0];
      setCart(cartLines);
      setActiveKotIds(billableKots.map((kot) => kot.id));

      if (firstKot.customer_id || firstKot.customer_name) {
        setSelectedCustomer({
          id: firstKot.customer_id || 0,
          name: firstKot.customer_name || "Cash Sale",
        });
      }
      if (firstKot.employee_id || firstKot.employee_name) {
        setSelectedEmployee({
          id: firstKot.employee_id,
          name: firstKot.employee_name,
        });
      }

      setShowPaymentPage(true);
    } catch {
      if (isMountedRef.current) {
        toast.error("Failed to load selected KOT(s).");
      }
    } finally {
      if (isMountedRef.current) setLoadingKotContext(false);
    }
  };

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
      // Carry the Active KOT Context into the hold so resuming doesn't
      // silently strand the linkage (see HoldItem.kotIds comment).
      kotIds: activeKotIds.length > 0 ? activeKotIds : undefined,
    };

    if (!persistHeldInvoices([heldInvoice, ...heldInvoices])) {
      alert("Could not hold this invoice. Please try again or complete the sale.");
      setShowHoldInvoice(false);
      return;
    }
    setCartUndoStack([]);
    setCartRedoStack([]);
    setCart([]);
    setActiveKotIds([]);
    setShowHoldInvoice(false);
  };

  const handleRecallHold = async (hold: HoldItem) => {
    // A held cart linked to KOT(s) must never resume from the stale
    // snapshot stored in localStorage — another terminal could have
    // billed/cancelled the KOT(s) while this cart sat on hold. Re-fetch
    // fresh and rebuild the cart from that, exactly like the Phase 2
    // route-state path, instead of trusting hold.cart's kot_item_id/qty.
    if (hold.kotIds && hold.kotIds.length > 0) {
      try {
        const results = await Promise.all(
          hold.kotIds.map((id) =>
            getKotById(id).then(
              (res) => res?.data?.data ?? null,
              () => null,
            ),
          ),
        );

        if (!isMountedRef.current) return;

        const billableKots = results
          .filter(Boolean)
          .filter((kot: any) => isKotBillable(kot));

        if (billableKots.length === 0) {
          alert(
            "The KOT(s) linked to this held order are no longer billable (already fully billed, cancelled, or merged). Delete this hold — it can't be resumed as a KOT sale anymore.",
          );
          return;
        }

        const skippedCount = hold.kotIds.length - billableKots.length;
        if (skippedCount > 0) {
          toast.error(
            `${skippedCount} of the linked KOT(s) are no longer billable and were dropped from this resumed order.`,
          );
        }

        const cartLines = billableKots
          .flatMap((kot: any) => (kot.items ?? []).map(mapKotItemToCartLine))
          .filter((line) => Number(line.qty || 0) > 0);

        if (cartLines.length === 0) {
          alert("Nothing left to bill on the linked KOT(s). Delete this hold.");
          return;
        }

        setCart(cartLines);
        setActiveKotIds(billableKots.map((kot: any) => kot.id));
        setSelectedCustomer(hold.customer || null);
        setSelectedEmployee(hold.employee || null);
        if (hold.salesInfo) setSalesInfo(hold.salesInfo);
        setCartUndoStack([]);
        setCartRedoStack([]);
        persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
        setShowRecall(false);
      } catch {
        alert("Could not refresh the linked KOT(s). Try again.");
      }
      return;
    }

    const productIds = new Set(productsForPos.map((product: any) => Number(product.id)));
    const missingItems = (hold.cart || []).filter(
      (item: any) => item.id && !productIds.has(Number(item.id)),
    );

    if (missingItems.length > 0) {
      alert("This held invoice contains an item that no longer exists. Please delete the hold and create it again.");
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
    const productById = new Map(productsForPos.map((p: any) => [Number(p.id), p]));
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
        line_key: item.line_key ?? makeLineKey(item.id ?? item.product_id, item.batch_id),
      })),
    );
    setSelectedCustomer(hold.customer || null);
    setSelectedEmployee(hold.employee || null);
    if (hold.salesInfo) setSalesInfo(hold.salesInfo);
    setCartUndoStack([]);
    setCartRedoStack([]);
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
    setShowRecall(false);
  };

  const handleDeleteHold = (hold: HoldItem) => {
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
  };

  const handleSelectEmployee = (employee: any | null) => {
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

  if (loadingKotContext) {
    // Blocks the walk-in POS grid from flashing empty while the selected
    // KOT(s) are being fetched fresh from the backend (Phase 2). Without
    // this, the cashier briefly sees a normal empty POS screen before the
    // cart populates, which reads as "the KOT didn't load."
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#f1f4f8]">
        <div className="flex flex-col items-center gap-3 text-[#0146AD]">
          <RotateCw size={32} className="animate-spin" />
          <p className="text-sm font-semibold">Loading selected KOT(s)…</p>
        </div>
      </div>
    );
  }

  if (showPaymentPage) {
    return (
      <POSPaymentPage
        total={grandTotal}
        customerName={selectedCustomer?.name || "Cash Sale"}
        customer={selectedCustomer}
        employee={selectedEmployee}
        salesInfo={salesInfo}
        cart={cart}
        kotIds={activeKotIds}
        onCartAdjusted={setCart}
        onBack={() => setShowPaymentPage(false)}
        onSaved={() => {
          setCart([]);
          setCartUndoStack([]);
          setCartRedoStack([]);
          setActiveKotIds([]);
          setShowPaymentPage(false);
        }}
      />
    );
  }

  return (
    // This screen's layout (fixed pixel widths, a top-left scale transform,
    // and absolute-positioned popovers) predates i18n and assumes LTR math
    // throughout. Mirroring it for RTL breaks the positioning, so it's kept
    // pinned to LTR structurally — the visible text still translates via
    // the language dictionary regardless of this.
    <div dir="ltr" className="h-screen overflow-hidden bg-[#f1f4f8]" style={{ textAlign: "left" }}>
      <div
        className="flex"
        style={{
          height: "125vh",
          transform: "scale(0.8)",
          transformOrigin: "top left",
          width: "125vw",
        }}
      >
        <POSActionRail
          onHome={() => navigate("/dashboard")}
          onPrevious={undoCartChange}
          onNext={redoCartChange}
          canPrevious={cartUndoStack.length > 0}
          canNext={cartRedoStack.length > 0}
          onResetCart={resetCart}
          onFullscreen={toggleFullscreen}
          isFullscreen={isFullscreen}
          onReload={() => window.location.reload()}
          // mysalebooks.com's "Create Invoice From" rail icon does the exact
          // same thing our Bill-KOT flow already does: picker -> cart ->
          // POS's own Pay screen, no navigation away from POS. Reuse that
          // handler rather than duplicating it against a second flow.
          onCreateInvoice={handleBillFromKotClick}
          onSalesReport={() => navigate("/report/sales-report")}
          onSalesReturnReport={() => navigate("/report/sales-return-report")}
          gridLayout={gridLayout}
          onSelectLayout={setGridLayout}
        />

        <main className="flex min-w-0 flex-1 flex-col p-2">
          <POSHeader
            onAddItem={() => setOpenDrawer(true)}
            search={search}
            setSearch={setSearch}
            onScan={handleScan}
          />

          <div className="min-h-0 flex-1 overflow-y-auto px-0 py-4">
            <ProductGrid
              products={filteredProducts}
              addToCart={addToCart}
              layout={gridLayout}
            />
          </div>
        </main>

        <CategorySection
          categorySearch={categorySearch}
          setCategorySearch={setCategorySearch}
          categoryOptions={categoryOptions}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          totalCount={searchedProducts.length}
        />

        <POSSidebar
          cart={cart}
          total={grandTotal}
          updateQty={updateQty}
          onEditItem={setEditingCartItem}
          selectedCustomer={selectedCustomer}
          selectedEmployee={selectedEmployee}
          onCustomerClick={() => setShowCustomer(true)}
          onEmployeeClick={() => setShowEmployee(true)}
          onMoreInfoClick={() => setShowSalesInfo(true)}
          onHoldClick={() => setShowHoldInvoice(true)}
          onRecallClick={() => setShowRecall(true)}
          recallCount={heldInvoices.length}
          onPayClick={() => setShowPaymentPage(true)}
          onNewKotClick={handleNewKotClick}
        />
      </div>

      <BatchPickerModal
        open={!!batchPromptProduct}
        onClose={() => setBatchPromptProduct(null)}
        productId={batchPromptProduct?.id}
        productName={batchPromptProduct?.name}
        onSelect={(batch) => {
          if (batchPromptProduct) {
            commitAddToCart(batchPromptProduct, batch.id, batch.batch_no, batch.expiry_date);
          }
          setBatchPromptProduct(null);
        }}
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
        title="Create Item"
      >
        <ItemForm />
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
        onNewEmployee={() => {
          setShowEmployee(false);
          setShowNewEmployee(true);
        }}
      />

      <EmployeeCreationDrawer
        open={showNewEmployee}
        onClose={() => setShowNewEmployee(false)}
        onCreated={(employee) => {
          handleSelectEmployee(employee);
          setShowNewEmployee(false);
          loadEmployees();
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

      <KotBillingPickerModal
        open={showKotBillPicker}
        onClose={() => setShowKotBillPicker(false)}
        onConfirm={(kotIds) => {
          setShowKotBillPicker(false);
          void loadKotsIntoCart(kotIds);
        }}
      />

      <CartItemEditModal
        item={editingCartItem}
        onClose={() => setEditingCartItem(null)}
        onDone={updateCartItem}
      />
    </div>
  );
}

function CartItemEditModal({
  item,
  onClose,
  onDone,
}: {
  item: any | null;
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
      discountAmount: ((amount * discountPct) / 100).toFixed(2),
      specification: item.specification || "",
    });
  }, [item]);

  const amount = Number(form.price || 0) * Number(form.qty || 0);
  const itemName = item?.name || item?.product_name || "Item";

  const updateDiscountPct = (value: string) => {
    const pct = Number(value || 0);
    setForm((prev) => ({
      ...prev,
      discountPct: value,
      discountAmount: ((amount * pct) / 100).toFixed(2),
    }));
  };

  const updateDiscountAmount = (value: string) => {
    const discountAmount = Number(value || 0);
    const pct = amount > 0 ? (discountAmount / amount) * 100 : 0;
    setForm((prev) => ({
      ...prev,
      discountAmount: value,
      discountPct: pct.toFixed(2),
    }));
  };

  const handleDone = () => {
    if (!item) return;
    onDone({
      ...item,
      price: Number(form.price || 0),
      qty: Number(form.qty || 0),
      unit: form.unit || "Nos",
      discount_pct: Number(form.discountPct || 0),
      specification: form.specification,
    });
  };

  const fieldCls =
    "h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
  const labelCls = "text-xs font-semibold text-[#081b3f]";

  return (
    <CommonModal open={Boolean(item)} onClose={onClose} title="Edit" width="max-w-md">
      <div className="space-y-3">
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
          <p className="font-semibold text-[#081b3f]">{itemName}</p>
          {item?.batch_no ? (
            <p className="mt-0.5 text-xs text-slate-500">
              Batch: <span className="font-medium text-[#0146AD]">{item.batch_no}</span>
              {item?.expiry_date ? ` · Expiry: ${item.expiry_date}` : ""}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-400">No batch (not batch-tracked)</p>
          )}
        </div>

        <label className="block space-y-2">
          <span className={labelCls}>Rate (Exc Rate)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))}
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
              onChange={(event) => setForm((prev) => ({ ...prev, qty: event.target.value }))}
              className={fieldCls}
            />
          </label>

          <label className="block space-y-2">
            <span className={labelCls}>Unit</span>
            <select
              value={form.unit}
              onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value }))}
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
            </select>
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
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Amount</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.discountAmount}
            onChange={(event) => updateDiscountAmount(event.target.value)}
            className={fieldCls}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Specification</span>
          <textarea
            value={form.specification}
            onChange={(event) => setForm((prev) => ({ ...prev, specification: event.target.value }))}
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
  onPrevious,
  onNext,
  canPrevious,
  canNext,
  onResetCart,
  onFullscreen,
  isFullscreen,
  onReload,
  onCreateInvoice,
  onSalesReport,
  onSalesReturnReport,
  gridLayout,
  onSelectLayout,
}: {
  onHome: () => void;
  onPrevious: () => void;
  onNext: () => void;
  canPrevious: boolean;
  canNext: boolean;
  onResetCart: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  onReload: () => void;
  onCreateInvoice: () => void;
  onSalesReport: () => void;
  onSalesReturnReport: () => void;
  gridLayout: "compact" | "normal" | "large";
  onSelectLayout: (layout: "compact" | "normal" | "large") => void;
}) {
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);

  const actions = [
    { label: "Home", icon: Home, onClick: onHome },
    { label: "Previous", icon: ChevronLeft, onClick: onPrevious, disabled: !canPrevious },
    { label: "Next", icon: ChevronRight, onClick: onNext, disabled: !canNext },
    { label: "Reset Cart", icon: SlashedCartIcon, onClick: onResetCart },
    {
      label: isFullscreen ? "Exit Fullscreen" : "Fullscreen",
      icon: isFullscreen ? Minimize2 : Maximize2,
      onClick: onFullscreen,
    },
    { label: "Reload", icon: RotateCw, onClick: onReload },
    { label: "Create Invoice", icon: FileText, onClick: onCreateInvoice },
    { label: "Sales Report", icon: BarChart3, onClick: onSalesReport },
    { label: "Sales Return Report", icon: ArrowLeft, onClick: onSalesReturnReport },
    { label: "Select Layout", icon: LayoutGrid, onClick: () => setLayoutOpen((open) => !open) },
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
              onMouseLeave={() => setHoveredAction((current) => (current === label ? null : current))}
              onFocus={() => setHoveredAction(label)}
              onBlur={() => setHoveredAction((current) => (current === label ? null : current))}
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
                  onSelectLayout(option.key as "compact" | "normal" | "large");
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
                  <span className="block text-sm font-bold">{option.label}</span>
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
  categoryOptions: { name: string; count: number }[];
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
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
        <input
          value={categorySearch}
          onChange={(event) => setCategorySearch(event.target.value)}
          placeholder="Search category..."
          className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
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
            key={category.name}
            type="button"
            onClick={() => onSelectCategory(category.name)}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.name)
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

type SalesInfo = {
  date: string;
  series: string;
  employee: string;
  stockLocation: string;
  salesLedger: string;
  pricelist: string;
  storeLocation: string;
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
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const update = (key: keyof SalesInfo, nextValue: string) => {
    onChange({ ...value, [key]: nextValue });
  };

  const employeeOptions = [
    "Default",
    ...employees.map((employee) => employee.name || employee.employee_name).filter(Boolean),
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
    <div className="fixed inset-0 z-1000 flex justify-end bg-black/30 backdrop-blur-sm">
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
            label="SERIES"
            value={value.series}
            options={["BL-SALE", "SALE", "POS"]}
            onChange={(nextValue) => update("series", nextValue)}
          />

          <InfoSelect
            label="Employee"
            value={selectedEmployee?.name || selectedEmployee?.employee_name || value.employee}
            options={employeeOptions}
            onChange={updateEmployee}
          />

          <InfoSelect
            label="Stock Location"
            value={value.stockLocation}
            options={["IN Store", "Main Store"]}
            onChange={(nextValue) => update("stockLocation", nextValue)}
          />

          <InfoSelect
            label="Sales Ledger"
            value={value.salesLedger}
            options={["SALE", "CASH SALE"]}
            onChange={(nextValue) => update("salesLedger", nextValue)}
          />

          <InfoSelect
            label="Pricelist"
            value={value.pricelist}
            options={["Default"]}
            onChange={(nextValue) => update("pricelist", nextValue)}
          />

          <InfoSelect
            label="Stock Location"
            value={value.storeLocation}
            options={["INSTORE", "MAIN"]}
            onChange={(nextValue) => update("storeLocation", nextValue)}
          />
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

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input bg-white"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

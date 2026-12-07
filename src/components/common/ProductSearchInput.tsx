import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { getAllProducts } from "../../services/inventory/productService";
import { useAuthStore } from "../../store/authStore";
import { numberLocale } from "../../utils/currency";

export interface Product {
  id: number;
  name?: string;
  product_name?: string;
  code?: string;
  product_code?: string;
  barcode?: string;
  selling_price_exc_tax?: number;
  purchase_cost?: number;
  unit_id?: number;
  unit_name?: string;
  stock_qty?: number | null;
  stock_unit?: string;
  item_type?: string;
  is_inventory_tracked?: boolean;
  is_non_inventory?: boolean;
  sale_tax_percent?: number;
  selling_price_inc_tax?: number;
  is_tax_on_margin?: boolean;
  tracking_mode?: "quantity" | "serial" | "imei" | string;
  electronics_details?: unknown;
}

interface Props {
  value?: string;
  onSelect: (product: Product) => void;
  forPurchase?: boolean;
  onBarcode?: (code: string) => Promise<void>;
  /** Service Invoice: offer only service / non-inventory items -- the same
   *  rule the backend enforces (stockRepository.is_inventory_tracked). */
  serviceOnly?: boolean;
  /** Selected location stock quantities so item search matches location stock checks. */
  locationStock?: Record<number, { qty: number; unit?: string }>;
  /** Optional selected location label shown beside per-location stock. */
  stockLocationName?: string;
  /** The selected location's stock could not be loaded: say so, never show the company figure. */
  stockUnavailable?: boolean;
}

export const isServiceOrNonInventoryProduct = (p: Pick<Product, "item_type" | "is_non_inventory">) =>
  (p.item_type || "product").toLowerCase() === "service" || p.is_non_inventory === true;

// ── Shared product cache (module-level — one per browser tab, not per
// component instance) ───────────────────────────────────────────────────────
// Every mounted ProductSearchInput used to fetch getAllProducts() and
// throttle independently — a multi-line Purchase/Billing grid with N rows
// meant N separate GET /product calls (and N separate stale snapshots)
// every time a user tabbed through rows. Hoisted to module scope instead:
// one shared product list, one in-flight fetch shared by every instance
// (a second row focusing mid-fetch reuses the same promise instead of
// firing its own request), one throttle window. Every mounted instance
// subscribes so a refresh triggered by ANY row's focus freshens what every
// other open/rendered row is showing too.
let sharedProducts: Product[] = [];
let sharedFetchPromise: Promise<Product[]> | null = null;
let sharedLastFetchAt = 0;
const SHARED_REFRESH_MIN_INTERVAL_MS = 3000;
const subscribers = new Set<(products: Product[]) => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => cb(sharedProducts));
}

// ── Scan-to-lookup helpers (barcode scanner hook, warehouse screens) ──────
// Reuse the exact same shared cache the search dropdown reads from -- a
// scan never triggers its own network call, and always resolves against
// whatever the most recent dropdown fetch/refresh already loaded.
export function getCachedProducts(): Product[] {
  return sharedProducts;
}

export function findProductByBarcode(code: string): Product | undefined {
  const q = code.trim().toLowerCase();
  if (!q) return undefined;
  return sharedProducts.find((p) => (p.barcode || "").toLowerCase() === q);
}

export function findProductById(id: number): Product | undefined {
  return sharedProducts.find((p) => Number(p.id) === Number(id));
}

/** Loads the shared product cache if it is empty/stale (same throttle and
 *  in-flight dedupe as the dropdown). Used by Sales Invoice rows that need
 *  a product's Tax-on-Margin flag/cost without the user opening a search. */
export function ensureSharedProducts(): Promise<Product[]> {
  return fetchSharedProducts(false);
}

function fetchSharedProducts(force = false): Promise<Product[]> {
  if (sharedFetchPromise) return sharedFetchPromise; // dedupe concurrent triggers
  if (!force && Date.now() - sharedLastFetchAt < SHARED_REFRESH_MIN_INTERVAL_MS) {
    return Promise.resolve(sharedProducts);
  }
  sharedFetchPromise = getAllProducts()
    .then((res) => {
      const data: Product[] = res?.data?.data ?? res?.data ?? [];
      sharedProducts = data;
      sharedLastFetchAt = Date.now();
      notifySubscribers();
      return sharedProducts;
    })
    .catch(() => sharedProducts)
    .finally(() => {
      sharedFetchPromise = null;
    });
  return sharedFetchPromise;
}

export default function ProductSearchInput({
  value,
  onSelect,
  forPurchase = false,
  onBarcode,
  serviceOnly = false,
  locationStock,
  stockLocationName,
  stockUnavailable = false,
}: Props) {
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const canUseElectronics = businessCategory === "HYPERMARKET";
  const [products, setProducts] = useState<Product[]>(sharedProducts);
  const [filtered, setFiltered] = useState<Product[]>([]);
  const [search, setSearch] = useState(value || "");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Portal dropdown position
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Fetch/refresh products (shared across every mounted instance) ────────
  const refreshProducts = (opts?: { force?: boolean }) => {
    // Only show the "Loading products..." state on the very first fetch —
    // a background refresh on refocus shouldn't blank an already-populated
    // dropdown out from under the user.
    if (sharedProducts.length === 0) setLoading(true);
    fetchSharedProducts(opts?.force).then((data) => {
      setProducts(data);
      setLoading(false);
    });
  };

  useEffect(() => {
    // Subscribe so a refresh triggered by ANY instance (any row's focus)
    // updates this one too, not just the row that triggered it.
    subscribers.add(setProducts);
    refreshProducts({ force: sharedProducts.length === 0 });
    return () => {
      subscribers.delete(setProducts);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync from parent ──────────────────────────────────────────────────────
  useEffect(() => {
    if (value !== undefined) setSearch(value);
  }, [value]);

  // Raw Material is purchase/stock-only — not sellable. When this input is
  // used on a sales-side document (forPurchase=false, the default), raw
  // materials are excluded from the dropdown entirely so they can never be
  // picked in the first place. Purchase-side callers see raw materials as
  // usual, but get their own exclusion below (isNonPurchasableDish).
  const isRawMaterial = (p: Product) =>
    (p.item_type || "product").toLowerCase() === "raw_material";
  const isSerialized = (p: Product) =>
    ["serial", "imei"].includes((p.tracking_mode || "quantity").toLowerCase());

  // ── Filter on search ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!search.trim()) {
      setFiltered([]);
      return;
    }
    const q = search.toLowerCase();
    setFiltered(
      products
        .filter((p) => (forPurchase ? true : !isRawMaterial(p)))
        .filter((p) => !serviceOnly || isServiceOrNonInventoryProduct(p))
        .filter((p) => canUseElectronics || !isSerialized(p))
        .filter(
          (p) => {
            const name = (p.name ?? p.product_name ?? "").toLowerCase();
            const code = (p.code ?? p.product_code ?? "").toLowerCase();
            return (
              name.includes(q) ||
              code.includes(q) ||
              Boolean(p.barcode && p.barcode.toLowerCase().includes(q))
            );
          }
        )
        .slice(0, 10),
    );
  }, [search, products, forPurchase, canUseElectronics, serviceOnly]);

  // ── Calculate dropdown position from input element ────────────────────────
  const updateDropPos = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropPos({
        top: rect.bottom + window.scrollY + 4,
        left: rect.left + window.scrollX,
        width: Math.max(rect.width, 320),
      });
    }
  };

  const handleFocus = () => {
    refreshProducts();
    updateDropPos();
    setOpen(true);
  };

  // ── Close on outside click ────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      // Check both the input container and the portal dropdown
      const portalEl = document.getElementById("product-search-portal");
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        portalEl &&
        !portalEl.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Reposition on scroll/resize ───────────────────────────────────────────
  useEffect(() => {
    if (!open) return;
    const reposition = () => updateDropPos();
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);

  const handleSelect = (p: Product) => {
    if (!canUseElectronics && isSerialized(p)) {
      toast.error("Serialized products are available only for Hypermarket businesses.");
      return;
    }
    // Defensive re-check on top of the dropdown filter above — covers the
    // case where `products` hasn't refreshed yet after a type change.
    if (!forPurchase && isRawMaterial(p)) {
      toast.error(
        `"${p.name ?? p.product_name}" is a Raw Material and cannot be sold. Raw Materials are purchase/stock-only.`,
      );
      return;
    }
    setSearch(p.name ?? p.product_name ?? "");
    setOpen(false);
    onSelect(p);
  };

  const displayRate = (p: Product) =>
    forPurchase ? (p.purchase_cost ?? 0) : (p.selling_price_exc_tax ?? 0);

  const getStockToneClass = (stockQty?: number | null) => {
    if (stockQty === undefined || stockQty === null) return "text-gray-500";
    return Number(stockQty) > 0 ? "text-green-600" : "text-red-600";
  };

  // Service items never carry stock — an ERP rule, not just a display
  // choice. Falls back to item_type when the backend flag isn't present
  // (e.g. cached/older product records) so old data doesn't regress.
  const isProductInventoryTracked = (p: Product) =>
    p.is_inventory_tracked ?? (p.item_type || "product").toLowerCase() !== "service";

  // ── Portal dropdown ───────────────────────────────────────────────────────
  const dropdown = open
    ? createPortal(
        <div
          id="product-search-portal"
          style={{
            position: "absolute",
            top: dropPos.top,
            left: dropPos.left,
            width: dropPos.width,
            zIndex: 9999,
          }}
          className="bg-white border border-gray-200 rounded-lg shadow-xl max-h-64 overflow-y-auto"
        >
          {loading ? (
            <div className="px-4 py-3 text-xs text-gray-400 text-center">
              Loading products...
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-3 text-xs text-gray-400 text-center">
              {search ? (onBarcode ? "No products found. For a Combo barcode, press Enter." : "No products found") : "Type to search"}
            </div>
          ) : (
            filtered.map((p) => (
              <div
                key={p.id}
                onMouseDown={(e) => {
                  e.preventDefault(); // prevent blur before click
                  handleSelect(p);
                }}
                className="px-4 py-3 cursor-pointer border-b border-gray-100 last:border-0 hover:bg-blue-50 transition-colors"
              >
                <p className="text-sm font-semibold text-gray-800">{p.name ?? p.product_name}</p>
                {(p.code || p.product_code) && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Code : {p.code ?? p.product_code}
                  </p>
                )}
                <div className="flex items-center gap-4 mt-1">
                  {(() => {
                    const hasLocStock = Boolean(
                      locationStock && Object.prototype.hasOwnProperty.call(locationStock, p.id),
                    );
                    const stockQty = hasLocStock ? locationStock![p.id].qty : p.stock_qty;
                    const stockUnit =
                      (hasLocStock ? locationStock![p.id].unit : undefined) ||
                      p.stock_unit ||
                      p.unit_name ||
                      "Nos";
                    if (!isProductInventoryTracked(p)) {
                      return (p.item_type || "product").toLowerCase() === "service" ? (
                        <span className="text-xs font-medium text-gray-500">Service item</span>
                      ) : (
                        <span className="text-xs font-medium text-gray-500">Non-inventory item</span>
                      );
                    }
                    if (stockUnavailable) {
                      return (
                        <span className="text-xs font-medium text-gray-500">
                          Stock : <strong>Unavailable</strong>
                        </span>
                      );
                    }
                    if (stockQty !== undefined && stockQty !== null) {
                      return (
                        <span className={`text-xs font-medium ${getStockToneClass(stockQty)}`}>
                          Stock ({stockUnit}{hasLocStock && stockLocationName ? ` · ${stockLocationName}` : ""}) :{" "}
                          <strong>
                            {stockQty} {stockUnit}
                          </strong>
                        </span>
                      );
                    }
                    return (
                      <span className="text-xs font-medium text-gray-500">
                        Stock : <strong>No stock info</strong>
                      </span>
                    );
                  })()}
                  <span className="text-xs font-medium text-gray-600">
                    Rate :{" "}
                    <strong>
                      {displayRate(p).toLocaleString(numberLocale(), {
                        minimumFractionDigits: 2,
                      })}{" "}
                      / {p.unit_name || "Nos"}
                    </strong>
                  </span>
                </div>
              </div>
            ))
          )}
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        ref={inputRef}
        type="text"
        value={search}
        placeholder="Search / Choose Item"
        onFocus={handleFocus}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !onBarcode || !search.trim()) return;
          event.preventDefault();
          setOpen(false);
          void onBarcode(search.trim());
        }}
        title={onBarcode ? "Enter a barcode and press Enter to add a product or Combo" : undefined}
        onChange={(e) => {
          setSearch(e.target.value);
          updateDropPos();
          setOpen(true);
        }}
        className="w-full border-0 bg-transparent px-2 py-1 text-xs focus:outline-none placeholder:text-gray-300 min-w-[160px]"
      />
      {dropdown}
    </div>
  );
}

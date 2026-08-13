import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { getAllProducts } from "../../services/inventory/productService";

interface Product {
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
  sale_tax_percent?: number;
  selling_price_inc_tax?: number;
}

interface Props {
  value?: string;
  onSelect: (product: Product) => void;
  forPurchase?: boolean;
}

export default function ProductSearchInput({
  value,
  onSelect,
  forPurchase = false,
}: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [filtered, setFiltered] = useState<Product[]>([]);
  const [search, setSearch] = useState(value || "");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Portal dropdown position
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Fetch products once ───────────────────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    getAllProducts()
      .then((res) => {
        const data: Product[] = res?.data?.data ?? res?.data ?? [];
        setProducts(data);
        setFiltered([]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Sync from parent ──────────────────────────────────────────────────────
  useEffect(() => {
    if (value !== undefined) setSearch(value);
  }, [value]);

  // Raw Material is purchase/stock-only — not sellable. When this input is
  // used on a sales-side document (forPurchase=false, the default), raw
  // materials are excluded from the dropdown entirely so they can never be
  // picked in the first place. Purchase-side callers (forPurchase=true —
  // Purchase, Purchase Order, Purchase Return, Stock Adjustment) are
  // unaffected and keep seeing every inventory-tracked product.
  const isRawMaterial = (p: Product) =>
    (p.item_type || "product").toLowerCase() === "raw_material";

  // ── Filter on search ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!search.trim()) {
      setFiltered([]);
      return;
    }
    const q = search.toLowerCase();
    setFiltered(
      products
        .filter((p) => forPurchase || !isRawMaterial(p))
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
  }, [search, products, forPurchase]);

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
              {search ? "No products found" : "Type to search"}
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
                  {isProductInventoryTracked(p) ? (
                    p.stock_qty !== undefined && p.stock_qty !== null ? (
                      <span className={`text-xs font-medium ${getStockToneClass(p.stock_qty)}`}>
                        Stock ({p.stock_unit || p.unit_name || "Nos"}) :{" "}
                        <strong>
                          {p.stock_qty} {p.stock_unit || p.unit_name || "Nos"}
                        </strong>
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-gray-500">
                        Stock : <strong>No stock info</strong>
                      </span>
                    )
                  ) : (
                    <span className="text-xs font-medium text-gray-500">Service item</span>
                  )}
                  <span className="text-xs font-medium text-gray-600">
                    Rate :{" "}
                    <strong>
                      {displayRate(p).toLocaleString("en-IN", {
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

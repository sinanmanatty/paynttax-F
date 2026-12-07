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
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, ClipboardList, Minus, Plus, StickyNote, X } from "lucide-react";
import { getProducts } from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";
import { getOrderTypes, createKot, getKotById } from "../../services/creations/kotMasterService";
import { groupProductsByVariant, isVariantGroup, type VariantGroup } from "../../utils/productVariants";
import VariantPickerModal from "../../components/POS/VariantPickerModal";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { currencySign, formatMoney } from "../../utils/currency";

type LocationState = {
  tableId: number;
  tableName: string;
  activeKotIds: number[];
};

type CartLine = {
  key: string;
  product_id: number;
  product_name: string;
  product_code: string;
  qty: number;
  unit: string;
  rate: number;
  tax_pct: number;
  specification: string;
};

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
type SentKot = { id: number; kot_no: string; items: SentKotItem[] };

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

  const [activeCategoryId, setActiveCategoryId] = useState<number | "all">("all");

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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [noteTarget, setNoteTarget] = useState<{ key: string; name: string } | { product: any } | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [sending, setSending] = useState(false);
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
        const [productsRes, categoriesRes, orderTypesRes] = await Promise.all([
          getProducts(),
          getCategories(),
          getOrderTypes(),
        ]);
        setProducts(extractRows(productsRes).map(normalizeProduct));
        setCategories(extractRows(categoriesRes).map((c: any) => ({ id: c.id, name: getCategoryName(c) })));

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

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        if (isService(p)) return false;
        if (isUnitTracked(p)) return false;
        return activeCategoryId === "all" || p.category_id === activeCategoryId;
      }),
    [products, activeCategoryId],
  );

  // Collapse Half/Full/Quarter siblings sharing a variant_group_key into
  // one tile -- tapping it opens VariantPickerModal instead of adding
  // straight to cart. See utils/productVariants.ts.
  const catalogItems = useMemo(() => groupProductsByVariant(filteredProducts), [filteredProducts]);

  const qtyInCart = (productId: number) => cart.find((l) => l.product_id === productId)?.qty ?? 0;

  const addOne = (p: any, note?: string) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.product_id === p.id);
      if (existing) {
        return prev.map((l) =>
          l.product_id === p.id
            ? { ...l, qty: l.qty + 1, specification: note !== undefined ? note : l.specification }
            : l,
        );
      }
      return [
        ...prev,
        {
          key: `${p.id}-${Date.now()}`,
          product_id: p.id,
          product_name: p.name || p.product_name || "Item",
          product_code: p.code || p.product_code || "",
          qty: 1,
          unit: p.unit || "Nos",
          rate: Number(p.price) || 0,
          tax_pct: Number(p.tax_pct) || 0,
          specification: note || "",
        },
      ];
    });
  };

  // Note icon on a product tile -- opens the same note editor whether or
  // not this product is already in the cart. Prefills from the existing
  // line's specification so re-tapping the icon edits, not overwrites.
  const openNoteForProduct = (p: any) => {
    const existingLine = cart.find((l) => l.product_id === p.id);
    setNoteDraft(existingLine?.specification ?? "");
    setNoteTarget({ product: p });
  };

  // Whole-card tap: grouped tile opens the size picker, a plain product
  // adds one directly. No separate "ADD" button anywhere on the grid.
  const handleTileTap = (item: any) => {
    if (isVariantGroup(item)) {
      setPickerGroup(item);
    } else if (!isOutOfStock(item)) {
      addOne(item);
    }
  };

  const changeQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev.map((l) => (l.product_id === productId ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0),
    );
  };

  const removeLine = (key: string) => setCart((prev) => prev.filter((l) => l.key !== key));

  const cartCount = cart.reduce((sum, l) => sum + l.qty, 0);
  const cartTotal = cart.reduce((sum, l) => sum + l.qty * l.rate * (1 + l.tax_pct / 100), 0);

  const openNote = (key: string) => {
    const line = cart.find((l) => l.key === key);
    setNoteDraft(line?.specification ?? "");
    setNoteTarget({ key, name: line?.product_name ?? "Item" });
  };
  const saveNote = () => {
    if (!noteTarget) return;
    if ("key" in noteTarget) {
      setCart((prev) => prev.map((l) => (l.key === noteTarget.key ? { ...l, specification: noteDraft } : l)));
    } else {
      addOne(noteTarget.product, noteDraft);
    }
    setNoteTarget(null);
  };

  const handleSendToKot = useCallback(async () => {
    if (!state?.tableId || cart.length === 0) return;
    setSending(true);
    try {
      await createKot({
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
      });
      toast.success("Sent to kitchen");
      if (draftKey) {
        try {
          localStorage.removeItem(draftKey);
        } catch {
          // best-effort cleanup only
        }
      }
      navigate("/waiter");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Failed to send KOT");
    } finally {
      setSending(false);
    }
  }, [state, cart, orderTypeId, orderTypeName, navigate]);

  if (!state?.tableId) return null;

  const hasSheetContent = cart.length > 0 || sentKots.length > 0;

  return (
    // lg+ splits into [menu][docked cart panel] side by side; below that
    // the cart lives in a bottom sheet that overlays the menu instead of
    // taking a column, since a phone/portrait-tablet has no width to spare.
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F1F3F6] md:flex-row" onClickCapture={playClick}>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-20 flex items-center gap-3 bg-[#0D47A1] px-3 py-3 text-white shadow">
          <button type="button" onClick={() => navigate("/waiter")} className="rounded-full p-1 hover:bg-white/15">
            <ArrowLeft size={20} />
          </button>
          <span className="text-base font-extrabold">{state.tableName}</span>
        </header>

        {/* Category chips -- directly under the header now, menu grid gets
            the rest of the screen (no "Already Sent" block pinned above it). */}
        <div className="flex shrink-0 gap-2 overflow-x-auto bg-[#F1F3F6] px-3 py-2">
          <button
            type="button"
            onClick={() => setActiveCategoryId("all")}
            className={`h-10 shrink-0 rounded-full px-5 text-sm font-bold ${
              activeCategoryId === "all" ? "bg-[#0D47A1] text-white" : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCategoryId(c.id)}
              className={`h-10 shrink-0 rounded-full px-5 text-sm font-bold ${
                activeCategoryId === c.id ? "bg-[#0D47A1] text-white" : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Dense product grid -- 2 cols on phones, up to 6 on wide tablets.
            Whole tile is the tap target (min 48x48 by a wide margin); no
            separate ADD button anywhere. */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto p-3 pb-3 ${
            hasSheetContent ? "pb-28 md:pb-3" : ""
          }`}
        >
          {/* Mobile-first: 1-col list below sm (a full-width row per item,
              image thumbnail small/omitted rather than a tiny square in a
              cramped 2-up grid). Tablet (sm/md) steps up to a 2-3 col grid;
              md's column count is a notch lower than lg/xl since the docked
              cart panel below eats ~35% of the width from md up. */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {catalogItems.map((item: any) => {
              const group = isVariantGroup(item) ? (item as VariantGroup) : null;
              const qty = group ? 0 : qtyInCart(item.id);
              const outOfStock = group ? isGroupOutOfStock(group) : isOutOfStock(item);
              const name = group ? group.displayName : item.name || item.product_name || "Item";
              const priceLabel = group ? "From " : "";
              const price = group ? group.fromPrice : Number(item.price) || 0;
              const image = group ? group.variants[0]?.image_url : item.image_url;

              // A plain <div role="button"> here, not a <button> -- the
              // note icon below needs to be its own real, independently
              // tappable <button> nested inside, and a <button> can't
              // contain another <button> (invalid HTML, breaks click
              // targeting). Keyboard/a11y activation (Enter/Space) wired
              // by hand to match.
              const hasNote = !group && Boolean(cart.find((l) => l.product_id === item.id)?.specification);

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
                  // 2026-09-08 mobile-first pass: below sm this is a
                  // horizontal list row (small/omitted thumbnail + text);
                  // sm and up it's the original vertical image-card grid.
                  className={`relative flex flex-row items-center gap-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5 text-left shadow-sm transition active:scale-95 sm:min-h-[128px] sm:flex-col sm:items-stretch sm:gap-0 sm:p-0 ${
                    outOfStock ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                  }`}
                >
                  {qty > 0 && (
                    <span className="absolute end-1.5 top-1.5 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#2E7D32] px-1.5 text-xs font-extrabold text-white shadow">
                      {qty}
                    </span>
                  )}
                  {/* Narration -- lets a waiter attach a note ("no onions",
                      "extra spicy") right when picking the item, not only
                      after it's in the cart. Own tap target, stops
                      propagation so it never also fires the add-to-cart
                      tile tap. Variant groups skip this -- picking a size
                      via VariantPickerModal comes first; note still
                      reachable from the cart sheet afterward like before. */}
                  {!group && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openNoteForProduct(item);
                      }}
                      title={hasNote ? "Edit note" : "Add note"}
                      className={`absolute start-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full shadow transition active:scale-95 ${
                        hasNote ? "bg-amber-400 text-amber-900" : "bg-white/90 text-slate-500 hover:bg-white"
                      }`}
                    >
                      <StickyNote size={14} />
                    </button>
                  )}
                  {/* No grey placeholder box when a product has no photo --
                      a text-only row/card saves real screen space instead
                      of every un-photographed item wasting a fixed-height
                      empty block. */}
                  {image && (
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:h-16 sm:w-full sm:rounded-none">
                      <img src={image} alt={name} className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div
                    className={`flex min-w-0 flex-1 flex-col justify-center gap-0.5 ${
                      image ? "sm:px-2.5 sm:py-2" : "pt-1 sm:px-2.5 sm:pb-2 sm:pt-7"
                    }`}
                  >
                    <p className="line-clamp-2 text-sm font-bold leading-tight text-slate-900">{name}</p>
                    <p className="text-sm font-extrabold text-emerald-600">
                      {priceLabel}{currencySign()}{formatMoney(price)}
                    </p>
                    {outOfStock && (
                      <span className="mt-0.5 inline-block w-fit rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                        Out of Stock
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            {catalogItems.length === 0 && (
              <p className="col-span-full py-10 text-center text-sm text-slate-400">No items in this category.</p>
            )}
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
                cart.length > 0 ? "bg-white" : "bg-amber-50"
              }`}
            >
              <ClipboardList size={20} className={cart.length > 0 ? "text-[#0D47A1]" : "text-amber-600"} />
              <span className="flex-1 text-left">
                {cart.length > 0 ? (
                  <>
                    <span className="block text-xs text-slate-500">
                      {cartCount} item{cartCount > 1 ? "s" : ""} in this order
                    </span>
                    <span className="block text-base font-extrabold text-[#0D47A1]">{currencySign()}{formatMoney(cartTotal)}</span>
                  </>
                ) : (
                  <span className="block text-sm font-bold text-amber-800">
                    {sentKots.reduce((n, k) => n + k.items.length, 0)} item(s) already sent to kitchen
                  </span>
                )}
              </span>
              {cart.length > 0 && (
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
            } md:static md:flex md:h-full md:w-[35%] md:max-w-sm md:max-h-none md:shrink-0 md:rounded-none md:border-s md:border-slate-200 md:shadow-none`}
          >
            <CartSheetContent
              sentKots={sentKots}
              cart={cart}
              cartCount={cartCount}
              cartTotal={cartTotal}
              sending={sending}
              onClose={() => setSheetOpen(false)}
              onChangeQty={changeQty}
              onRemoveLine={removeLine}
              onOpenNote={openNote}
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
              Note {"key" in noteTarget ? `— ${noteTarget.name}` : `— ${noteTarget.product.name || noteTarget.product.product_name || "Item"}`}
            </p>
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
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <VariantPickerModal
        open={Boolean(pickerGroup)}
        displayName={pickerGroup?.displayName ?? ""}
        variants={pickerGroup?.variants ?? []}
        onSelect={addOne}
        onClose={() => setPickerGroup(null)}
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
  cartCount,
  cartTotal,
  sending,
  onClose,
  onChangeQty,
  onRemoveLine,
  onOpenNote,
  onSend,
}: {
  sentKots: SentKot[];
  cart: CartLine[];
  cartCount: number;
  cartTotal: number;
  sending: boolean;
  onClose: () => void;
  onChangeQty: (productId: number, delta: number) => void;
  onRemoveLine: (key: string) => void;
  onOpenNote: (key: string) => void;
  onSend: () => void;
}) {
  return (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <p className="text-sm font-extrabold text-[#081b3f]">This Order</p>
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
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {cart.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No new items yet -- tap the menu to add some.</p>
        ) : (
          cart.map((line) => (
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
                <p className="truncate text-sm font-semibold">{line.product_name}</p>
                {line.specification && <p className="truncate text-xs text-amber-600">{line.specification}</p>}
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
                onClick={() => onChangeQty(line.product_id, -1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-slate-100 active:bg-slate-200"
              >
                <Minus size={16} />
              </button>
              <span className="w-6 shrink-0 text-center text-sm font-bold">{line.qty}</span>
              <button
                type="button"
                onClick={() => onChangeQty(line.product_id, 1)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#1565C0] text-white active:bg-[#0d4a8a]"
              >
                <Plus size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      {cart.length > 0 && (
        <div className="shrink-0 border-t border-slate-200 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs text-slate-500">{cartCount} item{cartCount > 1 ? "s" : ""}</span>
            <span className="text-base font-extrabold text-[#0D47A1]">{currencySign()}{formatMoney(cartTotal)}</span>
          </div>
          <button
            type="button"
            onClick={onSend}
            disabled={sending}
            className="h-12 w-full rounded-md bg-[#2E7D32] text-sm font-bold text-white active:scale-95 disabled:opacity-50"
          >
            {sending ? "Sending…" : "SEND TO KOT"}
          </button>
        </div>
      )}
    </>
  );
}

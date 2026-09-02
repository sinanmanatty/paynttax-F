// Waiter order screen (/waiter/order) -- reached only via table-grid tap
// (needs {tableId, tableName, activeKotIds} in router state; a direct
// URL hit / refresh with no state bounces back to the grid). Category
// chips + vertical item list, big touch +/- steppers, floating bottom
// bar that expands into the cart, tap-to-note per line. Sends a NEW KOT
// batch for whatever's in the cart (existing sent items shown read-only
// above it, per architecture answer: multiple KOTs per table is normal,
// not merged automatically) then returns to the table grid.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, Minus, Plus, StickyNote, X } from "lucide-react";
import { getProducts } from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";
import { getOrderTypes, createKot, getKotById } from "../../services/creations/kotMasterService";

type LocationState = {
  tableId: number;
  tableName: string;
  activeKotIds: number[];
};

type Product = {
  id: number;
  name: string;
  code: string;
  price: number;
  category_id: number | null;
  unit: string;
  tax_pct: number;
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

export default function WaiterOrderScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [orderTypeId, setOrderTypeId] = useState<number | null>(null);
  const [orderTypeName, setOrderTypeName] = useState<string | null>(null);
  const [sentKots, setSentKots] = useState<SentKot[]>([]);

  const [activeCategoryId, setActiveCategoryId] = useState<number | "all">("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [sending, setSending] = useState(false);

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
        setProducts(
          extractRows(productsRes).map((p: any) => ({
            id: p.id,
            name: p.name ?? p.product_name ?? "",
            code: p.code ?? "",
            price:
              Number(
                p.selling_price_exc_tax ?? p.selling_price_inc_tax ?? p.min_selling_rate ?? p.purchase_cost ?? 0,
              ) || 0,
            category_id: getCategoryId(p),
            unit: p.unit_name ?? p.unit ?? "Nos",
            tax_pct: Number(p.sale_tax_percent ?? 0) || 0,
          })),
        );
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

  // Already-sent items for this table, shown read-only above the new cart
  // -- so the waiter can see what's already in the kitchen before adding
  // more, without it being editable here (per-item edits go through
  // update_kot_item_status, kitchen-side only). Polled every 15s (same
  // interval as KDSPage.tsx) so line_status (pending/in_progress/
  // completed) tracks the kitchen live instead of freezing at whatever it
  // was when the waiter walked up to the table.
  const loadSentKots = useCallback(() => {
    if (!state?.activeKotIds?.length) {
      setSentKots([]);
      return;
    }
    Promise.all(state.activeKotIds.map((id) => getKotById(id)))
      .then((results) => {
        setSentKots(
          results.map((r: any) => {
            const k = r?.data?.data ?? r?.data;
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
      })
      .catch((err) => console.error(err));
  }, [state?.activeKotIds]);

  useEffect(() => {
    loadSentKots();
    const interval = setInterval(loadSentKots, 15000);
    return () => clearInterval(interval);
  }, [loadSentKots]);

  const filteredProducts = useMemo(
    () => (activeCategoryId === "all" ? products : products.filter((p) => p.category_id === activeCategoryId)),
    [products, activeCategoryId],
  );

  const qtyInCart = (productId: number) =>
    cart.find((l) => l.product_id === productId)?.qty ?? 0;

  const addOne = (p: Product) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.product_id === p.id);
      if (existing) {
        return prev.map((l) => (l.product_id === p.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          key: `${p.id}-${Date.now()}`,
          product_id: p.id,
          product_name: p.name,
          product_code: p.code,
          qty: 1,
          unit: p.unit,
          rate: p.price,
          tax_pct: p.tax_pct,
          specification: "",
        },
      ];
    });
  };

  const changeQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.product_id === productId ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  };

  const removeLine = (key: string) => setCart((prev) => prev.filter((l) => l.key !== key));

  const cartCount = cart.reduce((sum, l) => sum + l.qty, 0);
  const cartTotal = cart.reduce((sum, l) => sum + l.qty * l.rate * (1 + l.tax_pct / 100), 0);

  const openNote = (key: string) => {
    const line = cart.find((l) => l.key === key);
    setNoteDraft(line?.specification ?? "");
    setNoteFor(key);
  };
  const saveNote = () => {
    setCart((prev) => prev.map((l) => (l.key === noteFor ? { ...l, specification: noteDraft } : l)));
    setNoteFor(null);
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
      navigate("/waiter");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Failed to send KOT");
    } finally {
      setSending(false);
    }
  }, [state, cart, orderTypeId, orderTypeName, navigate]);

  if (!state?.tableId) return null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F3F6] pb-24">
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-[#0D47A1] px-3 py-3 text-white shadow">
        <button type="button" onClick={() => navigate("/waiter")} className="rounded-full p-1 hover:bg-white/15">
          <ArrowLeft size={20} />
        </button>
        <span className="text-base font-extrabold">{state.tableName}</span>
      </header>

      {sentKots.length > 0 && (
        <div className="mx-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="mb-1.5 text-xs font-bold uppercase text-amber-700">Already Sent</p>
          {sentKots.map((k) => (
            <div key={k.id} className="mb-1.5">
              <span className="text-sm font-semibold text-amber-900">{k.kot_no}:</span>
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

      {/* Category chips -- full width, horizontal scroll */}
      <div className="sticky top-[52px] z-10 flex gap-2 overflow-x-auto bg-[#F1F3F6] px-3 py-2">
        <button
          type="button"
          onClick={() => setActiveCategoryId("all")}
          className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${
            activeCategoryId === "all" ? "bg-[#0D47A1] text-white" : "bg-white text-slate-600 border border-slate-200"
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveCategoryId(c.id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${
              activeCategoryId === c.id ? "bg-[#0D47A1] text-white" : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Vertical item list */}
      <div className="flex-1 space-y-2 px-3 pb-3">
        {filteredProducts.map((p) => {
          const qty = qtyInCart(p.id);
          return (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-lg bg-white p-3 shadow-sm"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                <p className="text-xs text-slate-500">₹{p.price.toFixed(2)}</p>
              </div>
              {qty === 0 ? (
                <button
                  type="button"
                  onClick={() => addOne(p)}
                  className="h-10 shrink-0 rounded-md bg-[#1565C0] px-4 text-sm font-bold text-white active:scale-95"
                >
                  ADD
                </button>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => changeQty(p.id, -1)}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-700 active:scale-95"
                  >
                    <Minus size={18} />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => changeQty(p.id, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-[#1565C0] text-white active:scale-95"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {filteredProducts.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-400">No items in this category.</p>
        )}
      </div>

      {/* Bottom floating bar / cart sheet */}
      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30">
          {cartOpen && (
            <div className="max-h-[50vh] overflow-y-auto rounded-t-xl bg-white p-3 shadow-[0_-4px_16px_rgba(0,0,0,0.15)]">
              {cart.map((line) => (
                <div key={line.key} className="flex items-center justify-between border-b border-slate-100 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{line.product_name}</p>
                    {line.specification && (
                      <p className="truncate text-xs text-amber-600">{line.specification}</p>
                    )}
                  </div>
                  <button type="button" onClick={() => openNote(line.key)} className="mx-1 text-slate-400 hover:text-slate-600">
                    <StickyNote size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeQty(line.product_id, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-100"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{line.qty}</span>
                  <button
                    type="button"
                    onClick={() => changeQty(line.product_id, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1565C0] text-white"
                  >
                    <Plus size={14} />
                  </button>
                  <button type="button" onClick={() => removeLine(line.key)} className="ml-1 text-red-400 hover:text-red-600">
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 border-t border-slate-200 bg-white px-3 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.1)]">
            <button
              type="button"
              onClick={() => setCartOpen((o) => !o)}
              className="flex flex-1 flex-col items-start"
            >
              <span className="text-xs text-slate-500">{cartCount} item{cartCount > 1 ? "s" : ""}</span>
              <span className="text-base font-extrabold text-[#0D47A1]">₹{cartTotal.toFixed(2)}</span>
            </button>
            <button
              type="button"
              onClick={handleSendToKot}
              disabled={sending}
              className="h-12 rounded-md bg-[#2E7D32] px-6 text-sm font-bold text-white active:scale-95 disabled:opacity-50"
            >
              {sending ? "Sending…" : "SEND TO KOT"}
            </button>
          </div>
        </div>
      )}

      {/* Item note popup */}
      {noteFor && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="w-full max-w-sm rounded-t-xl bg-white p-4 sm:rounded-xl">
            <p className="mb-2 text-sm font-bold">Item Note</p>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. no onions, extra spicy"
              className="h-24 w-full rounded-md border border-slate-200 p-2 text-sm outline-none focus:border-[#0D47A1]"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setNoteFor(null)}
                className="h-10 flex-1 rounded-md border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveNote}
                className="h-10 flex-1 rounded-md bg-[#0D47A1] text-sm font-bold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

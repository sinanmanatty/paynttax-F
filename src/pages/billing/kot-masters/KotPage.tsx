import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Home, Search, Utensils, X } from "lucide-react";
import toast from "react-hot-toast";

import {
  buildKotDetailPayload,
  emptyKotDetails,
  fallbackOrderTypes,
  responseList,
} from "../../../components/Billing/kotMasters/KotDetailsModal";
import KotDetailsModal from "../../../components/Billing/kotMasters/KotDetailsModal";
import type { KotDetails } from "../../../components/Billing/kotMasters/KotDetailsModal";
import {
  createKot,
  createPreparationMessage,
  getChairs,
  getFloors,
  getOrderTypes,
  getPreparationMessages,
  getSections,
  getTables,
} from "../../../services/creations/kotMasterService";
import { getProducts } from "../../../services/creations/productService";
import { calcTaxLine, calcTaxTotals } from "../../../utils/taxCalculation";
import KotNotesModal from "../../../components/Billing/kotMasters/KotNotesModal";
import { printKotTicket } from "../../../utils/kotPrint";
import { groupProductsByVariant, isVariantGroup, type VariantGroup } from "../../../utils/productVariants";
import VariantPickerModal from "../../../components/POS/VariantPickerModal";

const normalizeProduct = (product: any) => {
  const rate =
    Number(
      product.rate ??
        product.selling_price_exc_tax ??
        product.selling_price_inc_tax ??
        product.selling_price ??
        product.selling_price_ex_tax ??
        product.sales_rate ??
        product.sales_price ??
        product.sale_price ??
        product.retail_price ??
        product.price ??
        product.mrp ??
        product.purchase_cost ??
        0,
    ) || 0;

  return {
    ...product,
    id: product.id,
    name: product.name ?? product.product_name ?? product.item_name ?? "",
    product_name: product.product_name ?? product.name ?? product.item_name ?? "",
    product_code: product.product_code ?? product.code ?? "",
    category: product.category_name ?? product.category ?? "General",
    unit: product.unit_name ?? product.unit ?? "Nos",
    rate,
    tax_pct: Number(product.sale_tax_percent ?? product.tax_pct ?? product.tax_rate ?? product.vat ?? 0) || 0,
  };
};

// A kitchen ticket is for items the kitchen actually prepares. Raw
// materials are purchase/stock-only (same hard exclusion as pos.tsx's
// isRawMaterial / ProductSearchInput.tsx's isRawMaterial — never sellable,
// so never orderable here either).
//
// 2026-08-24: Services are now the SAME kind of hard exclusion, not a soft
// default anymore — the kitchen doesn't prepare services, and stock now
// moves the moment a KOT is created (KotRepository.create_kot), so a
// service line has nothing for either side to do. An admin can no longer
// opt a specific service back onto the KOT screen via show_in_kot; the
// backend enforces the same rule unconditionally too (assert_no_service_
// items, KotRepository.create_kot) — this is defense in depth, not the
// only guard.
const isRawMaterial = (product: any) =>
  String(product.item_type || "product").toLowerCase() === "raw_material";

const isService = (product: any) =>
  String(product.item_type || "product").toLowerCase() === "service";

const isVisibleOnKot = (product: any) => {
  if (isRawMaterial(product) || isService(product)) return false;
  return Boolean(product.show_in_kot ?? true);
};

const calculateKotTotals = (items: CartItem[]) => {
  const rows = items.map((item) =>
    calcTaxLine(
      {
        qty: item.qty,
        rate: item.rate,
        tax_pct: item.tax_pct,
      },
      "exclusive",
    ),
  );
  const totals = calcTaxTotals(rows);
  return {
    subTotal: totals.sub_total,
    taxAmount: totals.tax_amount,
    grandTotal: totals.grand_total,
  };
};

interface CartItem {
  product_id?: number | null;
  product_name: string;
  product_code?: string | null;
  qty: number;
  unit: string;
  rate: number;
  tax_pct: number;
  specification?: string;
  discount_pct?: number;
}

type PosState = {
  source?: string;
  customer?: any;
  employee?: any;
  salesInfo?: any;
  cart?: CartItem[];
};

type KotSaveItem = {
  product_id: number | null;
  product_name: string;
  product_code: string | null;
  qty: number;
  unit: string;
  rate: number;
  tax_pct: number;
  specification?: string;
  discount_pct?: number;
};

type KotSavePayload = {
  customer_id: number | null;
  customer_name: string | null;
  phone: string | null;
  email: string | null;
  employee_id: number | null;
  order_type_id: number | null;
  order_type_name: string | null;
  floor_id: number | null;
  floor_name: string | null;
  section_id: number | null;
  section_name: string | null;
  table_id: number | null;
  table_name: string | null;
  table_no: string | null;
  chair_id: number | null;
  chair_name: string | null;
  currency: string;
  tax_mode: string;
  narration: string | null;
  items: KotSaveItem[];
};

export default function KOTPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const posState = location.state as PosState | undefined;

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>(["All", "General"]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [kotDetails, setKotDetails] = useState<KotDetails>(emptyKotDetails);
  const [orderTypes, setOrderTypes] = useState<any[]>(fallbackOrderTypes);
  const [floors, setFloors] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [tables, setTables] = useState<any[]>([]);
  const [chairs, setChairs] = useState<any[]>([]);

  const [presetMessages, setPresetMessages] = useState<
    { id: number; message: string }[]
  >([]);
  const [pendingNotes, setPendingNotes] = useState<Record<string, string>>({});
  const [notesTarget, setNotesTarget] = useState<
    { type: "product"; product: any } | { type: "cart"; index: number } | null
  >(null);

  const loadPresetMessages = () => {
    getPreparationMessages()
      .then((res) => {
        const list = (res?.data?.data || res?.data || []).filter(
          (m: any) => !m.is_deleted,
        );
        setPresetMessages(list);
      })
      .catch(() => setPresetMessages([]));
  };

  useEffect(() => {
    loadPresetMessages();
  }, []);

  useEffect(() => {
    if (posState?.source !== "pos" || !Array.isArray(posState.cart)) return;

    setCart(
      posState.cart
        .map((item) => ({
          product_id: item.product_id,
          product_name: item.product_name || "Unnamed Item",
          product_code: item.product_code || "",
          qty: Number(item.qty || 0),
          unit: item.unit || "Nos",
          rate: Number(item.rate || 0),
          tax_pct: Number(item.tax_pct || 0),
          specification: item.specification || "",
          discount_pct: Number(item.discount_pct || 0),
        }))
        .filter((item) => item.qty > 0),
    );
  }, [posState?.source, posState?.cart]);

  useEffect(() => {
    getProducts()
      .then((res) => {
        const data = (res?.data?.data || [])
          .map(normalizeProduct)
          .filter((product: any) => product.id && product.name)
          .filter(isVisibleOnKot);

        setProducts(data);

        const cats = Array.from(
          new Set(data.map((p: any) => p.category || "General")),
        ) as string[];

        setCategories(["All", ...new Set(["General", ...cats])]);
      })
      .catch(() => {
        setProducts([]);
        setCategories(["All", "General"]);
      });
  }, []);

  const loadKotMasters = () => {
    Promise.allSettled([
      getOrderTypes(),
      getFloors(),
      getSections(),
      getTables(),
      getChairs(),
    ]).then(([orderTypeResult, floorResult, sectionResult, tableResult, chairResult]) => {
      const loadedOrderTypes = responseList(orderTypeResult);

      setOrderTypes(
        loadedOrderTypes.length > 0 ? loadedOrderTypes : fallbackOrderTypes,
      );

      setFloors(responseList(floorResult));
      setSections(responseList(sectionResult));
      setTables(responseList(tableResult));
      setChairs(responseList(chairResult));
    });
  };

  useEffect(() => {
    loadKotMasters();
  }, []);

  const filteredProducts = products.filter((p) => {
    const name = p.name || p.product_name || "";
    const matchesCategory =
      activeCategory === "All" || (p.category || "General") === activeCategory;
    const matchesSearch = name.toLowerCase().includes(search.toLowerCase());
    // Strict opt-in: ONLY explicit `show_in_kot === true` reaches the kitchen.
    // Missing/null/undefined never does — the safe failure mode for a KOT grid
    // is to hide an item, never to silently send it to the kitchen.
    // Raw materials and Services are hard-blocked regardless of show_in_kot
    // — see isRawMaterial/isService above.
    const matchesKotVisibility =
      p.show_in_kot === true && !isRawMaterial(p) && !isService(p);

    return matchesCategory && matchesSearch && matchesKotVisibility;
  });

  // Distinct-SKU portion sizes (Quarter/Half/Full) share a
  // variant_group_key -- collapse siblings into one tile + size picker.
  // See utils/productVariants.ts.
  const kotItems = useMemo(
    () => groupProductsByVariant(filteredProducts),
    [filteredProducts],
  );
  const [pickerGroup, setPickerGroup] = useState<VariantGroup | null>(null);

  const addToCart = (p: any) => {
    const note = pendingNotes[String(p.id)] || "";

    setCart((prev) => {
      const existing = prev.find((c) => c.product_id === p.id);

      if (existing) {
        return prev.map((c) =>
          c.product_id === p.id
            ? { ...c, qty: c.qty + 1, specification: note || c.specification }
            : c,
        );
      }

      return [
        ...prev,
        {
          product_id: p.id,
          product_name: p.name || p.product_name || "Unnamed Item",
          product_code: p.product_code || "",
          qty: 1,
          unit: p.unit || "Nos",
          rate: Number(p.rate || 0),
          tax_pct: Number(p.tax_pct || 0),
          specification: note || p.specification || "",
          discount_pct: Number(p.discount_pct || 0),
        },
      ];
    });

    if (note) {
      setPendingNotes((prev) => {
        const next = { ...prev };
        delete next[String(p.id)];
        return next;
      });
    }
  };

  const handleCreatePreset = async (message: string) => {
    try {
      const res = await createPreparationMessage({ message });
      const created = res?.data?.data || res?.data || { id: Date.now(), message };
      loadPresetMessages();
      return created;
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail || "Failed to create preparation message",
      );
      return null;
    }
  };

  const notesInitialValue = (() => {
    if (!notesTarget) return "";
    if (notesTarget.type === "product") {
      return pendingNotes[String(notesTarget.product.id)] || "";
    }
    return cart[notesTarget.index]?.specification || "";
  })();

  const handleNotesDone = (note: string) => {
    if (!notesTarget) return;

    if (notesTarget.type === "product") {
      setPendingNotes((prev) => ({
        ...prev,
        [String(notesTarget.product.id)]: note,
      }));
    } else {
      setCart((prev) =>
        prev.map((c, i) =>
          i === notesTarget.index ? { ...c, specification: note } : c,
        ),
      );
    }

    setNotesTarget(null);
  };

  const updateQty = (index: number, qty: number) => {
    setCart((prev) =>
      prev.map((c, i) => (i === index ? { ...c, qty: Math.max(qty, 0) } : c)),
    );
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const cartTotals = useMemo(() => calculateKotTotals(cart), [cart]);

  const selectedInfo = [
    kotDetails.order_type_name,
    kotDetails.floor_name,
    kotDetails.section_name,
    kotDetails.table_name,
    kotDetails.chair_name,
  ].filter(Boolean);

  const handleSaveKot = async () => {
    if (cart.length === 0) {
      toast.error("Please add at least one item");
      return;
    }

    const validCart = cart.filter((item) => Number(item.qty || 0) > 0);

    if (validCart.length === 0) {
      toast.error("Please add at least one item with quantity greater than 0");
      return;
    }

    setSaving(true);

    try {
      const detailPayload = buildKotDetailPayload(kotDetails);

      const payload: KotSavePayload = {
        customer_id: posState?.customer?.id ?? null,
        customer_name:
          posState?.customer?.name ??
          posState?.customer?.ledger_name ??
          posState?.customer?.customer_name ??
          (posState?.source === "pos" ? "Cash Sale" : null),
        phone:
          posState?.customer?.phone ??
          posState?.customer?.phone_number ??
          null,
        email: posState?.customer?.email ?? null,
        employee_id: posState?.employee?.id ?? null,
        order_type_id: detailPayload.order_type_id ?? null,
        order_type_name: detailPayload.order_type_name ?? null,
        floor_id: detailPayload.floor_id ?? null,
        floor_name: detailPayload.floor_name ?? null,
        section_id: detailPayload.section_id ?? null,
        section_name: detailPayload.section_name ?? null,
        table_id: detailPayload.table_id ?? null,
        table_name: detailPayload.table_name ?? null,
        table_no: detailPayload.table_no ?? null,
        chair_id: detailPayload.chair_id ?? null,
        chair_name: detailPayload.chair_name ?? null,
        currency: "INR",
        tax_mode: "exclusive",
        narration:
          posState?.source === "pos"
            ? `Created from POS${
                posState?.salesInfo?.series ? ` - ${posState.salesInfo.series}` : ""
              }`
            : null,
        items: validCart.map((c) => ({
          product_id: c.product_id ?? null,
          product_name: c.product_name,
          product_code: c.product_code || null,
          qty: c.qty,
          unit: c.unit,
          rate: c.rate,
          tax_pct: c.tax_pct,
          specification: c.specification || "",
          discount_pct: Number(c.discount_pct || 0),
        })),
      };

      const res = await createKot(payload);

      toast.success("KOT saved");

      // Auto-fire the thermal kitchen ticket right after save — no manual
      // "Print" click needed here. Server response is the fully serialized
      // KOT (kot_no/kot_date/items/etc, KOTResponse schema), so print off
      // that rather than the local cart/payload, which lacks server-
      // assigned fields like kot_no. printKotTicket already renders at
      // 80mm/72mm thermal width and calls window.print() itself.
      const savedKot = res?.data?.data;
      if (savedKot) {
        printKotTicket(savedKot);
      }

      setCart([]);
      setKotDetails(emptyKotDetails);

      // Refresh table/chair master lists after save.
      loadKotMasters();
    } catch (err: any) {
      console.log(err);
      console.log(err?.response?.data);
      console.log(err?.response?.status);

      toast.error(
        err?.response?.data?.detail || err?.message || "Failed to save KOT",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-3 text-slate-900">
      <div className="mb-3 flex h-16 items-center justify-between rounded-lg border border-slate-200 bg-white px-5 shadow-sm">
        <div className="flex items-center gap-4 text-slate-600">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-100"
            title="Dashboard"
          >
            <Home size={22} fill="currentColor" />
          </button>

          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-100"
            title="KOT"
          >
            <Utensils size={22} />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="rounded-md border border-[#0146AD] bg-white px-5 py-2 text-sm font-semibold text-[#0146AD] transition hover:bg-[#eaf1fc]"
            onClick={() => setDetailsOpen(true)}
          >
            More info
          </button>

          <button
            type="button"
            className="rounded-md bg-[#0146AD] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-60"
            onClick={handleSaveKot}
            disabled={saving || cart.length === 0}
          >
            {saving ? "Saving..." : "Save KOT"}
          </button>
        </div>
      </div>

      <div className="grid min-h-[calc(100vh-6.5rem)] grid-cols-[345px_minmax(0,1fr)_548px] gap-3">
        <aside className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Categories
          </h2>

          <div className="space-y-2">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`h-9 w-full rounded-md px-4 text-left text-sm font-semibold transition ${
                  activeCategory === category
                    ? "bg-[#0146AD] text-white"
                    : "border border-slate-200 bg-white text-slate-900 hover:bg-slate-50"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </aside>

        <main className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <label className="relative block">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
            />

            <input
              className="h-11 w-full rounded-md border border-slate-300 bg-white pl-12 pr-4 text-sm outline-none placeholder:text-slate-400 focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]"
              placeholder="Search items"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          {filteredProducts.length === 0 ? (
            <EmptyItemsState />
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-3">
              {kotItems.map((item) => {
                if (isVariantGroup(item)) {
                  return (
                    <div
                      key={`group-${item.groupKey}`}
                      className="rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-[#0146AD] hover:shadow-md"
                    >
                      <div className="text-sm font-semibold text-slate-900">
                        {item.displayName}
                      </div>

                      <div className="mt-2 text-xs text-slate-500">
                        From Rs. {item.fromPrice.toFixed(2)}
                      </div>

                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => setPickerGroup(item)}
                          className="flex h-8 w-full items-center justify-center rounded-md bg-[#0146AD] text-xs font-semibold text-white hover:bg-[#003f98]"
                        >
                          Choose Size
                        </button>
                      </div>
                    </div>
                  );
                }

                const product = item;
                const name =
                  product.name || product.product_name || "Unnamed Item";
                const rate = Number(product.rate || 0);
                const hasNote = Boolean(pendingNotes[String(product.id)]);

                return (
                  <div
                    key={product.id}
                    className="rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-[#0146AD] hover:shadow-md"
                  >
                    <div className="text-sm font-semibold text-slate-900">
                      {name}
                    </div>

                    <div className="mt-2 text-xs text-slate-500">
                      Rs. {rate.toFixed(2)}
                    </div>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setNotesTarget({ type: "product", product })
                        }
                        className={`flex h-8 flex-1 items-center justify-center rounded-md border text-xs font-semibold ${
                          hasNote
                            ? "border-[#0146AD] bg-[#eaf1fc] text-[#0146AD]"
                            : "border-slate-300 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Notes
                      </button>

                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="flex h-8 flex-1 items-center justify-center rounded-md bg-[#0146AD] text-xs font-semibold text-white hover:bg-[#003f98]"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <VariantPickerModal
            open={Boolean(pickerGroup)}
            displayName={pickerGroup?.displayName ?? ""}
            variants={pickerGroup?.variants ?? []}
            onSelect={addToCart}
            onClose={() => setPickerGroup(null)}
          />
        </main>

        <aside className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-[#0146AD]">Cart</h2>

          {selectedInfo.length > 0 && (
            <div className="mb-4 rounded-md border border-[#c7dafb] bg-[#f2f7fe] px-3 py-2 text-xs font-semibold text-[#0146AD]">
              {selectedInfo.join(" / ")}
            </div>
          )}

          {cart.length === 0 ? (
            <p className="text-base text-slate-500">
              No items yet. Add items from the grid.
            </p>
          ) : (
            <div className="flex h-full flex-col">
              <div className="space-y-3 overflow-y-auto pr-1">
                {cart.map((item, index) => (
                  <div
                    key={`${item.product_id}-${index}`}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {item.product_name}
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          Rs. {item.rate.toFixed(2)} x {item.qty}
                        </div>

                        {item.specification ? (
                          <div className="mt-1 text-xs italic text-amber-700">
                            Note: {item.specification}
                          </div>
                        ) : null}

                        {item.discount_pct ? (
                          <div className="mt-0.5 text-xs text-slate-400">
                            Discount {item.discount_pct}%
                          </div>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(index)}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
                        title="Remove"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        className="h-9 w-20 rounded-md border border-slate-300 text-center text-sm outline-none focus:border-[#0146AD]"
                        value={item.qty}
                        onChange={(e) =>
                          updateQty(index, Number(e.target.value))
                        }
                      />

                      <button
                        type="button"
                        onClick={() => setNotesTarget({ type: "cart", index })}
                        className="h-9 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Notes
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-slate-200 pt-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Sub Total</span>
                    <span>Rs. {cartTotals.subTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax</span>
                    <span>Rs. {cartTotals.taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold">
                    <span>Total</span>
                    <span>Rs. {cartTotals.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      <KotDetailsModal
        open={detailsOpen}
        value={kotDetails}
        orderTypes={orderTypes}
        floors={floors}
        sections={sections}
        tables={tables}
        chairs={chairs}
        onChange={setKotDetails}
        onClose={() => setDetailsOpen(false)}
      />

      <KotNotesModal
        open={notesTarget !== null}
        presets={presetMessages}
        initialValue={notesInitialValue}
        onClose={() => setNotesTarget(null)}
        onDone={handleNotesDone}
        onCreatePreset={handleCreatePreset}
      />
    </div>
  );
}

function EmptyItemsState() {
  return (
    <div className="flex h-[420px] items-center justify-center text-sm font-medium text-slate-400">
      No data available
    </div>
  );
}

import { create } from "zustand";
import { roundNearest } from "../utils/money";
import { addonsOf, attachAddons, changeQty, setDishQty, splitOne, withoutLine } from "../utils/cartAddons";

// One item as returned by createKot()'s response (repository/billing/
// KotRepository.py::create_kot's `items` list) -- only the fields
// markCartSentToKot needs to sync the cart from the server-authoritative
// result. NOT re-derived/recomputed client-side -- passed straight
// through from the API response.
export type KotResponseItem = {
  id: number;
  product_id: number | null;
  product_name?: string;
  product_code?: string | null;
  rate: number;
  qty: number;
  unit?: string;
  entered_unit_id?: number | null;
  package_content_qty?: string | null;
  batch_allocations?: Array<{ batch_id: number; batch_no?: string; base_qty: string }> | null;
  tax_pct?: number;
  discount_pct?: number | null;
  kitchen_id?: number | null;
  // Snapshot stored on the KOT line at creation (false = direct-service).
  requires_kitchen?: boolean;
  bundle_id?: number | null;
  bundle_name?: string | null;
  bundle_instance_id?: string | null;
  /** The dish this add-on belongs to. */
  parent_line_id?: number | null;
};

// Restaurant/Cafe unified POS order state -- see project memory
// project_role_categorization_pos_kot_rebuild.md for the spec this
// implements. Deliberately a fresh store (not reusing pos.tsx's local
// useState cart) since pos.tsx is the separate, unrelated walk-in
// retail-billing screen (no KOT/table concept) and this store is scoped
// to the new table/token + Send-to-KOT + Settle-Bill flow only.

export type ActiveRole = "RESTAURANT" | "CAFE";

export type OrderType = {
  id: number;
  name: string;
  // "Delivery" isn't a distinct order_mode value the backend enforces
  // (kot_order_types.order_mode is a plain String column, no CHECK
  // constraint -- see models/billing/KotMasterModel.py) -- it's just
  // another admin-configured Order Type row, matched into the Delivery
  // tab slot by name the same way CartPanel.tsx already keyword-matches
  // Dine In/Takeaway/Online. Added to the union so TS knows about it too.
  order_mode: "Dine In" | "Takeaway" | "Delivery" | "Online";
};

export type ComboComponentLine = {
  product_id: number;
  product_name: string;
  qty: number;
  unit?: string;
};

export type CartLine = {
  line_key: string;
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  sales_unit_id?: number;
  package_content_qty?: string;
  sales_conversion_factor?: number;
  /** UOM v3 S4: rate per base unit, kept so a unit change prices the line per entered unit. */
  base_unit_rate?: number;
  price_source?: "price_list";
  requires_batch?: boolean;
  batch_allocations?: Array<{ batch_id: number; base_qty: string }>;
  rate: number;
  tax_pct: number;
  discount_pct: number;
  // Marks whether this line has already been included in a KOT sent to
  // the kitchen -- lets "Send to KOT" send only the delta on a repeat
  // send instead of re-firing already-cooking items.
  sentToKot: boolean;
  // The KOTItem row id this line became once sent -- needed at Settle
  // Bill time to build the required kot_items:[{id, billed_qty}] payload
  // (backend rejects a KOT-sourced invoice without it). Undefined until
  // markCartSentToKot() fills it in from the createKot() response.
  kot_item_id?: number;
  // Open Item support (2026-09-01): a manually named/priced dish with no
  // catalog product behind it (product_id stays undefined on this line).
  // Since the backend can't snapshot Product.kitchen_id for a line with
  // no product, an optional kot_kitchens station is picked directly on
  // the Open Item form and sent as-is (KotSchema.KOTItemCreate.kitchen_id,
  // validated server-side in KotRepository.create_kot). Meaningless/
  // ignored on a normal product line -- the server always derives that
  // line's kitchen routing from the Product master instead.
  kitchen_id?: number | null;
  // Direct-service snapshot (false = never on a kitchen ticket). Stamped from
  // the product on add and from the KOT line on send/resume; undefined = legacy.
  requires_kitchen?: boolean;
  // Auto-managed Packaging/Delivery charge line (see setFeeLine below) --
  // added/removed by mode switching, never hand-edited in the cart grid,
  // and always excluded from the KOT payload (buildKotItems in
  // RestaurantCafePOS.tsx filters on this) since the kitchen has no use
  // for a packaging-charge line. Still billed normally on Settle Bill.
  isFeeLine?: boolean;
  // Kitchen note for this one item ("Cold", "No ice"). Sent as KOT line `specification`, printed on the kitchen
  // ticket under the item; never on the customer bill.
  specification?: string;
  // Combo identity fields:
  bundle_id?: number;
  bundle_name?: string;
  bundle_instance_id?: string;
  // Add-on of another cart line (utils/cartAddons.ts).
  parent_key?: string;
  per_dish?: number;
  isComboParent?: boolean;
  isComboComponent?: boolean;
  comboComponents?: ComboComponentLine[];
};

export type OrderMeta = {
  tableId: number | null;
  tableName: string | null;
  tokenNumber: string;
  waiterId: number | null;
  waiterName: string | null;
  customerId: number | null;
  customerName: string | null;
  orderType: OrderType | null;
  activeKotIds: number[];
  activeKotNos: string[];
  discountAmount: number;

  // ── Order-mode metadata (OrderModeModal.tsx) ──────────────────────────────
  // Dine In
  coverCount: number | null;
  // Takeaway / Delivery
  customerPhone: string;
  // Delivery
  deliveryAddress: string;
  /** Delivery only. true = cash on delivery, false = the cashier said it is already paid, null = not asked yet
   *  (treated as cash on delivery, so a rider is never told "nothing to collect" by mistake). */
  isCod: boolean | null;
  // Optional -- who's taking this delivery, assignable any time (at order
  // creation or later) and never required to confirm/send the KOT
  // (2026-09-04). Employee, not a login User -- no separate Driver/
  // Delivery staff_role exists yet (models/creations/employee_model.py
  // has no role column at all), so OrderModeModal.tsx's dropdown just
  // lists every Employee, same fallback the request itself called out.
  driverId: number | null;
  driverName: string | null;
  // Online
  // Free text now (2026-09-02) -- was a fixed "Swiggy"|"Zomato"|"Direct
  // Web" union; OrderModeModal.tsx now sources suggestions from the
  // admin's own Order Type master data (order_mode === "Online" rows)
  // via a combobox, with free typing always allowed as fallback so a
  // tenant with no Online Order Types set up yet is never blocked.
  aggregatorPlatform: string | null;
  platformOrderId: string;
  riderPickupPin: string;

  // Free-text kitchen note for the whole order (2026-09-04) -- printed on
  // the KOT ticket via kotPrint.ts's narration field, not sent to the
  // Invoice. Separate from the per-item note (CartLine.specification).
  narration: string;
};

const emptyOrderMeta: OrderMeta = {
  tableId: null,
  tableName: null,
  tokenNumber: "",
  waiterId: null,
  waiterName: null,
  customerId: null,
  customerName: null,
  orderType: null,
  activeKotIds: [],
  activeKotNos: [],
  discountAmount: 0,
  coverCount: null,
  customerPhone: "",
  deliveryAddress: "",
  isCod: null,
  driverId: null,
  driverName: null,
  aggregatorPlatform: null,
  platformOrderId: "",
  riderPickupPin: "",
  narration: "",
};

type CatalogProduct = {
  id?: number;
  product_name?: string;
  name?: string;
  product_code?: string;
  unit?: string;
  unit_name?: string;
  price?: number;
  tax_pct?: number;
  // false = direct-service product (no kitchen preparation)
  requires_kitchen?: boolean;
  requires_batch?: boolean;
};

const keyOf = (line: CartLine) => line.line_key;
let lineNo = 0;
/** Unique in this browser tab: a key made from the cart length came back after a line was removed. */
const newKey = (start: string) => `${start}::${Date.now().toString(36)}${(lineNo += 1)}`;

const catalogLine = (product: CatalogProduct): CartLine => ({
  line_key: newKey(`${product.id ?? "adhoc"}::${product.product_code ?? ""}`),
  product_id: product.id,
  product_name: product.product_name || product.name || "",
  product_code: product.product_code,
  qty: 1,
  unit: product.unit_name || product.unit || "Nos",
  rate: Number(product.price) || 0,
  tax_pct: Number(product.tax_pct) || 0,
  discount_pct: 0,
  sentToKot: false,
  requires_kitchen: product.requires_kitchen === false ? false : undefined,
  requires_batch: product.requires_batch === true,
});

/** Links sent add-on lines to the cart line of their dish, as the server stored it. */
function linkSentAddons(cart: CartLine[], items: { id: number; parent_line_id?: number | null }[]): CartLine[] {
  const parentOf = new Map(items.map((i) => [i.id, i.parent_line_id ?? null]));
  const keyByItem = new Map(cart.filter((l) => l.kot_item_id != null).map((l) => [l.kot_item_id as number, l.line_key]));
  return cart.map((l) => {
    if (l.kot_item_id == null || !parentOf.has(l.kot_item_id)) return l;
    const parent = parentOf.get(l.kot_item_id);
    return { ...l, parent_key: parent == null ? undefined : keyByItem.get(parent) };
  });
}

interface PosOrderState {
  activeRole: ActiveRole;
  cart: CartLine[];
  orderMeta: OrderMeta;

  setActiveRole: (role: ActiveRole) => void;
  addOpenItem: (input: {
    name: string;
    qty: number;
    rate: number;
    tax_pct: number;
    kitchen_id?: number | null;
  }) => void;
  addItem: (product: {
    id?: number;
    product_name?: string;
    name?: string;
    product_code?: string;
    unit?: string;
    unit_name?: string;
    price?: number;
    tax_pct?: number;
    // false = direct-service product (no kitchen preparation)
    requires_kitchen?: boolean;
    requires_batch?: boolean;
  }) => void;
  /** A new line of the dish with these add-ons under it. */
  addDishWithAddons: (product: CatalogProduct, addons: CatalogProduct[]) => void;
  /** Add-ons for a line in the cart: on every plate of it, or on one plate only. */
  addAddons: (lineKey: string, addons: CatalogProduct[], onOnePlate?: boolean) => void;
  addCombo: (
    bundle: {
      id: number;
      name: string;
      price: number;
      items?: Array<{ product_id: number; product_name?: string | null; qty: number }>;
    },
    qty?: number,
  ) => void;
  updateQty: (lineKey: string, delta: number) => void;
  setQty: (lineKey: string, qty: number) => void;
  setLineNote: (lineKey: string, note: string) => void;
  setSaleUnit: (lineKey: string, unitId: number, unitName: string, content: string, rate?: number, factor?: number) => void;
  /** UOM v3 S7: price-list price for unsent lines of a product still at the price they were added with. */
  applyListPrice: (productId: number, addedRate: number, price: number) => void;
  setBatchAllocations: (lineKey: string, allocations: Array<{ batch_id: number; base_qty: string }>) => void;
  applyKotBilling: (billed: { id: number; billed_qty: number }[]) => void;
  removeLine: (lineKey: string) => void;
  clearCart: () => void;
  setOrderMeta: (patch: Partial<OrderMeta>) => void;
  // Adds/updates/removes the one Packaging or Delivery charge line for
  // this order (line_key "fee::packaging" / "fee::delivery" -- fixed and
  // idempotent, so switching modes back and forth adjusts the existing
  // line instead of piling up duplicates). rate <= 0 or null removes it.
  setFeeLine: (kind: "packaging" | "delivery", label: string, rate: number | null) => void;
  // Manual custom additional charges (Option A: Legacy mode).
  addManualCharge: (name: string, amount: number) => void;
  updateManualCharge: (lineKey: string, amount: number) => void;
  removeManualCharge: (lineKey: string) => void;
  // `kotItems` is the raw items[] array from createKot()'s response --
  // server-authoritative rate/qty/discount_pct per KOT item, straight
  // from the DB row the backend just created (see KotResponseItem). Not
  // a client-guessed id map -- this is what lets the cart reflect the
  // real resolved price (including an Offer split) after Send-to-KOT.
  markCartSentToKot: (kotId: number, kotNo: string, kotItems?: KotResponseItem[]) => void;
  // Pulls an already-created KOT (fetched from GET /kot -- see
  // KotRepository._serialize for the exact shape) back into this screen
  // as the live order -- cart lines rebuilt from kot.items (only the
  // qty - billed_qty remainder per line, so a partially-billed ticket
  // doesn't get double-billed), orderMeta rebuilt from the KOT's own
  // columns + its order_meta_json (token_number/customer_phone/
  // delivery_address/is_cod/aggregator_platform/platform_order_id/
  // rider_pickup_pin/cover_count -- same snake_case keys
  // RestaurantCafePOS.tsx's buildOrderMetaJson wrote when this KOT was
  // first created). Caller resolves the OrderType object (kot only
  // carries order_type_id/name, not the order_mode this store needs) and
  // is responsible for guarding against clobbering an order already in
  // progress -- this always overwrites cart+orderMeta unconditionally.
  resumeKot: (kot: any, orderType: OrderType | null) => void;
  // Same idea as resumeKot but for ALL of a table's currently-running
  // KOTs at once (2026-09-04, NewOrderModal's tap-an-Occupied-table case)
  // -- a table can have more than one open KOT (a second round of items
  // sent before the first was billed), so hydrating from just one would
  // silently drop the other round's items from the cart and leave its id
  // out of activeKotIds, and the next Send to KOT would then re-fire
  // items that are already cooking. Table/customer/waiter/token/cover
  // meta is taken from kots[0] (same table, expected consistent across
  // rounds); items and activeKotIds/activeKotNos are merged from every
  // kot passed in. Same caller-guards-against-clobbering contract as
  // resumeKot -- always overwrites cart+orderMeta unconditionally.
  // `carry` = unsent lines the cashier typed before picking this occupied table; they follow the running ones.
  resumeTableKots: (kots: any[], orderType: OrderType | null, carry?: CartLine[]) => void;
  resetOrder: () => void;
}

export const usePosOrderStore = create<PosOrderState>()((set) => ({
  activeRole: "RESTAURANT",
  cart: [],
  orderMeta: emptyOrderMeta,

  setActiveRole: (role) => set({ activeRole: role }),

  // Open Item -- always a distinct new line (no dedupe-by-lineKey like
  // addItem does for catalog products): the same dish name typed twice
  // in one order is two separate manually-priced lines, not a qty bump
  // on the first one.
  addOpenItem: (input) => {
    set((state) => ({
      cart: [
        ...state.cart,
        {
          line_key: `openitem::${Date.now()}::${state.cart.length}`,
          product_id: undefined,
          product_name: input.name,
          product_code: undefined,
          qty: input.qty,
          unit: "Nos",
          rate: input.rate,
          tax_pct: input.tax_pct,
          discount_pct: 0,
          sentToKot: false,
          kitchen_id: input.kitchen_id ?? null,
        },
      ],
    }));
  },

  addItem: (product) => {
    const id = product.id;
    set((state) => {
      const existing =
        id != null
          ? state.cart.find(
              (line) =>
                line.product_id === id &&
                (line.product_code ?? "") === (product.product_code ?? "") &&
                !line.sentToKot &&
                !line.isComboParent &&
                !line.bundle_id &&
                !line.parent_key &&
                addonsOf(state.cart, line.line_key).length === 0 &&
                !line.specification,
            )
          : undefined;
      if (existing) {
        return {
          cart: state.cart.map((line) =>
            line.line_key === existing.line_key
              ? { ...line, qty: line.qty + 1 }
              : line,
          ),
        };
      }
      return {
        cart: [...state.cart, catalogLine(product)],
      };
    });
  },

  addDishWithAddons: (product, addons) => {
    const dish = catalogLine(product);
    set((state) => ({
      cart: attachAddons([...state.cart, dish], keyOf, dish.line_key, addons, (l, a) => l.product_id === a.id, catalogLine),
    }));
  },

  addAddons: (lineKey, addons, onOnePlate = false) => {
    set((state) => {
      const line = state.cart.find((l) => l.line_key === lineKey);
      if (!line || line.sentToKot || line.parent_key) return state;
      const copy = (l: CartLine) => ({ ...l, line_key: newKey(`${l.product_id ?? "adhoc"}::${l.product_code ?? ""}`) });
      const { cart, key } = onOnePlate ? splitOne(state.cart, keyOf, lineKey, copy) : { cart: state.cart, key: lineKey };
      return { cart: attachAddons(cart, keyOf, key, addons, (l, a) => l.product_id === a.id, catalogLine) };
    });
  },

  addCombo: (bundle, addQty = 1) => {
    const qty = Math.max(1, Number(addQty) || 1);
    const bundleInstanceId = `client_bundle_${bundle.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((state) => {
      const existing = state.cart.find(
        (line) => line.bundle_id === bundle.id && line.isComboParent && !line.sentToKot,
      );
      if (existing) {
        return {
          cart: state.cart.map((line) =>
            line.line_key === existing.line_key
              ? { ...line, qty: line.qty + qty }
              : line,
          ),
        };
      }
      return {
        cart: [
          ...state.cart,
          {
            line_key: `combo::${bundle.id}::${Date.now()}::${state.cart.length}`,
            product_id: undefined,
            product_name: bundle.name,
            product_code: undefined,
            qty,
            unit: "Combo",
            rate: Number(bundle.price) || 0,
            tax_pct: 0,
            discount_pct: 0,
            sentToKot: false,
            isComboParent: true,
            bundle_id: bundle.id,
            bundle_name: bundle.name,
            bundle_instance_id: bundleInstanceId,
            comboComponents: (bundle.items || []).map((bi) => ({
              product_id: bi.product_id,
              product_name: bi.product_name || `Item #${bi.product_id}`,
              qty: Number(bi.qty) || 1,
              unit: "Nos",
            })),
          },
        ],
      };
    });
  },

  updateQty: (lineKey, delta) => {
    set((state) => ({ cart: changeQty(state.cart, keyOf, lineKey, delta) }));
  },

  setLineNote: (lineKey, note) => {
    const text = note.trim();
    set((state) => ({
      cart: state.cart.map((line) => (line.line_key === lineKey ? { ...line, specification: text || undefined } : line)),
    }));
  },

  setQty: (lineKey, qty) => {
    set((state) => ({ cart: setDishQty(state.cart, keyOf, lineKey, qty) }));
  },

  setSaleUnit: (lineKey, unitId, unitName, content, rate, factor) => {
    set((state) => ({
      cart: state.cart.map((line) => {
        if (line.line_key !== lineKey || line.sentToKot) return line;
        // UOM v3 S4: with no unit price, the line is priced per entered unit from its base-unit rate
        // (rate = base rate x conversion factor). Before this, a Bag kept the per-KG rate.
        const baseRate = line.base_unit_rate ?? Number(line.rate) / (Number(line.sales_conversion_factor) || 1);
        const derived = factor != null && Number(factor) > 0 && Number.isFinite(baseRate)
          ? baseRate * Number(factor) : line.rate;
        return { ...line, sales_unit_id: unitId, unit: unitName,
          package_content_qty: content, sales_conversion_factor: factor, base_unit_rate: baseRate,
          batch_allocations: line.sales_unit_id === unitId && line.package_content_qty === content
            ? line.batch_allocations : [], rate: rate ?? derived };
      }),
    }));
  },

  applyListPrice: (productId, addedRate, price) => {
    set((state) => ({
      cart: state.cart.map((line) => {
        if (line.sentToKot || Number(line.product_id) !== Number(productId)) return line;
        if (Number(line.rate) !== Number(addedRate)) return line;                 // edited or already priced
        if ((line.batch_allocations || []).length) return line;                   // batch pricing wins
        if (line.sales_conversion_factor != null && Number(line.sales_conversion_factor) !== 1) return line;
        return { ...line, rate: price, base_unit_rate: price, price_source: "price_list" };
      }),
    }));
  },

  setBatchAllocations: (lineKey, allocations) => {
    set((state) => ({ cart: state.cart.map((line) =>
      line.line_key === lineKey && !line.sentToKot
        ? { ...line, batch_allocations: allocations } : line) }));
  },

  applyKotBilling: (billed) => {
    const byId = new Map(billed.map((line) => [line.id, line.billed_qty]));
    set((state) => ({
      cart: state.cart.map((line) => {
        const billedQty = line.kot_item_id == null ? 0 : byId.get(line.kot_item_id) ?? 0;
        return billedQty ? { ...line, qty: Math.max(0, line.qty - billedQty) } : line;
      }).filter((line) => line.qty > 0),
    }));
  },

  removeLine: (lineKey) => {
    set((state) => ({ cart: withoutLine(state.cart, keyOf, lineKey) }));
  },

  clearCart: () => set({ cart: [] }),

  setOrderMeta: (patch) => set((state) => ({ orderMeta: { ...state.orderMeta, ...patch } })),

  setFeeLine: (kind, label, rate) => {
    const lineKey = `fee::${kind}`;
    set((state) => {
      const withoutFee = state.cart.filter((line) => line.line_key !== lineKey);
      if (!rate || rate <= 0) {
        return { cart: withoutFee };
      }
      return {
        cart: [
          ...withoutFee,
          {
            line_key: lineKey,
            product_id: undefined,
            product_name: label,
            product_code: undefined,
            qty: 1,
            unit: "Nos",
            rate,
            tax_pct: 0,
            discount_pct: 0,
            sentToKot: false,
            isFeeLine: true,
          },
        ],
      };
    });
  },

  addManualCharge: (name, amount) => {
    const trimmed = (name || "").trim();
    if (!trimmed || !(Number(amount) > 0)) return;
    const lineKey = `charge::${Date.now()}::${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      cart: [
        ...state.cart,
        {
          line_key: lineKey,
          product_id: undefined,
          product_name: trimmed,
          product_code: undefined,
          qty: 1,
          unit: "Nos",
          rate: roundNearest(Number(amount)),
          tax_pct: 0,
          discount_pct: 0,
          sentToKot: false,
          isFeeLine: true,
        },
      ],
    }));
  },

  updateManualCharge: (lineKey, amount) => {
    if (!(Number(amount) > 0)) return;
    set((state) => ({
      cart: state.cart.map((line) =>
        line.line_key === lineKey
          ? { ...line, rate: roundNearest(Number(amount)) }
          : line,
      ),
    }));
  },

  removeManualCharge: (lineKey) => {
    set((state) => ({
      cart: state.cart.filter((line) => line.line_key !== lineKey),
    }));
  },

  markCartSentToKot: (kotId, kotNo, kotItems = []) => {
    set((state) => {
      // Only the lines that were actually unsent get flipped/stamped here
      // -- an already-sent line from an earlier round keeps its own
      // kot_item_id/rate untouched rather than being overwritten by
      // whatever this call's response happens to contain for that
      // product_id.
      const nextCart: typeof state.cart = [];
      const consumedKotItems = new Set<(typeof kotItems)[number]>();
      for (const line of state.cart) {
        if (line.sentToKot) {
          nextCart.push(line);
          continue;
        }

        if (line.isComboParent) {
          // Unsent combo parent line is fulfilled by the server's expanded items below.
          continue;
        }

        if (line.product_id == null) {
          // Open Item (no catalog product, no offer eligibility) -- no
          // product_id to match a KOT response item against. Preserve
          // prior behavior: sentToKot flips, kot_item_id/rate are left as
          // submitted (the backend never overrides an Open Item's price).
          nextCart.push({ ...line, sentToKot: true, kot_item_id: undefined });
          continue;
        }

        // Only match against normal products (items without a bundle_id).
        // Each server item is CONSUMED by at most one cart line: the cart can
        // hold several unsent lines of the same product (addItem does not
        // merge repeat clicks), and matching every line against every
        // same-product server item multiplied them (2 lines x 2 items = 4
        // lines, double the total). A line takes server items in order until
        // its own qty is covered -- one item normally, several when the
        // backend split the line (offers).
        const matches: typeof kotItems = [];
        let covered = 0;
        while (covered < Number(line.qty) - 1e-9) {
          const idx = kotItems.findIndex(
            (item) => item.product_id === line.product_id && !item.bundle_id && !consumedKotItems.has(item),
          );
          if (idx === -1) break;
          const item = kotItems[idx];
          consumedKotItems.add(item);
          matches.push(item);
          covered += Number(item.qty) || 0;
          if (!(Number(item.qty) > 0)) break;
        }

        if (matches.length === 0) {
          // Shouldn't happen for a real product line, but never silently
          // drop it -- flip sentToKot and keep the line as submitted.
          nextCart.push({ ...line, sentToKot: true });
          continue;
        }

        if (matches.length === 1) {
          // Common case, no split: sync rate/discount_pct/kot_item_id
          // from the single server-authoritative KOT item.
          const m = matches[0];
          nextCart.push({
            ...line,
            sentToKot: true,
            kot_item_id: m.id,
            sales_unit_id: m.entered_unit_id ?? line.sales_unit_id,
            package_content_qty: m.package_content_qty ?? line.package_content_qty,
            batch_allocations: m.batch_allocations ?? line.batch_allocations,
            rate: m.rate,
            requires_kitchen: m.requires_kitchen ?? line.requires_kitchen,
            discount_pct: m.discount_pct ?? line.discount_pct,
          });
          continue;
        }

        // Split: the backend divided this one requested line into
        // multiple authoritative KOT items
        matches.forEach((m, i) => {
          nextCart.push({
            ...line,
            line_key: i === 0 ? line.line_key : `${line.line_key}::split${i}`,
            sentToKot: true,
            kot_item_id: m.id,
            sales_unit_id: m.entered_unit_id ?? line.sales_unit_id,
            package_content_qty: m.package_content_qty ?? line.package_content_qty,
            batch_allocations: m.batch_allocations ?? line.batch_allocations,
            rate: m.rate,
            requires_kitchen: m.requires_kitchen ?? line.requires_kitchen,
            qty: m.qty,
            discount_pct: m.discount_pct ?? 0,
          });
        });
      }

      // Add all combo items returned by the server for this KOT
      const comboItems = kotItems.filter((item) => item.bundle_id != null);
      for (const ci of comboItems) {
        nextCart.push({
          line_key: `kot::${kotId}::${ci.id}::${ci.bundle_instance_id || ci.bundle_id}`,
          product_id: ci.product_id ?? undefined,
          product_name: ci.product_name || "Combo Item",
          product_code: ci.product_code ?? undefined,
          qty: ci.qty,
          unit: ci.unit || "Nos",
          rate: ci.rate,
          tax_pct: ci.tax_pct || 0,
          discount_pct: ci.discount_pct ?? 0,
          sentToKot: true,
          kot_item_id: ci.id,
          sales_unit_id: ci.entered_unit_id ?? undefined,
          package_content_qty: ci.package_content_qty ?? undefined,
          batch_allocations: ci.batch_allocations ?? undefined,
          kitchen_id: ci.kitchen_id ?? null,
          requires_kitchen: ci.requires_kitchen,
          bundle_id: ci.bundle_id ?? undefined,
          bundle_name: ci.bundle_name ?? undefined,
          bundle_instance_id: ci.bundle_instance_id ?? undefined,
          isComboComponent: true,
        });
      }
      // Generated rewards have no original cart line. Keep every real KOT
      // item so settlement includes its quantity and frozen server price.
      const represented = new Set(nextCart.map((line) => line.kot_item_id));
      for (const item of kotItems) {
        if (represented.has(item.id)) continue;
        nextCart.push({ line_key: `kot::${kotId}::${item.id}`, product_id: item.product_id ?? undefined,
          product_name: item.product_name || "Reward", product_code: item.product_code ?? undefined,
          qty: item.qty, unit: item.unit || "Nos", rate: item.rate, discount_pct: item.discount_pct ?? 0,
          tax_pct: item.tax_pct || 0, kitchen_id: item.kitchen_id, sentToKot: true, kot_item_id: item.id,
          sales_unit_id: item.entered_unit_id ?? undefined,
          package_content_qty: item.package_content_qty ?? undefined,
          batch_allocations: item.batch_allocations ?? undefined });
      }
      return {
        cart: linkSentAddons(nextCart, kotItems),
        orderMeta: {
          ...state.orderMeta,
          activeKotIds: [...state.orderMeta.activeKotIds, kotId],
          activeKotNos: [...state.orderMeta.activeKotNos, kotNo],
        },
      };
    });
  },

  resumeKot: (kot, orderType) => {
    if (kot?.is_cancelled) return;
    const meta = (kot?.order_meta_json ?? {}) as Record<string, unknown>;
    const items = (kot?.items ?? [])
      .map((item: any) => {
        const qty = Number(item.qty || 0);
        const billedQty = Number(item.billed_qty || 0);
        return { item, remaining: Math.max(qty - billedQty, 0) };
      })
      .filter(({ item, remaining }: { item: any; remaining: number }) => remaining > 0 && item.line_status !== "cancelled")
      .map(
        ({ item, remaining }: { item: any; remaining: number }, idx: number): CartLine => ({
          line_key: `kot::${kot.id}::${item.id}::${idx}`,
          product_id: item.product_id ?? undefined,
          product_name: item.product_name || "KOT Item",
          product_code: item.product_code ?? undefined,
          qty: remaining,
          unit: item.unit || "Nos",
          rate: Number(item.rate || 0),
          tax_pct: Number(item.tax_pct || 0),
          discount_pct: Number(item.discount_pct || 0),
          sentToKot: true,
          kot_item_id: item.id,
          sales_unit_id: item.entered_unit_id ?? undefined,
          package_content_qty: item.package_content_qty ?? undefined,
          batch_allocations: item.batch_allocations ?? undefined,
          kitchen_id: item.kitchen_id ?? null,
          specification: item.specification ?? undefined,
          requires_kitchen: item.requires_kitchen,
          bundle_id: item.bundle_id ?? undefined,
          bundle_name: item.bundle_name ?? undefined,
          bundle_instance_id: item.bundle_instance_id ?? undefined,
          isComboComponent: Boolean(item.bundle_id),
        }),
      );

    set({
      cart: linkSentAddons(items, kot?.items ?? []),
      orderMeta: {
        ...emptyOrderMeta,
        tableId: kot?.table_id ?? null,
        tableName: kot?.table_name ?? null,
        tokenNumber: (meta.token_number as string) || "",
        waiterId: kot?.employee_id ?? null,
        waiterName: null,
        customerId: kot?.customer_id ?? null,
        customerName: kot?.customer_name ?? null,
        orderType,
        activeKotIds: kot?.id != null ? [kot.id] : [],
        activeKotNos: kot?.kot_no ? [kot.kot_no] : [],
        discountAmount: 0,
        coverCount: (meta.cover_count as number) ?? null,
        customerPhone: (meta.customer_phone as string) || kot?.phone || "",
        deliveryAddress: (meta.delivery_address as string) || "",
        isCod: typeof meta.is_cod === "boolean" ? meta.is_cod : null,
        driverId: (meta.driver_id as number) ?? null,
        driverName: (meta.driver_name as string) || null,
        aggregatorPlatform: (meta.aggregator_platform as string) ?? null,
        platformOrderId: (meta.platform_order_id as string) || "",
        riderPickupPin: (meta.rider_pickup_pin as string) || "",
        narration: (meta.narration as string) || kot?.narration || "",
      },
    });
  },

  resumeTableKots: (kots, orderType, carry = []) => {
    const seenKotIds = new Set<number>();
    const activeKots = (kots || []).filter((k: any) => {
      if (k.id == null || k.is_cancelled || k.merged_into_kot_id != null || k.billing_state === "fully_billed") return false;
      if (seenKotIds.has(k.id)) return false;
      seenKotIds.add(k.id);
      return true;
    });
    if (activeKots.length === 0) return;
    const primary = activeKots[0];
    const meta = (primary?.order_meta_json ?? {}) as Record<string, unknown>;

    // Same per-item remaining-qty mapping resumeKot uses, just run once
    // per kot and concatenated -- line_key is already prefixed with the
    // owning kot's id (kot::<kotId>::<itemId>::<idx>) so two rounds' keys
    // never collide even though idx restarts at 0 each round.
    const items: CartLine[] = activeKots.flatMap((kot: any) =>
      (kot?.items ?? [])
        .map((item: any) => {
          const qty = Number(item.qty || 0);
          const billedQty = Number(item.billed_qty || 0);
          return { item, remaining: Math.max(qty - billedQty, 0) };
        })
        .filter(({ item, remaining }: { item: any; remaining: number }) => remaining > 0 && item.line_status !== "cancelled")
        .map(
          ({ item, remaining }: { item: any; remaining: number }, idx: number): CartLine => ({
            line_key: `kot::${kot.id}::${item.id}::${idx}`,
            product_id: item.product_id ?? undefined,
            product_name: item.product_name || "KOT Item",
            product_code: item.product_code ?? undefined,
            qty: remaining,
            unit: item.unit || "Nos",
            rate: Number(item.rate || 0),
            tax_pct: Number(item.tax_pct || 0),
            discount_pct: Number(item.discount_pct || 0),
            sentToKot: true,
            kot_item_id: item.id,
            sales_unit_id: item.entered_unit_id ?? undefined,
            package_content_qty: item.package_content_qty ?? undefined,
            batch_allocations: item.batch_allocations ?? undefined,
            kitchen_id: item.kitchen_id ?? null,
            specification: item.specification ?? undefined,
            requires_kitchen: item.requires_kitchen,
            bundle_id: item.bundle_id ?? undefined,
            bundle_name: item.bundle_name ?? undefined,
            bundle_instance_id: item.bundle_instance_id ?? undefined,
            isComboComponent: Boolean(item.bundle_id),
          }),
        ),
    );

    set({
      cart: [...linkSentAddons(items, activeKots.flatMap((k: any) => k.items ?? [])), ...carry],
      orderMeta: {
        ...emptyOrderMeta,
        tableId: primary?.table_id ?? null,
        tableName: primary?.table_name ?? null,
        tokenNumber: (meta.token_number as string) || "",
        waiterId: primary?.employee_id ?? null,
        waiterName: null,
        customerId: primary?.customer_id ?? null,
        customerName: primary?.customer_name ?? null,
        orderType,
        activeKotIds: activeKots.map((k: any) => k.id),
        activeKotNos: activeKots.map((k: any) => k.kot_no).filter(Boolean),
        discountAmount: 0,
        coverCount: (meta.cover_count as number) ?? null,
        customerPhone: (meta.customer_phone as string) || primary?.phone || "",
        deliveryAddress: (meta.delivery_address as string) || "",
        isCod: typeof meta.is_cod === "boolean" ? meta.is_cod : null,
        driverId: (meta.driver_id as number) ?? null,
        driverName: (meta.driver_name as string) || null,
        aggregatorPlatform: (meta.aggregator_platform as string) ?? null,
        platformOrderId: (meta.platform_order_id as string) || "",
        riderPickupPin: (meta.rider_pickup_pin as string) || "",
        narration: (meta.narration as string) || primary?.narration || "",
      },
    });
  },

  resetOrder: () => set({ cart: [], orderMeta: emptyOrderMeta }),
}));

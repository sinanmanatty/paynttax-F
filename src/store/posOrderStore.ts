import { create } from "zustand";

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

export type CartLine = {
  line_key: string;
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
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
  // Auto-managed Packaging/Delivery charge line (see setFeeLine below) --
  // added/removed by mode switching, never hand-edited in the cart grid,
  // and always excluded from the KOT payload (buildKotItems in
  // RestaurantCafePOS.tsx filters on this) since the kitchen has no use
  // for a packaging-charge line. Still billed normally on Settle Bill.
  isFeeLine?: boolean;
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
  isCod: boolean;
  // Online
  // Free text now (2026-09-02) -- was a fixed "Swiggy"|"Zomato"|"Direct
  // Web" union; OrderModeModal.tsx now sources suggestions from the
  // admin's own Order Type master data (order_mode === "Online" rows)
  // via a combobox, with free typing always allowed as fallback so a
  // tenant with no Online Order Types set up yet is never blocked.
  aggregatorPlatform: string | null;
  platformOrderId: string;
  riderPickupPin: string;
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
  isCod: false,
  aggregatorPlatform: null,
  platformOrderId: "",
  riderPickupPin: "",
};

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
  }) => void;
  updateQty: (lineKey: string, delta: number) => void;
  setQty: (lineKey: string, qty: number) => void;
  removeLine: (lineKey: string) => void;
  clearCart: () => void;
  setOrderMeta: (patch: Partial<OrderMeta>) => void;
  // Adds/updates/removes the one Packaging or Delivery charge line for
  // this order (line_key "fee::packaging" / "fee::delivery" -- fixed and
  // idempotent, so switching modes back and forth adjusts the existing
  // line instead of piling up duplicates). rate <= 0 or null removes it.
  setFeeLine: (kind: "packaging" | "delivery", label: string, rate: number | null) => void;
  markCartSentToKot: (kotId: number, kotNo: string, itemIdByProductId?: Record<number, number>) => void;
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
    const name = product.product_name || product.name || "";
    const lineKey = id != null ? `${id}::${product.product_code ?? ""}` : `adhoc::${name}::${Date.now()}`;

    set((state) => {
      const existing = state.cart.find((line) => line.line_key === lineKey && !line.sentToKot);
      if (existing) {
        return {
          cart: state.cart.map((line) =>
            line.line_key === lineKey && !line.sentToKot
              ? { ...line, qty: line.qty + 1 }
              : line,
          ),
        };
      }
      return {
        cart: [
          ...state.cart,
          {
            line_key: `${lineKey}::${state.cart.length}`,
            product_id: id,
            product_name: name,
            product_code: product.product_code,
            qty: 1,
            unit: product.unit_name || product.unit || "Nos",
            rate: Number(product.price) || 0,
            tax_pct: Number(product.tax_pct) || 0,
            discount_pct: 0,
            sentToKot: false,
          },
        ],
      };
    });
  },

  updateQty: (lineKey, delta) => {
    set((state) => ({
      cart: state.cart
        .map((line) =>
          line.line_key === lineKey ? { ...line, qty: line.qty + delta } : line,
        )
        .filter((line) => line.qty > 0),
    }));
  },

  setQty: (lineKey, qty) => {
    set((state) => ({
      cart: state.cart
        .map((line) => (line.line_key === lineKey ? { ...line, qty } : line))
        .filter((line) => line.qty > 0),
    }));
  },

  removeLine: (lineKey) => {
    set((state) => ({ cart: state.cart.filter((line) => line.line_key !== lineKey) }));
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

  markCartSentToKot: (kotId, kotNo, itemIdByProductId = {}) => {
    set((state) => ({
      // Only the lines that were actually unsent get flipped/stamped here
      // -- an already-sent line from an earlier round keeps its own
      // kot_item_id untouched rather than being overwritten by whatever
      // this call's map happens to contain for that product_id.
      cart: state.cart.map((line) =>
        line.sentToKot
          ? line
          : {
              ...line,
              sentToKot: true,
              kot_item_id: line.product_id != null ? itemIdByProductId[line.product_id] : undefined,
            },
      ),
      orderMeta: {
        ...state.orderMeta,
        activeKotIds: [...state.orderMeta.activeKotIds, kotId],
        activeKotNos: [...state.orderMeta.activeKotNos, kotNo],
      },
    }));
  },

  resetOrder: () => set({ cart: [], orderMeta: emptyOrderMeta }),
}));

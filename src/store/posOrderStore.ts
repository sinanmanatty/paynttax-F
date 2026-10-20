import { create } from "zustand";

// One item as returned by createKot()'s response (repository/billing/
// KotRepository.py::create_kot's `items` list) -- only the fields
// markCartSentToKot needs to sync the cart from the server-authoritative
// result. NOT re-derived/recomputed client-side -- passed straight
// through from the API response.
export type KotResponseItem = {
  id: number;
  product_id: number | null;
  rate: number;
  qty: number;
  discount_pct?: number | null;
  product_name?: string;
  product_code?: string;
  unit?: string;
  tax_pct?: number;
  kitchen_id?: number | null;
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
  // Invoice. Separate from per-line item notes (none exist yet on CartLine).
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
  isCod: false,
  driverId: null,
  driverName: null,
  aggregatorPlatform: null,
  platformOrderId: "",
  riderPickupPin: "",
  narration: "",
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
  resumeTableKots: (kots: any[], orderType: OrderType | null) => void;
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

  markCartSentToKot: (kotId, kotNo, kotItems = []) => {
    set((state) => {
      // Only the lines that were actually unsent get flipped/stamped here
      // -- an already-sent line from an earlier round keeps its own
      // kot_item_id/rate untouched rather than being overwritten by
      // whatever this call's response happens to contain for that
      // product_id.
      const nextCart: typeof state.cart = [];
      for (const line of state.cart) {
        if (line.sentToKot) {
          nextCart.push(line);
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

        const matches = kotItems.filter((item) => item.product_id === line.product_id);

        if (matches.length === 0) {
          // Shouldn't happen for a real product line, but never silently
          // drop it -- flip sentToKot and keep the line as submitted.
          nextCart.push({ ...line, sentToKot: true });
          continue;
        }

        if (matches.length === 1) {
          // Common case, no split: sync rate/discount_pct/kot_item_id
          // from the single server-authoritative KOT item. This is the
          // fix -- the cart used to keep whatever rate the client
          // submitted (e.g. normal rate) even when the backend actually
          // resolved and billed an Offer rate; now it reflects the real
          // KOTItem row, never recomputed here.
          const m = matches[0];
          nextCart.push({
            ...line,
            sentToKot: true,
            kot_item_id: m.id,
            rate: m.rate,
            discount_pct: m.discount_pct ?? line.discount_pct,
          });
          continue;
        }

        // Split: the backend divided this one requested line into
        // multiple authoritative KOT items -- e.g. an Offer's per-
        // customer cap only partially covered the requested qty, so the
        // eligible portion was billed at the offer rate and the rest at
        // normal rate (services/billing/offerResolutionService.py::
        // apply_offer_pricing_to_items). One CartLine's single `rate`
        // field can't represent two different prices for the same
        // product, so this line becomes one cart line per real KOT item
        // the server actually created, each carrying its own kot_item_id/
        // rate/qty untouched from the response.
        matches.forEach((m, i) => {
          nextCart.push({
            ...line,
            line_key: i === 0 ? line.line_key : `${line.line_key}::split${i}`,
            sentToKot: true,
            kot_item_id: m.id,
            rate: m.rate,
            qty: m.qty,
            discount_pct: m.discount_pct ?? 0,
          });
        });
      }

      // Generated rewards have no original cart line. Keep every real KOT
      // item so settlement includes its quantity and frozen server price.
      const represented = new Set(nextCart.map((line) => line.kot_item_id));
      for (const item of kotItems) {
        if (represented.has(item.id)) continue;
        nextCart.push({ line_key: `kot::${kotId}::${item.id}`, product_id: item.product_id ?? undefined,
          product_name: item.product_name || "Reward", product_code: item.product_code,
          qty: item.qty, unit: item.unit || "Nos", rate: item.rate, discount_pct: item.discount_pct ?? 0,
          tax_pct: item.tax_pct || 0, kitchen_id: item.kitchen_id, sentToKot: true, kot_item_id: item.id });
      }
      return {
        cart: nextCart,
        orderMeta: {
          ...state.orderMeta,
          activeKotIds: [...state.orderMeta.activeKotIds, kotId],
          activeKotNos: [...state.orderMeta.activeKotNos, kotNo],
        },
      };
    });
  },

  resumeKot: (kot, orderType) => {
    const meta = (kot?.order_meta_json ?? {}) as Record<string, unknown>;
    const items = (kot?.items ?? [])
      .map((item: any) => {
        const qty = Number(item.qty || 0);
        const billedQty = Number(item.billed_qty || 0);
        return { item, remaining: Math.max(qty - billedQty, 0) };
      })
      .filter(({ remaining }: { remaining: number }) => remaining > 0)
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
          kitchen_id: item.kitchen_id ?? null,
        }),
      );

    set({
      cart: items,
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
        isCod: Boolean(meta.is_cod),
        driverId: (meta.driver_id as number) ?? null,
        driverName: (meta.driver_name as string) || null,
        aggregatorPlatform: (meta.aggregator_platform as string) ?? null,
        platformOrderId: (meta.platform_order_id as string) || "",
        riderPickupPin: (meta.rider_pickup_pin as string) || "",
        narration: (meta.narration as string) || kot?.narration || "",
      },
    });
  },

  resumeTableKots: (kots, orderType) => {
    if (!kots || kots.length === 0) return;
    const primary = kots[0];
    const meta = (primary?.order_meta_json ?? {}) as Record<string, unknown>;

    // Same per-item remaining-qty mapping resumeKot uses, just run once
    // per kot and concatenated -- line_key is already prefixed with the
    // owning kot's id (kot::<kotId>::<itemId>::<idx>) so two rounds' keys
    // never collide even though idx restarts at 0 each round.
    const items: CartLine[] = kots.flatMap((kot: any) =>
      (kot?.items ?? [])
        .map((item: any) => {
          const qty = Number(item.qty || 0);
          const billedQty = Number(item.billed_qty || 0);
          return { item, remaining: Math.max(qty - billedQty, 0) };
        })
        .filter(({ remaining }: { remaining: number }) => remaining > 0)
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
            kitchen_id: item.kitchen_id ?? null,
          }),
        ),
    );

    set({
      cart: items,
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
        activeKotIds: kots.map((k: any) => k.id).filter((id) => id != null),
        activeKotNos: kots.map((k: any) => k.kot_no).filter(Boolean),
        discountAmount: 0,
        coverCount: (meta.cover_count as number) ?? null,
        customerPhone: (meta.customer_phone as string) || primary?.phone || "",
        deliveryAddress: (meta.delivery_address as string) || "",
        isCod: Boolean(meta.is_cod),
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

// Which cart / KOT lines belong on a KITCHEN ticket.
// Direct-service lines (requires_kitchen === false: bottled water, packaged
// drinks) are billed and stock-posted but never prepared in a kitchen.
//
// Precedence: the snapshot stored on the KOT line (copied onto the cart line
// on send/resume) wins -- historical KOTs must not change when the product
// master is edited later. The live product setting is only a fallback for
// lines that have no snapshot yet (not yet sent, or legacy payloads).

import { nestLines } from "./cartAddons";

export type TicketLine = {
  id?: number;
  parent_line_id?: number | null;
  product_id?: number | null;
  product_name?: string;
  product_code?: string | null;
  qty: number;
  unit?: string;
  bundle_name?: string | null;
  isFeeLine?: boolean;
  requires_kitchen?: boolean;
  specification?: string | null;   // kitchen note stored on the KOT line
  line_status?: string | null;
  kitchen_id?: number | null;       // station snapshot on the KOT line / cart line
};

export function isKitchenLine(line: TicketLine, directProductIds: ReadonlySet<number>): boolean {
  if (typeof line.requires_kitchen === "boolean") return line.requires_kitchen;
  return !(line.product_id != null && directProductIds.has(Number(line.product_id)));
}

type KitchenTicketItem = Pick<TicketLine, "product_name" | "product_code" | "qty" | "unit" | "bundle_name"> & {
  specification?: string;
  kitchen_id: number | null;
  is_addon?: boolean;
  addon_of?: string;
  other_addons?: string[];
};

const otherAddons = (addons: TicketLine[]) =>
  addons.length > 0 ? { other_addons: addons.map((a) => `${a.qty} x ${a.product_name ?? "Item"}`) } : {};

export function buildKitchenTicketItems(lines: TicketLine[], directProductIds: ReadonlySet<number>): KitchenTicketItem[] {
  const kitchen = lines.filter((l) => !l.isFeeLine && isKitchenLine(l, directProductIds));
  const sameTicket = (a: TicketLine, b: TicketLine) => (a.kitchen_id ?? null) === (b.kitchen_id ?? null);
  const dishOf = (l: TicketLine) => (l.parent_line_id == null ? undefined : lines.find((d) => d.id === l.parent_line_id));
  // Tickets are cut per station: an add-on stands under its dish only when both go to the same one. Otherwise each
  // ticket names the other half.
  const nested = nestLines(kitchen, (l) => l.id ?? l, (l) => {
    const dish = dishOf(l);
    return dish && sameTicket(dish, l) ? dish.id : null;
  });
  return nested.map(({ line: l, isAddon }) => ({
      product_name: l.product_name,
      product_code: l.product_code,
      qty: l.qty,
      unit: l.unit,
      bundle_name: l.bundle_name,
      specification: l.specification ?? undefined,
      kitchen_id: l.kitchen_id ?? null,
      ...(isAddon ? { is_addon: true } : dishOf(l) ? { addon_of: dishOf(l)?.product_name } : {}),
      ...otherAddons(lines.filter((a) => a.parent_line_id != null && a.parent_line_id === l.id && !(kitchen.includes(a) && sameTicket(a, l)))),
    }));
}

// Server KOT response items: always carry the snapshot; absent = legacy = kitchen.
export function buildKitchenTicketItemsFromKot(items: TicketLine[]) {
  return buildKitchenTicketItems(
    items.filter((i) => (i.line_status ?? "pending") !== "cancelled"),
    new Set(),
  );
}

// Reprint = ONE KOT's own lines (never the whole cart / other rounds), with
// the stored quantities, kitchen notes and requires_kitchen snapshot.
// Empty result = direct-only (or all cancelled): caller prints nothing.
export function buildKotReprintItems(kot: { items?: TicketLine[] } | null | undefined) {
  return buildKitchenTicketItemsFromKot(kot?.items ?? []);
}

/** Lines a cancellation slip names: of a whole KOT everything the kitchen still had, of one void just that line. */
export function buildKotCancelItems(kot: { items?: (TicketLine & { id?: number })[] } | null | undefined, itemId?: number) {
  const items = kot?.items ?? [];
  if (itemId === undefined) return buildKitchenTicketItemsFromKot(items);
  // The add-ons the server voided with the dish stop being cooked too.
  return buildKitchenTicketItems(items.filter((i) => i.id === itemId
    || (i.parent_line_id != null && i.parent_line_id === itemId && i.line_status === "cancelled")), new Set());
}

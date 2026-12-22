import type { CartLine, OrderMeta } from "../../store/posOrderStore";
import type { PosOrderSettle } from "../../services/billing/posOrderService";
import type { InvoiceCreate, InvoiceItemCreate } from "../../services/billing/invoiceService";
import { currencySign, formatMoney } from "../../utils/currency";
import { paymentSlack, roundNearest } from "../../utils/money";
import type { KitchenMode } from "../../utils/kitchenMode";

export type PayMode = "CASH" | "BANK" | "CREDIT";
/** A part of a split bill paid through one Payment Mode (GPay, Card...): settles into that mode's own bank. */
export type SplitBankLeg = { payModeId: number; bank_id: number; amount: number };
export type SplitPayment = { mode: PayMode; amount: number; bank_id: number | null };

type SettleCheckInput = {
  /** Tenant kitchen mode: only "screen" cares whether the kitchen marked lines ready. */
  kitchenMode: KitchenMode;
  /** The cashier already chose "Bill anyway" for lines the kitchen has not marked ready. */
  ignoreNotReady?: boolean;
  /** Cash-on-delivery order whose cash the cashier has not confirmed yet. */
  codCashPending?: boolean;
  cart: Array<Pick<CartLine, "kot_item_id">>;
  /** Live kitchen status per KOT item id. */
  itemStatusById: Record<number, string | undefined>;
  splitMode: boolean;
  splitAmounts: Record<PayMode, string>;
  /** Bank parts of the split by Payment Mode. When present they replace the single BANK part. */
  splitBankLegs?: SplitBankLeg[];
  paymentMode: PayMode;
  customerId: number | null;
  bankId: number | null;
  /** Rounded amount the bill must be paid in full. */
  cartPayable: number;
};

export type SettleCheck =
  | { ok: false; message: string; needsConfirm?: boolean; confirm?: "cod" }
  | { ok: true; hasCashLeg: boolean; splitPayments: SplitPayment[] };

/**
 * Everything that must be true before Settle Bill sends anything: a customer
 * for credit, and a split that adds up to the total. With a kitchen screen the
 * cashier is also asked before billing lines the kitchen has not marked ready (a question, not a block:
 * "needsConfirm"). Order of checks matters (first failing check is the one the cashier sees). The server
 * re-validates the rest.
 */
export function checkSettlePreconditions(input: SettleCheckInput): SettleCheck {
  const { kitchenMode, ignoreNotReady, codCashPending, cart, itemStatusById, splitMode, splitAmounts, splitBankLegs, paymentMode, customerId, bankId, cartPayable } = input;

  // Kitchen screen only: lines the kitchen has not marked ready. Warn, let the cashier bill anyway
  // (guests leave, kitchens forget to tap). Printer/counter-only tenants have nothing to tap.
  if (kitchenMode === "screen" && !ignoreNotReady) {
    const notReady = cart.filter(
      (l) => l.kot_item_id != null && itemStatusById[l.kot_item_id as number] !== "completed",
    );
    if (notReady.length > 0) {
      return { ok: false, needsConfirm: true, message: `${notReady.length} item(s) not marked ready by the kitchen` };
    }
  }

  // No cash-drawer shift in this POS: a cash sale needs nothing open first.
  const hasCashLeg = splitMode
    ? (parseFloat(splitAmounts.CASH) || 0) > 0
    : paymentMode === "CASH";

  // Credit/Due sales need a real customer on the invoice.
  if (paymentMode === "CREDIT" && customerId == null) {
    return { ok: false, message: "Select a customer (New Order) before billing on Due/Credit" };
  }

  let splitPayments: SplitPayment[] = [];
  if (splitMode) {
    // The single BANK part settles through the POS-selected bank; the backend requires a bank on
    // every BANK split and never substitutes the primary bank.
    const legs = (splitBankLegs ?? []).filter((l) => l.amount > 0);
    splitPayments = (["CASH", "BANK", "CREDIT"] as const)
      .flatMap((mode): SplitPayment[] => {
        if (mode === "BANK" && legs.length > 0) {
          // One BANK part per Payment Mode, each through its own bank (legs of one bank are added together).
          const byBank = new Map<number, number>();
          legs.forEach((l) => byBank.set(l.bank_id, roundNearest((byBank.get(l.bank_id) ?? 0) + l.amount)));
          return [...byBank].map(([bank_id, amount]) => ({ mode, amount, bank_id }));
        }
        return [{ mode, amount: parseFloat(splitAmounts[mode]) || 0, bank_id: mode === "BANK" ? bankId ?? null : null }];
      })
      .filter((p) => p.amount > 0);
    if (splitPayments.some((p) => p.mode === "BANK" && p.bank_id == null)) {
      return { ok: false, message: "Select a bank before billing part of the amount by Bank" };
    }
    if (splitPayments.some((p) => p.mode === "CREDIT") && customerId == null) {
      return { ok: false, message: "Select a customer (New Order) before billing part on Due/Credit" };
    }
    const paid = roundNearest(splitPayments.reduce((s, p) => s + p.amount, 0));
    const due = cartPayable;
    if (splitPayments.length === 0 || Math.abs(paid - due) > paymentSlack()) {
      return {
        ok: false,
        message: `Split payments (${currencySign()}${formatMoney(paid)}) must equal total (${currencySign()}${formatMoney(due)})`,
      };
    }
  }

  // Saving records the cash as received, so it must be in the shop first. Bank or Due needs no question.
  if (codCashPending && hasCashLeg) {
    return { ok: false, needsConfirm: true, confirm: "cod", message: "Has the rider brought the cash?" };
  }

  return { ok: true, hasCashLeg, splitPayments };
}

/** Partial billing (V2): quantity to bill per sent KOT line, each between zero and the line's qty. */
export function buildBilledKotItems(
  sentLines: Array<Pick<CartLine, "kot_item_id" | "qty">>,
  billQtyByKotItem: Record<number, string | number | undefined>,
): { ok: true; items: { id: number; billed_qty: number }[] } | { ok: false; message: string } {
  const all = sentLines.map((line) => ({
    id: line.kot_item_id as number,
    billed_qty: Number(billQtyByKotItem[line.kot_item_id as number] ?? line.qty),
  }));
  if (all.some((line, index) => !Number.isFinite(line.billed_qty)
        || line.billed_qty < 0 || line.billed_qty > sentLines[index].qty)) {
    return { ok: false, message: "Bill quantity must be between zero and the remaining KOT quantity" };
  }
  const items = all.filter((line) => line.billed_qty > 0);
  if (!items.length) return { ok: false, message: "Select at least one KOT quantity to bill" };
  return { ok: true, items };
}

type PaymentFields = {
  orderMeta: OrderMeta;
  /** The account's own default employee: the bill is attributed to it when no waiter is picked (the server requires one). */
  defaultEmployeeId?: number | null;
  paymentMode: PayMode;
  bankId: number | null;
  shiftId?: number | null;
  splitMode: boolean;
  splitPayments: SplitPayment[];
  orderMetaJson: Record<string, unknown> | undefined;
  activeKotIds: number[];
};

// Fields shared by the V2 settle body and the legacy invoice body.
function commonBillFields(p: PaymentFields) {
  const { orderMeta } = p;
  return {
    customer_id: orderMeta.customerId ?? undefined,
    customer_name: orderMeta.customerName ?? undefined,
    phone: orderMeta.customerPhone || undefined,
    employee_id: orderMeta.waiterId ?? p.defaultEmployeeId ?? undefined,
    discount_amount: orderMeta.discountAmount || undefined,
    auto_round_off: true as const,
    payment_method: p.paymentMode,
    bank_id: p.paymentMode === "BANK" ? p.bankId ?? undefined : undefined,
    shift_id: p.shiftId ?? undefined,
    ...(p.splitMode && p.splitPayments.length > 0 ? { payments: p.splitPayments } : {}),
    order_meta_json: p.orderMetaJson,
  };
}

/** Body for POST /pos-orders/{id}/settle. */
export function buildV2SettlePayload(
  p: PaymentFields & { expectedVersion: number; kotItems: { id: number; billed_qty: number }[] },
): PosOrderSettle {
  return {
    expected_version: p.expectedVersion,
    ...commonBillFields(p),
    ...(p.activeKotIds.length > 0 ? { source_ids: p.activeKotIds } : {}),
    kot_items: p.kotItems,
  };
}

/** Legacy invoice lines: every cart line. */
export function buildLegacyInvoiceItems(cart: CartLine[]): InvoiceItemCreate[] {
  return cart.map((l) => ({
    product_id: l.product_id,
    product_name: l.product_name,
    product_code: l.product_code,
    qty: l.qty,
    unit: l.unit,
    rate: l.rate,
    kot_item_id: l.kot_item_id,
    sales_unit_id: l.sales_unit_id,
    package_content_qty: l.package_content_qty || undefined,
    discount_pct: l.discount_pct,
    tax_pct: l.tax_pct,
  }));
}

/** The backend rejects a KOT-sourced invoice without explicit kot_items: every sent line, billed in full. */
export function buildLegacyKotItems(cart: CartLine[]) {
  return cart
    .filter((l) => l.kot_item_id != null)
    .map((l) => ({ id: l.kot_item_id as number, billed_qty: l.qty }));
}

/** Legacy POST /sale body for a restaurant bill. */
export function buildLegacyInvoicePayload(
  p: PaymentFields & { items: InvoiceItemCreate[]; kotItems: { id: number; billed_qty: number }[] },
): InvoiceCreate {
  return {
    ...commonBillFields(p),
    status: "posted",
    items: p.items,
    ...(p.activeKotIds.length > 0
      ? {
          source_type: "kot" as const,
          source_id: p.activeKotIds[p.activeKotIds.length - 1],
          source_ids: p.activeKotIds,
          kot_items: p.kotItems,
        }
      : {}),
  };
}

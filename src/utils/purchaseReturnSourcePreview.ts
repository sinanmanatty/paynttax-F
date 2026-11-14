// ACC-06H1: exact preview of what the server saves for a Purchase Return against saved Purchase lines.
// Mirrors repository/inventory/purchaseReturnRepository.py::_derive_source_values in scaled-integer arithmetic
// (money 4 dp, quantity 6 dp, ROUND_HALF_EVEN like Decimal.quantize), so there is no float drift:
//   returned so far after a line = saved value x cumulative qty / purchased qty (the line that exhausts the quantity
//   takes exactly what earlier ACTIVE returns left), header discount = original line allocation, same telescoping.
// Saved line discount is already inside the saved values and is never applied twice.
// UOM (Phase 6): a source line with a frozen unit snapshot is measured in its BASE unit, exactly like the server:
//   the requested quantity is converted with the frozen conversion factor (25 KG of a 100 KG Bag = 25 of 100, i.e.
//   0.25 Bag) and earlier returns count by their base quantity. Base quantities use 9 dp (the server's precision).
//   Lines without a snapshot keep the purchase-unit measure above, unchanged. The return quantity itself is never
//   changed here: only the previewed amounts are.

export interface SourceLine {
  purchase_item_id?: number | null;
  purchased_qty: number;
  returned_linked_qty?: number;
  amount?: number;
  discount_amt?: number;
  tax_amt?: number;
  total?: number;
  header_discount_share?: number;
  returned_amount?: number;
  returned_discount_amt?: number;
  returned_tax_amt?: number;
  returned_total?: number;
  // UOM snapshot of the source line (get_returnable_items). already_returned_base_qty is null for a line without a
  // snapshot; for a converted line it is the base quantity of its active returns.
  entered_unit_id?: number | null;
  base_unit_id?: number | null;
  conversion_factor?: string | number | null;
  already_returned_base_qty?: string | number | null;
}

/** The source line's frozen unit snapshot (fields of get_returnable_items), enough to measure a request in base units. */
export type UnitSnapshot = Pick<SourceLine, "entered_unit_id" | "base_unit_id" | "conversion_factor" | "already_returned_base_qty">;

export interface SourceRequest {
  purchase_item_id?: number | null;
  qty: number;
  /** Unit the quantity is entered in: the purchase unit (default) or the line's frozen base unit. */
  return_unit_id?: number | null;
}

export interface SourceLineValues {
  amount: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
}

const MONEY = 4;
const QTY = 6;
const BASE_QTY = 9;
const BASE_SCALE = 10n ** BigInt(BASE_QTY);

function scaled(value: unknown, decimals: number): bigint {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0n;
  const text = n.toFixed(decimals);
  const negative = text.startsWith("-");
  const digits = text.replace("-", "").replace(".", "");
  const v = BigInt(digits);
  return negative ? -v : v;
}

function roundDiv(n: bigint, d: bigint): bigint {
  const q = n / d;
  const twice = 2n * (n % d);
  if (twice > d) return q + 1n;
  if (twice === d) return q % 2n === 0n ? q : q + 1n;
  return q;
}

const min = (a: bigint, b: bigint) => (a < b ? a : b);
const max = (a: bigint, b: bigint) => (a > b ? a : b);
const toNumber = (v: bigint) => Number(v) / 10 ** MONEY;

/** A base quantity (number or decimal string from the API) scaled to 9 dp, and back, for exact comparisons. */
export const scaleBaseQty = (value: unknown): bigint => scaled(value, BASE_QTY);
export const baseQtyToNumber = (value: bigint): number => Number(value) / Number(BASE_SCALE);

/** True when the server measures this source line in its base unit (frozen unit snapshot present). */
export function hasBaseSnapshot(line: UnitSnapshot): boolean {
  return line.already_returned_base_qty != null && Number(line.conversion_factor) > 0;
}

/** Requested quantity in the line's frozen base unit, scaled to 9 dp, or null when the unit is neither the purchase
 *  unit nor the frozen base unit (the server rejects such a line). No unit means the purchase unit, as on the server. */
export function requestBaseQty(line: UnitSnapshot, qty: number, returnUnitId?: number | null): bigint | null {
  const unit = Number(returnUnitId) || 0;
  const base = Number(line.base_unit_id) || 0;
  const entered = Number(line.entered_unit_id) || 0;
  const value = scaled(qty, BASE_QTY);
  if (unit > 0 && unit === base) return value;                        // entered in the base unit (e.g. 25 KG)
  if (unit > 0 && unit !== entered) return null;                      // unsupported unit
  return roundDiv(value * scaled(line.conversion_factor, BASE_QTY), BASE_SCALE); // purchase unit (e.g. 0.25 Bag)
}

/** One request measured the way the server measures it: [requested, purchased, already returned] in one scale, plus
 *  the server's final-quantity tolerance (1e-6) in that scale. Null when the request cannot be measured. */
function measure(line: SourceLine, req: SourceRequest) {
  if (hasBaseSnapshot(line)) {
    const qty = requestBaseQty(line, req.qty, req.return_unit_id);
    if (qty === null) return null;
    return {
      qty,
      purchased: roundDiv(scaled(line.purchased_qty, BASE_QTY) * scaled(line.conversion_factor, BASE_QTY), BASE_SCALE),
      returned: scaled(line.already_returned_base_qty, BASE_QTY),
      tolerance: 1000n,
    };
  }
  return {
    qty: scaled(req.qty, QTY),
    purchased: scaled(line.purchased_qty, QTY),
    returned: scaled(line.returned_linked_qty ?? 0, QTY),
    tolerance: 1n,
  };
}

/** Per request index: the values the server will save; plus the derived header discount (sum of line shares).
 *  Requests with no usable saved source line (no id, qty <= 0, saved total <= 0) are not in `lines`, exactly as
 *  on the server, which leaves such lines to the client calculation. */
export function previewSourceReturn(lines: SourceLine[], requests: SourceRequest[]) {
  const byId = new Map<number, SourceLine>();
  lines.forEach((l) => { if (l.purchase_item_id) byId.set(Number(l.purchase_item_id), l); });

  // running state per line: [qty, amount, discount, tax, total] already returned (earlier returns + this request)
  const done = new Map<number, bigint[]>();
  const out: Record<number, SourceLineValues> = {};
  let headerShares = 0n;
  let any = false;

  requests.forEach((req, idx) => {
    const id = Number(req.purchase_item_id) || 0;
    const line = byId.get(id);
    if (!line) return;
    const m = measure(line, req);
    if (!m || m.qty <= 0n) return;
    const { qty, purchased } = m;
    const saved = [line.amount, line.discount_amt, line.tax_amt, line.total].map((v) => scaled(v, MONEY));
    if (purchased <= 0n || saved[3] <= 0n) return;

    if (!done.has(id)) {
      done.set(id, [
        m.returned,
        scaled(line.returned_amount ?? 0, MONEY),
        scaled(line.returned_discount_amt ?? 0, MONEY),
        scaled(line.returned_tax_amt ?? 0, MONEY),
        scaled(line.returned_total ?? 0, MONEY),
      ]);
    }
    const state = done.get(id)!;
    const remaining = purchased - state[0];
    const use = min(qty, max(remaining, 0n));
    const isFinal = use >= remaining - m.tolerance; // server tolerance 1e-6 (one unit at 6 dp, 1000 at 9 dp)
    const cumulative = state[0] + use;

    const values = saved.map((sv, i) =>
      isFinal
        ? max(sv - state[i + 1], 0n)
        : max(min(roundDiv(sv * cumulative, purchased), sv) - state[i + 1], 0n),
    );
    out[idx] = {
      amount: toNumber(values[0]),
      discount_amount: toNumber(values[1]),
      tax_amount: toNumber(values[2]),
      total: toNumber(values[3]),
    };
    const share = scaled(line.header_discount_share ?? 0, MONEY);
    headerShares += roundDiv(share * cumulative, purchased) - roundDiv(share * state[0], purchased);
    state[0] = cumulative;
    values.forEach((v, i) => { state[i + 1] += v; });
    any = true;
  });

  return { lines: out, headerDiscount: any ? toNumber(headerShares) : null };
}

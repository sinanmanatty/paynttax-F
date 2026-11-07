// ACC-06H1: exact preview of what the server saves for a Purchase Return against saved Purchase lines.
// Mirrors repository/inventory/purchaseReturnRepository.py::_derive_source_values in scaled-integer arithmetic
// (money 4 dp, quantity 6 dp, ROUND_HALF_EVEN like Decimal.quantize), so there is no float drift:
//   returned so far after a line = saved value x cumulative qty / purchased qty (the line that exhausts the quantity
//   takes exactly what earlier ACTIVE returns left), header discount = original line allocation, same telescoping.
// Saved line discount is already inside the saved values and is never applied twice.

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
}

export interface SourceRequest {
  purchase_item_id?: number | null;
  qty: number;
}

export interface SourceLineValues {
  amount: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
}

const MONEY = 4;
const QTY = 6;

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
    const qty = scaled(req.qty, QTY);
    if (!line || qty <= 0n) return;
    const purchased = scaled(line.purchased_qty, QTY);
    const saved = [line.amount, line.discount_amt, line.tax_amt, line.total].map((v) => scaled(v, MONEY));
    if (purchased <= 0n || saved[3] <= 0n) return;

    if (!done.has(id)) {
      done.set(id, [
        scaled(line.returned_linked_qty ?? 0, QTY),
        scaled(line.returned_amount ?? 0, MONEY),
        scaled(line.returned_discount_amt ?? 0, MONEY),
        scaled(line.returned_tax_amt ?? 0, MONEY),
        scaled(line.returned_total ?? 0, MONEY),
      ]);
    }
    const state = done.get(id)!;
    const remaining = purchased - state[0];
    const use = min(qty, max(remaining, 0n));
    const isFinal = use >= remaining - 1n; // server tolerance 1e-6 == one unit at 6 dp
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

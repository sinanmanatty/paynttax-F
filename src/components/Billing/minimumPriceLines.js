// UOM v3 audit F2 (frontend): the minimum selling price applies to the NET unit price a line charges -- after
// its line discount and its share of the invoice (header) discount -- not to its list rate. The server is the
// authority (POST /pricing/minimum-check returns net_rate; posting re-checks and an approval binds that exact
// net price). The client only has to send the same inputs the server will use at posting:
//   qty, discount_pct and the line's header_discount_amt.
// The header discount share is allocated here with an EXACT port of the server rule
// (repository/billing/taxCalculation.py: header_discount_base + allocate_header_discount): 4-decimal
// ROUND_HALF_UP shares proportional to (qty*rate - line discount), remainder on the last eligible line,
// overshoot moved back to earlier lines. All arithmetic is BigInt decimal, never binary floating point, so the
// share sent equals the share posting computes for the same lines in the same order.

const SCALE = 40n;
const ONE = 10n ** SCALE;
const UNIT4 = 10n ** (SCALE - 4n);        // 0.0001 at SCALE

// Number or numeric string -> BigInt scaled by 10^40. A Number goes through String(), the same shortest
// round-trip digits Python's str(float) produces, so the value equals Decimal(str(value)) on the server.
export function toScaled(value) {
  let text = typeof value === "number" ? String(value) : String(value ?? "").trim();
  if (text === "" || text === "NaN" || text === "Infinity" || text === "-Infinity") text = "0";
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!match) return 0n;
  const [, sign, whole = "", fraction = "", exponent = "0"] = match;
  let digits = (whole + fraction).replace(/^0+(?=\d)/, "") || "0";
  let point = fraction.length - Number(exponent);          // digits after the decimal point
  if (point < 0) { digits += "0".repeat(-point); point = 0; }
  const shift = Number(SCALE) - point;
  const scaled = shift >= 0 ? BigInt(digits) * 10n ** BigInt(shift) : BigInt(digits) / 10n ** BigInt(-shift);
  return sign === "-" ? -scaled : scaled;
}

const mul = (a, b) => (a * b) / ONE;

// Decimal.quantize(Decimal("0.0001"), ROUND_HALF_UP) for a value >= 0, as an integer count of 0.0001.
function round4Units(scaled) {
  if (scaled <= 0n) return scaled === 0n ? 0n : -round4Units(-scaled);
  return (scaled + UNIT4 / 2n) / UNIT4;
}

export function units4ToString(units) {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const text = `${abs / 10000n}.${String(abs % 10000n).padStart(4, "0")}`;
  return negative ? `-${text}` : text;
}

// taxCalculation.header_discount_base: round4(qty*rate - round4(qty*rate*discount_pct/100)), in 0.0001 units.
export function headerDiscountBaseUnits(item) {
  const amount = mul(toScaled(item.qty), toScaled(item.rate));
  const lineDiscount = round4Units(mul(amount, toScaled(item.discount_pct)) / 100n);
  return round4Units(amount - lineDiscount * UNIT4);
}

// taxCalculation.allocate_header_discount on 0.0001 units. Throws the server's messages for an invalid discount.
export function allocateHeaderDiscountUnits(bases, discount) {
  const d = round4Units(toScaled(discount));
  const shares = bases.map(() => 0n);
  if (d === 0n) return shares;
  if (d < 0n) throw new Error("Invoice discount cannot be negative");
  const eligible = bases.map((b, i) => (b > 0n ? i : -1)).filter((i) => i >= 0);
  const total = eligible.reduce((sum, i) => sum + bases[i], 0n);
  if (!eligible.length || d > total) throw new Error("Invoice discount cannot exceed the invoice value");
  for (const i of eligible.slice(0, -1)) {
    shares[i] = (2n * d * bases[i] + total) / (2n * total);   // round half up of d*base/total
  }
  const last = eligible[eligible.length - 1];
  shares[last] = d - eligible.slice(0, -1).reduce((sum, i) => sum + shares[i], 0n);
  let excess = shares[last] - bases[last];
  if (excess > 0n) {
    shares[last] = bases[last];
    for (const i of eligible.slice(0, -1).reverse()) {
      const take = bases[i] - shares[i] < excess ? bases[i] - shares[i] : excess;
      shares[i] += take;
      excess -= take;
      if (excess === 0n) break;
    }
  }
  return shares;
}

// A Buy X Get Y free item is given by the offer itself: the server does not hold it to the minimum price.
export function isFreeOfferLine(line) {
  return Boolean(line?.is_free || line?.promotion_snapshot?.is_free
    || (line?.offer_reward && Number(line?.discount_pct ?? 0) >= 100));
}

const less = (a, b) => Number((a - b).toFixed(10));

// One row can be saved as several lines: an offer limited to 2 of 5 pieces, or a combo taken from a bigger row.
// The offer preview carries the server's own split with exact percentages; rows of one product share it, in order,
// as posting does. A split that does not cover the row (the preview is behind the cart) is not used.
// offer_priced: the part's price comes from an offer or a combo, which the minimum price does not hold (2026-12-22);
// only an invoice discount given at the counter can still bring it below the minimum.
export function expandOfferSegments(items) {
  const left = new Map();
  return (items || []).flatMap((item) => {
    const shared = item.offer_segments;
    if (!Array.isArray(shared) || !shared.length) return [item];
    if (!left.has(shared)) left.set(shared, shared.map((segment) => ({ ...segment, qty: Number(segment.qty) || 0 })));
    const parts = [];
    let need = Number(item.qty) || 0;
    for (const segment of left.get(shared)) {
      const qty = Math.min(need, segment.qty);
      if (qty <= 0) continue;
      segment.qty = less(segment.qty, qty);
      need = less(need, qty);
      parts.push({ ...item, qty, rate: segment.rate, discount_pct: segment.discount_pct, is_free: segment.is_free,
                   offer_priced: Boolean(segment.offer_priced) });
    }
    return need > 0 || !parts.length ? [item] : parts;
  });
}

// Retail POS (POSPaymentPage): every cart line Save sends, in order, with the payload's own rate/qty/discount.
// Fee and free offer lines share the invoice discount but are not checked. Combo lines are checked, as posting does.
export function posPaymentApprovalItems(cart) {
  return (cart || []).map((item) => ({
    product_id: item.id ?? item.product_id,
    sales_unit_id: item.sales_unit_id,
    batch_id: item.batch_id,
    rate: Number(item.price || item.rate || 0),
    qty: Number(item.qty || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_pct: Number(item.tax_pct || 0),
    package_content_qty: item.package_content_qty,
    offer_segments: item.offer_segments,
    min_check: !item.isFeeLine && !isFreeOfferLine(item),
  }));
}

// Restaurant POS: the bill's lines in cart order -- the KOT lines when the order has any (Settle bills KOT
// items; charge and fee lines never share the bill discount). A combo's component lines are checked, its
// not-yet-sent parent row (no product) is not.
export function restaurantApprovalItems(cart) {
  const lines = (cart || []).filter((l) => !l.isFeeLine);
  const billed = lines.some((l) => l.kot_item_id != null) ? lines.filter((l) => l.kot_item_id != null) : lines;
  return billed.map((l) => ({
    product_id: l.product_id, sales_unit_id: l.sales_unit_id, batch_id: null,
    rate: l.rate, qty: l.qty, discount_pct: l.discount_pct ?? 0, tax_pct: l.tax_pct ?? 0,
    package_content_qty: l.package_content_qty,
    min_check: !l.isComboParent && !isFreeOfferLine(l) && Boolean(l.product_id),
  }));
}

/**
 * Lines for POST /pricing/minimum-check.
 * items: EVERY line the document will post, in the order it is sent (the header discount is spread over all
 * of them); a line with min_check === false (bundle / combo / non-product lines) takes its share but is not
 * checked. headerDiscount: the document's invoice-level discount (0 when none).
 * Returns { lines, sources }: sources[i] is the item behind lines[i] (the server's `index` refers to lines).
 */
export function buildMinimumCheckLines(items, headerDiscount = 0) {
  const all = expandOfferSegments(items);
  const shares = allocateHeaderDiscountUnits(all.map(headerDiscountBaseUnits), headerDiscount);
  const lines = [];
  const sources = [];
  all.forEach((item, i) => {
    if (item.min_check === false || isFreeOfferLine(item) || !(Number(item.product_id) > 0)) return;
    const qty = Number(item.qty);
    const hasQty = Number.isFinite(qty) && qty > 0;
    const pct = Number(item.discount_pct) || 0;
    const taxPct = Number(item.tax_pct) || 0;   // the server compares without tax
    lines.push({
      product_id: Number(item.product_id),
      unit_id: Number(item.sales_unit_id) > 0 ? Number(item.sales_unit_id) : null,
      batch_id: Number(item.batch_id) > 0 ? Number(item.batch_id) : null,
      rate: String(Number(item.rate) || 0),
      content: Number(item.package_content_qty) > 0 ? String(item.package_content_qty) : null,
      ...(hasQty ? { qty: String(qty) } : {}),
      ...(pct > 0 ? { discount_pct: String(pct) } : {}),
      ...(taxPct > 0 ? { tax_pct: String(taxPct) } : {}),
      ...(hasQty && shares[i] > 0n ? { header_discount_amt: units4ToString(shares[i]) } : {}),
      ...(item.offer_priced ? { offer_priced: true } : {}),
    });
    sources.push({ qty: hasQty ? qty : null, discount_pct: pct, ...(taxPct > 0 ? { tax_pct: taxPct } : {}),
                   header_discount_amt: hasQty && shares[i] > 0n ? units4ToString(shares[i]) : null });
  });
  return { lines, sources };
}

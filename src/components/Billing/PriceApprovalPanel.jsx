// UOM v3 S12: below-minimum price approvals on the billing screen (open points O-R3, O-R4).
// The server decides everything: the floor (highest of product, batch MSP and price-list minimum), the binding
// (company, document key or draft invoice, product, unit, batch, customer, exact price) and the consumption at
// posting. This panel only shows what posting will require and lets the cashier ask for an approval.
// It renders nothing while MIN_PRICE_ENFORCEMENT is not effective (tax-basis blocker: release switch OFF).
// Audit F2: the minimum applies to the NET unit price (after line discount and header-discount share). Each
// line is sent with qty, discount_pct and its header_discount_amt (minimumPriceLines.js), the server answers
// with net_rate, and the approval is requested for exactly that net price (the price posting will compare).
import { useEffect, useState, useRef } from "react";
import { checkMinimumPrices, getInventoryFeatures, requestPriceApproval } from "../../services/inventory/uomV3Service";
import { buildMinimumCheckLines } from "./minimumPriceLines";

// items: every line the document will post, in save order; headerDiscount: the invoice-level discount.
export function checkLines(items, headerDiscount = 0) {
  return buildMinimumCheckLines(items, headerDiscount).lines;
}

// The price an approval must be requested (and matched) for: the server's net unit price.
export function approvalPrice(line) {
  return line.net_rate ?? line.rate;
}

const money = (value) => (value == null || value === "" ? "—" : Number(value).toFixed(2));

// Line states in which the cashier can still ask for an approval.
const NEEDS_REQUEST = ["none", "stale", "rejected", "expired", "qty_changed"];

// The approval that posting would use for this line, or the reason none applies.
export function lineState(line) {
  const approvals = line.approvals || [];
  // The server says how each approval of this document relates to the line now (quantity, price, day).
  if (approvals.length && approvals[0].state) {
    const find = (state) => approvals.find((a) => a.state === state);
    for (const [state, kind] of [["usable", "approved"], ["pending", "pending"], ["expired", "expired"],
      ["qty_changed", "qty_changed"], ["price_changed", "stale"], ["rejected", "rejected"]]) {
      const approval = find(state);
      // A price change only invalidates something that had been approved.
      if (approval && !(state === "price_changed" && approval.status !== "APPROVED")) return { kind, approval };
    }
    return { kind: "none" };
  }
  const valid = approvals.find((a) => a.status === "APPROVED" && a.matches_price);
  if (valid) return { kind: "approved", approval: valid };
  const pending = approvals.find((a) => a.status === "PENDING" && a.matches_price);
  if (pending) return { kind: "pending", approval: pending };
  const stale = approvals.find((a) => a.status === "APPROVED" && !a.matches_price);
  if (stale) return { kind: "stale", approval: stale };
  const rejected = approvals.find((a) => a.status === "REJECTED" && a.matches_price);
  if (rejected) return { kind: "rejected", approval: rejected };
  return { kind: "none" };
}

// documentKey: the billing document's key. getDocumentKey: called only once the panel is enabled (POS reserves its
// checkout key lazily, so nothing changes in POS while enforcement is off). getHeaderDiscount: the document's
// invoice-level discount (spread over the lines exactly as posting does); omitted = no header discount.
export default function PriceApprovalPanel({ getItems, getHeaderDiscount, customerId, documentKey, getDocumentKey,
                                             invoiceId, taxMode = "exclusive", openSignal, loadedItems, held, onRequested,
                                             onCancelBill }) {
  // With openSignal the panel stays hidden until a save is refused for a below-minimum price (each refusal
  // raises the number). Without it the panel is always shown. held: a POS sale kept in the Hold list with a
  // request (the POS counterpart of a saved draft, known by its checkout key).
  const [open, setOpen] = useState(false);
  const checkRef = useRef(null);
  const [enabled, setEnabled] = useState(false);
  const [lines, setLines] = useState(null);
  const [sources, setSources] = useState([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [reasons, setReasons] = useState({});
  const [submitting, setSubmitting] = useState(null);

  useEffect(() => {
    let alive = true;
    getInventoryFeatures()
      .then((res) => {
        const row = (res.data?.data || []).find((f) => f.feature === "MIN_PRICE_ENFORCEMENT");
        if (alive) setEnabled(Boolean(row?.effective));
      })
      .catch(() => { if (alive) setEnabled(false); });
    return () => { alive = false; };
  }, []);

  // Another bill (after Save or Reset, or another draft, customer or tax mode) must not show this one's result.
  useEffect(() => {
    setLines(null);
    setSources([]);
    setReasons({});
    setError("");
    setOpen(false);
  }, [documentKey, invoiceId, customerId, taxMode]);

  useEffect(() => {
    if (!enabled || !openSignal) return;
    setOpen(true);
    checkRef.current?.();
  }, [openSignal, enabled]);

  // A reopened draft or a recalled POS sale: show the panel only if an approval was already asked for one of its
  // lines.
  useEffect(() => {
    if (!enabled || openSignal === undefined || !(invoiceId || held)) return undefined;
    let alive = true;
    let timer;
    const probe = async (tries) => {
      const built = buildMinimumCheckLines(getItems ? getItems() : [], getHeaderDiscount ? getHeaderDiscount() : 0);
      if (!built.lines.length) {
        if (tries > 0) timer = setTimeout(() => probe(tries - 1), 300);
        return;
      }
      const res = await checkMinimumPrices({ lines: built.lines, customer_id: customerId ? Number(customerId) : null,
                                             ...(taxMode === "inclusive" ? { tax_mode: "inclusive" } : {}),
                                             ...docRef() });
      const found = res.data?.data?.lines || [];
      if (!alive || !found.some((line) => line.approvals?.length)) return;
      setSources(built.sources);
      setLines(found);
      setOpen(true);
    };
    timer = setTimeout(() => probe(10).catch(() => {}), 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [enabled, invoiceId, held, customerId, taxMode, loadedItems]); // eslint-disable-line react-hooks/exhaustive-deps

  const docRef = () => invoiceId ? { invoice_id: Number(invoiceId) }
    : { document_key: documentKey ?? (getDocumentKey ? getDocumentKey() : undefined) };

  const check = async () => {
    setError("");
    let built;
    try {
      built = buildMinimumCheckLines(getItems ? getItems() : [], getHeaderDiscount ? getHeaderDiscount() : 0);
    } catch (err) {
      setError(err?.message || "The invoice discount cannot be applied to these lines");
      return;
    }
    const payloadLines = built.lines;
    setSources(built.sources);
    if (!payloadLines.length) { setLines([]); return; }
    setChecking(true);
    try {
      const res = await checkMinimumPrices({ lines: payloadLines, customer_id: customerId ? Number(customerId) : null,
                                             ...(taxMode === "inclusive" ? { tax_mode: "inclusive" } : {}),
                                             ...docRef() });
      const found = res.data?.data?.lines || [];
      setLines(found);
      return found;
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not check minimum prices");
    } finally {
      setChecking(false);
    }
  };

  const request = async (line) => {
    const reason = (reasons[line.index] || "").trim();
    if (!reason) { setError(`Enter a reason for ${line.product_name}`); return; }
    if (submitting !== null) return;
    const source = sources[line.index] || {};
    if (!(Number(source.qty) > 0)) { setError(`Enter the quantity of ${line.product_name} first`); return; }
    setSubmitting(line.index);
    setError("");
    try {
      await requestPriceApproval({
        product_id: line.product_id, unit_id: line.unit_id, batch_id: line.batch_id,
        customer_id: customerId ? Number(customerId) : null, requested_price: approvalPrice(line), reason,
        ...(line.content ? { content: line.content } : {}),
        qty: String(source.qty),
        ...(source.tax_pct > 0 ? { tax_pct: String(source.tax_pct) } : {}),
        document_type: "INVOICE", ...docRef(),
      });
      setReasons((r) => ({ ...r, [line.index]: "" }));
      const found = await check();
      // How many lines still wait for the cashier to ask (POS keeps the screen until there are none).
      onRequested?.((found || []).filter((row) => NEEDS_REQUEST.includes(lineState(row).kind)).length);
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not request the approval");
    } finally {
      setSubmitting(null);
    }
  };

  checkRef.current = check;
  if (!enabled || (openSignal !== undefined && !open)) return null;

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-3" aria-label="Minimum price approvals">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">Minimum selling price</h3>
          <p className="text-xs text-gray-500">Prices are compared without tax. A line below the minimum needs an approval before the invoice posts.</p>
        </div>
        <div className="flex gap-2">
        {/* A saved draft or held sale whose price was refused can be thrown away; the request stays on the
            approver's list. */}
        {onCancelBill && (invoiceId || held) && lines?.some((line) => lineState(line).kind === "rejected")
          && !lines.some((line) => lineState(line).kind === "pending") && (
          <button type="button" onClick={onCancelBill}
            className="h-8 rounded-lg border border-red-500 px-3 text-sm text-red-700 hover:bg-red-50">
            Cancel bill
          </button>
        )}
        <button type="button" onClick={check} disabled={checking}
          className="h-8 rounded-lg border border-amber-600 px-3 text-sm text-amber-800 hover:bg-amber-100 disabled:opacity-60">
          {checking ? "Checking…" : lines === null ? "Check prices" : "Refresh"}
        </button>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
      {lines !== null && lines.length === 0 && !error && (
        <p className="mt-2 text-xs text-green-700">No line is below its minimum price.</p>
      )}
      {lines && lines.length > 0 && (
        <ul className="mt-2 space-y-2">
          {lines.map((line) => {
            const state = lineState(line);
            const a = state.approval;
            const src = sources[line.index] || {};
            const net = approvalPrice(line);
            const discounted = Boolean(src.discount_pct || src.header_discount_amt);
            return (
              <li key={line.index} className="rounded-lg border border-gray-200 bg-white p-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-gray-800">Line {line.index + 1}: {line.product_name}</span>
                  <span>Net {money(net)} · Minimum {money(line.min_price)} (without tax)</span>
                </div>
                <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-gray-600 sm:grid-cols-3">
                  <div><dt className="inline">Qty: </dt><dd className="inline">{src.qty ?? "—"}</dd></div>
                  <div><dt className="inline">Rate: </dt><dd className="inline">{money(line.rate)}</dd></div>
                  <div><dt className="inline">Discount: </dt><dd className="inline">
                    {[src.discount_pct ? `${src.discount_pct}%` : null,
                      src.header_discount_amt ? `${money(src.header_discount_amt)} invoice` : null]
                      .filter(Boolean).join(" + ") || "none"}</dd></div>
                  <div><dt className="inline">Net unit price: </dt><dd className="inline">{money(net)}</dd></div>
                  <div><dt className="inline">Minimum: </dt><dd className="inline">{money(line.min_price)}</dd></div>
                  <div><dt className="inline">Approval needed for: </dt><dd className="inline">{money(net)}
                    {discounted ? " (net of discounts)" : Number(net) !== Number(line.rate) ? " (without tax)" : ""}</dd></div>
                </dl>
                {state.kind === "approved" && (
                  <p className="mt-1 text-green-700">Approved{a.decided_by_name ? ` by ${a.decided_by_name}` : ""}.
                    Valid today only, used once when this invoice posts.</p>
                )}
                {state.kind === "pending" && (
                  <p className="mt-1 text-amber-700">Waiting for approval (requested{a.requested_by_name
                    ? ` by ${a.requested_by_name}` : ""}). Press Refresh after the approver decides.</p>
                )}
                {state.kind === "stale" && (
                  <p className="mt-1 text-red-600">The approved price {money(a.requested_price)} no longer
                    matches this line's net price {money(net)}. Request a new approval or restore the approved price.</p>
                )}
                {state.kind === "expired" && (
                  <p className="mt-1 text-red-600">The approval was given on an earlier day and has expired.
                    Request a new approval.</p>
                )}
                {state.kind === "qty_changed" && (
                  <p className="mt-1 text-red-600">The quantity changed after the request
                    (it was for {Number(a.approved_qty)}). Request a new approval or restore the quantity.</p>
                )}
                {state.kind === "rejected" && (
                  <p className="mt-1 text-red-600">Rejected{a.decided_by_name ? ` by ${a.decided_by_name}` : ""}
                    {a.decision_reason ? `: ${a.decision_reason}` : ""}.</p>
                )}
                {NEEDS_REQUEST.includes(state.kind) && (
                  <div className="mt-1 flex flex-wrap gap-2">
                    <label className="flex-1 min-w-48">
                      <span className="sr-only">Reason for line {line.index + 1}</span>
                      <input className="h-8 w-full rounded border border-gray-300 px-2" placeholder="Reason for the lower price"
                        value={reasons[line.index] || ""}
                        onChange={(e) => setReasons((r) => ({ ...r, [line.index]: e.target.value }))} />
                    </label>
                    <button type="button" onClick={() => request(line)} disabled={submitting !== null}
                      className="h-8 rounded bg-amber-600 px-3 text-white hover:bg-amber-700 disabled:opacity-60">
                      {submitting === line.index ? "Requesting…" : "Request approval"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

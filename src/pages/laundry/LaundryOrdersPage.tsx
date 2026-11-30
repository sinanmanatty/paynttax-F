// Laundry > Orders & Lookup, Processing and Ready & Handover lists (spec v5 sections 9.7, 12).
// Lookup accepts mobile, token, order number, tag code or receipt QR (USB scanners type into it).
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ScanLine, Search } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import LaundryCollectAll from "./LaundryCollectAll";
import { Empty, LaundryShell, PaymentBadge, StatusBadge, btnPrimary, btnSecondary, tdCls, thCls } from "./LaundryCommon";
import { money, shortDateTime, narrow } from "./laundryFormat";
import { longDate, printTokenSlip } from "../../utils/laundryPrint";

type Mode = "orders" | "processing" | "handover";

const TITLES: Record<Mode, [string, string]> = {
  orders: ["Orders & History", "Find any order by token, order number, customer name or mobile"],
  processing: ["Processing", "Scan tags or mark whole orders ready"],
  handover: ["Ready & Handover", "Orders with pieces ready for pickup"],
};

// Reprint of the customer token from a list row (reads the saved order; never a new token).
async function reprintToken(id: number) {
  try {
    const payload = await laundryApi.printPayload(id, "receipt");
    const ok = await printTokenSlip(payload, "browser", true);
    await laundryApi.printEvent(id, { kind: payload?.token_mode === "single" ? "tags" : "slip", result: ok ? "browser" : "failed", reprint: true });
    if (!ok) toast.error("Printing failed.");
  } catch (error) {
    toast.error(apiErrorMessage(error, "Could not load the print data."));
  }
}

export function OrdersTable({ rows, onOpen }: { rows: LaundryAny[]; onOpen: (id: number) => void }) {
  if (!rows.length) return <Empty>No orders found.</Empty>;
  const showBranch = new Set(rows.map((o) => o.branch_id)).size > 1;
  const heads = ["Token", "Order no.", "Customer", "Status", "Payment", "Pieces ready", "Delivery", "Balance", ""];
  if (showBranch) heads.splice(3, 0, "Branch");
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[820px]">
        <thead>
          <tr>{heads.map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(o.id)}>
              <td className={tdCls}>
                <div className="text-base font-bold leading-tight text-[#102c57]">{o.token_display ?? "—"}</div>
                <div className="text-[11px] text-slate-500">{longDate(o.token_date)}</div>
              </td>
              <td className={`${tdCls} font-medium`}>{o.order_no}</td>
              <td className={tdCls}>
                <div className="font-medium text-slate-800">{o.customer_name}</div>
                <div className="text-[11px] text-slate-500">{o.customer_mobile}</div>
              </td>
              {showBranch ? <td className={tdCls}>{o.branch_name ?? "-"}</td> : null}
              <td className={tdCls}><StatusBadge status={o.status} /></td>
              <td className={tdCls}><PaymentBadge status={o.payment_status} /></td>
              <td className={tdCls}>{o.pieces_ready} of {o.pieces_total}</td>
              <td className={tdCls}>{shortDateTime(o.promised_at)}</td>
              <td className={`${tdCls} text-right font-semibold`}>
                {o.balance === undefined ? "-" : money(o.balance)}
                <div className="text-[11px] font-normal text-slate-400">of {money(o.grand_total)}</div>
              </td>
              <td className={`${tdCls} text-right`} onClick={(e) => e.stopPropagation()}>
                <span className="flex justify-end gap-1">
                  <button type="button" className={`${btnSecondary} h-7 px-2 text-xs`} onClick={() => onOpen(o.id)}>Open</button>
                  {!o.is_cancelled ? (
                    <button type="button" className={`${btnSecondary} h-7 px-2 text-xs`} title="Reprint customer token"
                      onClick={() => void reprintToken(o.id)}>{o.token_display ? "Token" : "Slip"}</button>
                  ) : null}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LaundryOrdersPage({ mode = "orders" }: { mode?: Mode }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(mode === "processing" ? "RECEIVED" : "");
  const [due, setDue] = useState("");
  const [tagsNotPrinted, setTagsNotPrinted] = useState(false);
  // History filters (server side): text, token number + token date, received dates, payment state.
  const EMPTY_HIST = { q: "", token_no: "", token_date: "", from_date: "", to_date: "", payment_status: "" };
  const [hist, setHist] = useState(EMPTY_HIST);
  const [histApplied, setHistApplied] = useState(hist);
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [found, setFound] = useState<LaundryAny>(null);
  const [scan, setScan] = useState("");
  const [loading, setLoading] = useState(true);
  const [collectFor, setCollectFor] = useState<number | null>(null);

  const load = useCallback(() => {
    const params: Record<string, unknown> = { limit: 200 };
    if (mode === "handover") {
      params.open_only = true;
    } else if (status) {
      params.status = status;
    } else if (mode === "orders") {
      params.include_cancelled = false;
    }
    if (due) params.due = due;
    if (tagsNotPrinted) params.tags_not_printed = true;
    if (mode === "orders") {
      for (const [key, value] of Object.entries(histApplied)) if (String(value).trim()) params[key] = String(value).trim();
    }
    laundryApi.orders(params)
      .then((data: LaundryAny) => {
        const items = data.items || [];
        setRows(mode === "handover" ? items.filter((o: LaundryAny) => o.pieces_ready > 0) : items);
      })
      .catch((error) => toast.error(apiErrorMessage(error, "Could not load orders.")))
      .finally(() => setLoading(false));
  }, [mode, status, due, tagsNotPrinted, histApplied]);

  useEffect(load, [load]);

  const runLookup = async () => {
    const text = q.trim();
    const isScan = /^LQ:/i.test(text) || /^[A-Za-z]{2}\d+-\d+$/.test(text.replace(/\s/g, ""));
    if (mode === "orders" && !isScan) {
      setFound(null);
      const next = { ...hist, q: text };
      setHist(next);
      setHistApplied(next);
      return;
    }
    if (!text) {
      setFound(null);
      return;
    }
    try {
      const result = await laundryApi.lookup(q.trim());
      setFound(result);
      if ((result.orders || []).length === 1 && ["tag", "qr", "order"].includes(result.kind)) {
        navigate(`/laundry/orders/${result.orders[0].id}${mode === "handover" ? "?tab=handover" : ""}`);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Lookup failed."));
    }
  };

  const runScan = async () => {
    const code = scan.trim();
    if (!code) return;
    try {
      const result = await laundryApi.scan(code);
      toast.success(`${result.piece.tag_code} ${result.changed ? "marked ready" : "already ready"} · ${result.order.order_no} ${result.order.pieces_ready}/${result.order.pieces_total}`);
      setScan("");
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Tag not found."));
      setScan("");
    }
  };

  const markAllReady = async (order: LaundryAny) => {
    try {
      await laundryApi.ready(order.id, "all", order.version);
      toast.success(`${order.order_no} ready`);
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not mark ready."));
    }
  };

  const [title, subtitle] = TITLES[mode];
  const open = (id: number) => navigate(`/laundry/orders/${id}${mode === "handover" ? "?tab=handover" : ""}`);

  return (
    <LaundryShell title={title} subtitle={subtitle}>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="relative min-w-[260px] flex-1">
          <Search size={14} className="absolute left-2 top-2.5 text-slate-400" />
          <input autoFocus={mode !== "processing"} className={`${inputCls} pl-7`} value={q} placeholder={mode === "orders" ? "Token, order no., customer name or mobile" : "Mobile / token / order no. / tag / QR"}
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void runLookup()} />
        </div>
        <button type="button" className={btnSecondary} onClick={() => void runLookup()}>Search</button>
        {mode === "orders" ? (
          <>
            <select className={`${narrow(selectCls)} w-44`} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All orders (not cancelled)</option>
              <option value="RECEIVED">In process</option>
              <option value="READY">Ready for pickup</option>
              <option value="PARTIALLY_DELIVERED">Partly delivered</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select className={`${narrow(selectCls)} w-36`} value={due} onChange={(e) => setDue(e.target.value)}>
              <option value="">Any delivery date</option>
              <option value="today">Delivery today</option>
              <option value="overdue">Late</option>
            </select>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              <input type="checkbox" checked={tagsNotPrinted} onChange={(e) => setTagsNotPrinted(e.target.checked)} /> Token not printed
            </label>
          </>
        ) : null}
      </div>

      {mode === "orders" ? (
        <form className="mb-3 flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2"
          onSubmit={(e) => { e.preventDefault(); setHistApplied(hist); }}>
          <div className="w-full text-[11px] font-semibold text-slate-600 sm:w-auto sm:self-center">Older orders:</div>
          <div className="w-24">
            <label className="mb-0.5 block text-[11px] text-slate-500">Token no.</label>
            <input className={inputCls} inputMode="numeric" aria-label="Token number" value={hist.token_no}
              onChange={(e) => setHist({ ...hist, token_no: e.target.value.replace(/\D/g, "") })} />
          </div>
          <div>
            <label className="mb-0.5 block text-[11px] text-slate-500">Token date</label>
            <input type="date" className={inputCls} aria-label="Token date" value={hist.token_date} onChange={(e) => setHist({ ...hist, token_date: e.target.value })} />
          </div>
          <div>
            <label className="mb-0.5 block text-[11px] text-slate-500">Order date from</label>
            <input type="date" className={inputCls} aria-label="Received from" value={hist.from_date} onChange={(e) => setHist({ ...hist, from_date: e.target.value })} />
          </div>
          <div>
            <label className="mb-0.5 block text-[11px] text-slate-500">to</label>
            <input type="date" className={inputCls} aria-label="Received to" value={hist.to_date} onChange={(e) => setHist({ ...hist, to_date: e.target.value })} />
          </div>
          <div>
            <label className="mb-0.5 block text-[11px] text-slate-500">Payment</label>
            <select className={`${narrow(selectCls)} w-32`} aria-label="Payment status" value={hist.payment_status} onChange={(e) => setHist({ ...hist, payment_status: e.target.value })}>
              <option value="">Any</option><option value="UNPAID">Unpaid</option><option value="PARTIAL">Partly paid</option><option value="PAID">Paid</option>
            </select>
          </div>
          <button type="submit" className={btnPrimary}>Show</button>
          <button type="button" className={btnSecondary} onClick={() => { setQ(""); setHist(EMPTY_HIST); setHistApplied(EMPTY_HIST); }}>Clear</button>
        </form>
      ) : null}

      {mode === "processing" ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <ScanLine size={18} className="text-[#102c57]" />
          <input autoFocus className={`${inputCls} max-w-xs`} value={scan} placeholder="Scan or type tag code, then Enter"
            onChange={(e) => setScan(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void runScan()} />
          <span className="text-xs text-slate-500">Each scan marks that piece ready.</span>
        </div>
      ) : null}

      {found ? (
        <div className="mb-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3">
          <div className="mb-2 text-xs font-semibold text-[#102c57]">Search result ({found.kind})</div>
          {(found.customers || []).map((c: LaundryAny) => (
            <div key={c.id} className="text-sm text-slate-700">
              {c.name} · {c.mobile} · {c.pending_orders} pending · balance {money(c.balance)}
              {mode === "handover" && c.ready_orders > 0 ? (
                collectFor === c.id ? <LaundryCollectAll customer={c} onDone={load} /> : (
                  <button type="button" className={`${btnSecondary} ml-2 h-7`} onClick={() => setCollectFor(c.id)}>Collect all ready</button>
                )
              ) : null}
            </div>
          ))}
          <div className="mt-2"><OrdersTable rows={found.orders || []} onOpen={open} /></div>
        </div>
      ) : null}

      {loading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      {mode === "processing" ? (
        rows.length ? (
          <div className="space-y-2">
            {rows.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-2 text-sm">
                {o.token_display ? <span className="text-lg font-bold text-[#102c57]">{o.token_display}</span> : null}
                <span>{o.order_no}</span><span>{o.customer_name}</span>
                <span>{o.pieces_ready}/{o.pieces_total} ready</span><span>Due {shortDateTime(o.promised_at)}</span>
                <div className="ml-auto flex gap-2">
                  <button type="button" className={btnSecondary} onClick={() => open(o.id)}>Open</button>
                  <button type="button" className={btnPrimary} onClick={() => void markAllReady(o)}>Mark all ready</button>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty>No orders waiting for processing.</Empty>
      ) : (
        <OrdersTable rows={rows} onOpen={open} />
      )}
    </LaundryShell>
  );
}

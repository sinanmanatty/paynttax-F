import { useEffect, useState } from "react";
import { getBatches } from "../../../services/inventory/batchService";

export default function PosBatchAllocator({ productId, qty, factor, allocations = [], onChange }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getBatches({ product_id: productId, in_stock_only: true }).then((response) => {
      if (active) setBatches(response.data?.data || []);
    }).catch(() => { if (active) setError("Could not load batches"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId]);

  const expected = Number(qty) * Number(factor);
  const allocated = allocations.reduce((sum, row) => sum + Number(row.base_qty || 0), 0);
  const used = new Set(allocations.map((row) => Number(row.batch_id)));
  const available = batches.filter((batch) => !used.has(Number(batch.id)));

  return <div className="mt-1 space-y-1 rounded border border-slate-200 bg-slate-50 p-2 text-[10px]">
    <div className="font-semibold text-slate-700">Batch allocation (base units)</div>
    {loading && <div role="status">Loading batches…</div>}
    {error && <div role="alert" className="text-red-600">{error}</div>}
    {!loading && !error && batches.length === 0 &&
      <div className="text-red-600">No batches in stock</div>}
    {allocations.map((row, index) => {
      const batch = batches.find((entry) => Number(entry.id) === Number(row.batch_id));
      return <div key={`${row.batch_id}-${index}`} className="flex flex-wrap items-center gap-1">
        <span className="min-w-20">{batch?.batch_no || `Batch ${row.batch_id}`}</span>
        <input aria-label={`Base quantity for batch ${row.batch_id}`} type="number" min="0" step="any"
          value={row.base_qty} className="w-24 rounded border border-slate-200 px-1 py-0.5"
          onChange={(event) => onChange(allocations.map((entry, position) =>
            position === index ? { ...entry, base_qty: event.target.value } : entry))} />
        <span>of {batch?.quantity ?? "?"} available</span>
        <button type="button" className="text-red-600 underline"
          onClick={() => onChange(allocations.filter((_, position) => position !== index))}>Remove</button>
      </div>;
    })}
    {!loading && !error && available.length > 0 &&
      <select aria-label="Add POS batch" value="" className="rounded border border-slate-200 bg-white px-1 py-0.5"
        onChange={(event) => {
          const id = Number(event.target.value);
          if (id) onChange([...allocations, { batch_id: id, base_qty: "" }]);
        }}>
        <option value="">Add batch…</option>
        {available.map((batch) => <option key={batch.id} value={batch.id}>
          {batch.batch_no} ({batch.quantity} available)
        </option>)}
      </select>}
    <div className={Number.isFinite(expected) && expected > 0 && Math.abs(allocated - expected) < 1e-8
      ? "text-emerald-700" : "text-red-600"}>
      {Number.isFinite(expected) && expected > 0
        ? `Allocated ${allocated} of approximately ${expected} base units`
        : "Select sales unit and enter package content first"}
    </div>
  </div>;
}

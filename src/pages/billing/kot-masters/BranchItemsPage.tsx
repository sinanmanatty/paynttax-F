import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Copy, History, Loader2, Lock, RotateCcw, Search, Store, X } from "lucide-react";
import Layout from "../../../components/layout/Layout";
import Breadcrumb from "../../../components/common/Breadcrumb";
import ModuleTabs from "../../../components/common/ModuleTabs";
import Select from "../../../components/common/Select";
import { getProducts } from "../../../services/creations/productService";
import { getAllBranches } from "../../../services/creations/branchService";
import { currencySign, formatMoney } from "../../../utils/currency";
import {
  bulkSaveBranchItems,
  copyBranchItems,
  getBranchItemHistory,
  getBranchItemOverrides,
  getBranchOverrideKitchens,
  getBranchPriceLocks,
  resetBranchItemOverride,
  saveBranchItemOverride,
  setBranchPriceLocks,
  type BranchItemHistoryRow,
  type BranchItemOverride,
} from "../../../services/billing/restaurantMenuService";
import { getResponseList } from "../../../utils/apiResponse";
import { useAuthStore } from "../../../store/authStore";
import { PRICE_LOCKED_TITLE, canChangePrices } from "../../../utils/pricePermission";

type Product = {
  id: number; name: string; selling_price_inc_tax?: number | null; kitchen_id?: number | null;
  item_type?: string | null; is_active?: boolean | null;
  variant_group_key?: string | null; is_base_variant?: boolean | null;
};

// Only items a KOT can sell belong on a branch menu: raw materials and services are refused at KOT.
const sellableOnKot = (p: Product) =>
  p.is_active !== false && !["raw_material", "service"].includes(String(p.item_type || "").toLowerCase());
type Kitchen = { id: number; name: string; branch_id?: number | null };
type Branch = { id: number; name?: string; branch_name?: string };
type Draft = { available: boolean; price: string; kitchen: string };

const errorText = (e: any) => e?.response?.data?.detail || "Could not save";
const branchLabel = (b: Branch) => b.name ?? b.branch_name ?? `Branch ${b.id}`;

function draftFor(o?: BranchItemOverride): Draft {
  return {
    available: o?.is_available !== false,
    price: o?.selling_price_inc_tax != null ? String(o.selling_price_inc_tax) : "",
    kitchen: o?.kitchen_id != null ? String(o.kitchen_id) : "",
  };
}

// What one branch sells differently from the shared menu: hide an item, set the branch price, or route it to
// the branch's own kitchen. Empty fields follow the shared item. Admin can lock an item's price centrally,
// apply changes to many items or branches at once, and copy one branch's setup to others.
export default function BranchItemsPage() {
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  const canPrice = canChangePrices(useAuthStore((s) => s.role), useAuthStore((s) => s.permissions));
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [kitchens, setKitchens] = useState<Kitchen[]>([]);
  const [overrides, setOverrides] = useState<Record<number, BranchItemOverride>>({});
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulk, setBulk] = useState({ price: false, priceValue: "", avail: false, availValue: true, kitchen: false, kitchenValue: "" });
  const [bulkBranches, setBulkBranches] = useState<Set<number>>(new Set());
  const [copyTargets, setCopyTargets] = useState<Set<number>>(new Set());
  const [copyOverwrite, setCopyOverwrite] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "custom" | "hidden" | "locked">("all");
  const [history, setHistory] = useState<BranchItemHistoryRow[] | null>(null);

  useEffect(() => {
    Promise.all([getProducts(), getBranchPriceLocks(), isAdmin ? getAllBranches() : Promise.resolve(null)])
      .then(([p, l, b]) => {
        setProducts(getResponseList<Product>(p).filter(sellableOnKot));
        setLocked(new Set(getResponseList<number>(l)));
        if (b) {
          const list = getResponseList<Branch>(b);
          setBranches(list);
          setBranchId(list[0]?.id ?? null);
        }
      })
      .catch(() => toast.error("Could not load items"))
      .finally(() => setLoading(false));
  }, [isAdmin]);

  // Kitchens a branch item can use: the branch's own plus shared ones.
  useEffect(() => {
    if (isAdmin && branchId == null) return;
    getBranchOverrideKitchens(isAdmin ? branchId : null)
      .then((res) => setKitchens(getResponseList<Kitchen>(res)))
      .catch(() => setKitchens([]));
  }, [isAdmin, branchId]);

  const loadOverrides = useCallback(async () => {
    if (isAdmin && branchId == null) return;
    try {
      const res = await getBranchItemOverrides(isAdmin ? branchId : null);
      const map: Record<number, BranchItemOverride> = {};
      getResponseList<BranchItemOverride>(res).forEach((r) => (map[r.product_id] = r));
      setOverrides(map);
      setDrafts({});
    } catch (e) {
      toast.error(errorText(e));
    }
  }, [isAdmin, branchId]);

  useEffect(() => {
    loadOverrides();
    setSelected(new Set());
    setHistory(null);
  }, [loadOverrides]);

  const branchKitchens = kitchens;
  const counts = useMemo(() => {
    let custom = 0;
    let hidden = 0;
    let lockedCount = 0;
    for (const p of products) {
      if (overrides[p.id]) custom++;
      if (overrides[p.id]?.is_available === false) hidden++;
      if (locked.has(p.id)) lockedCount++;
    }
    return { all: products.length, custom, hidden, locked: lockedCount };
  }, [products, overrides, locked]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q)) return false;
      if (filterMode === "custom") return !!overrides[p.id];
      if (filterMode === "hidden") return overrides[p.id]?.is_available === false;
      if (filterMode === "locked") return locked.has(p.id);
      return true;
    });
  }, [products, search, filterMode, overrides, locked]);

  const draft = (p: Product): Draft => drafts[p.id] ?? draftFor(overrides[p.id]);
  // A portion (Full / Half ...) is not sold here while its base item is hidden here.
  const baseByGroup = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => { if (p.variant_group_key && p.is_base_variant) map.set(p.variant_group_key, p); });
    return map;
  }, [products]);
  const hiddenWithBase = (p: Product): Product | null => {
    const base = p.variant_group_key ? baseByGroup.get(p.variant_group_key) : undefined;
    return base && base.id !== p.id && overrides[base.id]?.is_available === false ? base : null;
  };
  const change = (p: Product, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [p.id]: { ...draft(p), ...patch } }));
  const toggle = (set: Set<number>, id: number) => {
    const n = new Set(set);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  };

  const run = async (id: number | null, work: () => Promise<unknown>, ok: string) => {
    setBusyId(id);
    try {
      await work();
      toast.success(ok);
      await loadOverrides();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusyId(null);
    }
  };

  const save = (p: Product) => {
    const d = draft(p);
    const price = d.price.trim() === "" ? null : Number(d.price);
    if (price !== null && (!Number.isFinite(price) || price < 0)) return toast.error("Enter a valid price");
    return run(
      p.id,
      () =>
        saveBranchItemOverride(p.id, {
          branch_id: isAdmin ? branchId : null,
          is_available: d.available ? null : false,
          price,
          price_mode: "inc",
          kitchen_id: d.kitchen ? Number(d.kitchen) : null,
        }),
      `${p.name} saved`
    );
  };

  const reset = (p: Product) =>
    run(p.id, () => resetBranchItemOverride(p.id, isAdmin ? branchId : null), `${p.name} now follows the shared item`);

  const toggleLock = async (p: Product) => {
    const next = !locked.has(p.id);
    try {
      await setBranchPriceLocks([p.id], next);
      setLocked((s) => {
        const n = new Set(s);
        next ? n.add(p.id) : n.delete(p.id);
        return n;
      });
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const applyBulk = () => {
    const fields: Array<"is_available" | "price" | "kitchen_id"> = [];
    if (bulk.price) fields.push("price");
    if (bulk.avail) fields.push("is_available");
    if (bulk.kitchen) fields.push("kitchen_id");
    if (!fields.length) return toast.error("Tick at least one setting to apply");
    const price = bulk.priceValue.trim() === "" ? null : Number(bulk.priceValue);
    if (bulk.price && price !== null && (!Number.isFinite(price) || price < 0)) return toast.error("Enter a valid price");
    const targets = isAdmin ? Array.from(bulkBranches.size ? bulkBranches : new Set(branchId ? [branchId] : [])) : [];
    return run(
      null,
      async () => {
        await bulkSaveBranchItems({
          branch_ids: targets,
          product_ids: Array.from(selected),
          fields,
          is_available: bulk.availValue ? null : false,
          price,
          price_mode: "inc",
          kitchen_id: bulk.kitchenValue ? Number(bulk.kitchenValue) : null,
        });
        setSelected(new Set());
      },
      "Applied to selected items"
    );
  };

  const copyToBranches = () => {
    if (!branchId || !copyTargets.size) return toast.error("Choose target branches");
    return run(
      null,
      async () => {
        const res = await copyBranchItems({
          from_branch_id: branchId,
          to_branch_ids: Array.from(copyTargets),
          product_ids: selected.size ? Array.from(selected) : null,
          overwrite: copyOverwrite,
        });
        const d = res.data?.data;
        toast(`Copied ${d?.copied ?? 0}, skipped ${d?.skipped ?? 0}`);
      },
      "Copy finished"
    );
  };

  const loadHistory = async () => {
    try {
      const res = await getBranchItemHistory({ branch_id: isAdmin ? branchId : null, limit: 50 });
      setHistory(getResponseList<BranchItemHistoryRow>(res));
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const describe = (r: BranchItemHistoryRow) => {
    if (r.action === "lock" || r.action === "unlock") return r.action === "lock" ? "Price locked" : "Price unlocked";
    if (r.action === "reset") return "Reset to shared";
    const a = r.after ?? {};
    const parts = [
      a.selling_price_inc_tax != null ? `price ${a.selling_price_inc_tax}` : "shared price",
      a.is_available === false ? "hidden" : "sold",
      a.kitchen_id != null ? `kitchen #${a.kitchen_id}` : "shared kitchen",
    ];
    return parts.join(", ");
  };

  const allShownSelected = shown.length > 0 && shown.every((p) => selected.has(p.id));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="kot" label="Branch Items" />
        <ModuleTabs type="kot" />
        <div className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-6">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#0D47A1]">
                <Store size={22} />
                <h1 className="text-lg font-bold text-slate-900">Branch Items</h1>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Customize price, kitchen, or availability for this branch. Blank fields use the default item.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {isAdmin && branches.length > 1 ? (
                <Select className="input w-44" value={branchId ?? ""} onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {branchLabel(b)}
                    </option>
                  ))}
                </Select>
              ) : null}
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className="input !pl-8" placeholder="Search item" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              {isAdmin && branches.length > 1 ? (
                <button
                  type="button"
                  className={`btn-outline inline-flex items-center gap-1 ${copyOpen ? "border-[#0D47A1] bg-blue-50 text-[#0D47A1]" : ""}`}
                  onClick={() => setCopyOpen((v) => !v)}
                >
                  <Copy size={14} /> Copy to branches
                </button>
              ) : null}
              <button className="btn-outline inline-flex items-center gap-1" onClick={loadHistory}>
                <History size={14} /> History
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {([
              { key: "all", label: "All", count: counts.all },
              { key: "custom", label: "Custom", count: counts.custom },
              { key: "hidden", label: "Hidden", count: counts.hidden },
              { key: "locked", label: "Price locked", count: counts.locked },
            ] as const).map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilterMode(chip.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  filterMode === chip.key
                    ? "border-[#0D47A1] bg-[#0D47A1] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{chip.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${filterMode === chip.key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>
                  {chip.count}
                </span>
              </button>
            ))}
          </div>

          {selected.size > 0 ? (
            <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-800">{selected.size} selected</span>
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={bulk.price} disabled={!canPrice} title={canPrice ? undefined : PRICE_LOCKED_TITLE} onChange={(e) => setBulk({ ...bulk, price: e.target.checked })} /> Price
                </label>
                <div className="w-28">
                  <input className="input" placeholder="Same" inputMode="decimal" value={bulk.priceValue} disabled={!bulk.price}
                    onChange={(e) => setBulk({ ...bulk, priceValue: e.target.value })} />
                </div>
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={bulk.avail} onChange={(e) => setBulk({ ...bulk, avail: e.target.checked })} /> Sold here
                </label>
                <input type="checkbox" checked={bulk.availValue} disabled={!bulk.avail} onChange={(e) => setBulk({ ...bulk, availValue: e.target.checked })} />
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={bulk.kitchen} onChange={(e) => setBulk({ ...bulk, kitchen: e.target.checked })} /> Kitchen
                </label>
                <div className="w-48">
                  <Select className="input" value={bulk.kitchenValue} disabled={!bulk.kitchen} onChange={(e) => setBulk({ ...bulk, kitchenValue: e.target.value })}>
                    <option value="">Same as shared</option>
                    {branchKitchens.map((k) => (
                      <option key={k.id} value={k.id}>{k.name}</option>
                    ))}
                  </Select>
                </div>
                <button className="btn-blue" disabled={busyId !== null} onClick={applyBulk}>Apply</button>
                <button className="btn-outline" onClick={() => setSelected(new Set())}>Clear</button>
              </div>
              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-3 border-t border-blue-200 pt-3">
                  <span className="text-slate-600">Apply to branches (current one if none ticked) or copy this branch to:</span>
                  {branches.map((b) => (
                    <label key={b.id} className="inline-flex items-center gap-1">
                      <input type="checkbox" checked={bulkBranches.has(b.id)} onChange={() => setBulkBranches(toggle(bulkBranches, b.id))} />
                      {branchLabel(b)}
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {isAdmin && branches.length > 1 && copyOpen ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-700">Copy this branch's setup to:</span>
                {branches.filter((b) => b.id !== branchId).map((b) => (
                  <label key={b.id} className="inline-flex items-center gap-1">
                    <input type="checkbox" checked={copyTargets.has(b.id)} onChange={() => setCopyTargets(toggle(copyTargets, b.id))} />
                    {branchLabel(b)}
                  </label>
                ))}
                <label className="inline-flex items-center gap-1 text-xs text-slate-600">
                  <input type="checkbox" checked={copyOverwrite} onChange={(e) => setCopyOverwrite(e.target.checked)} /> Overwrite existing
                </label>
                <button className="btn-blue" disabled={busyId !== null} onClick={copyToBranches}>
                  Copy {selected.size ? "selected items" : "all custom items"}
                </button>
              </div>
              <button type="button" onClick={() => setCopyOpen(false)} aria-label="Close copy panel" className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
          ) : null}

          {loading ? (
            <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
              <Loader2 className="animate-spin" size={18} /> Loading items...
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">
                      <input type="checkbox" checked={allShownSelected}
                        onChange={(e) => setSelected(e.target.checked ? new Set(shown.map((p) => p.id)) : new Set())} />
                    </th>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Default price</th>
                    <th className="px-3 py-2">This branch price</th>
                    <th className="px-3 py-2">Kitchen</th>
                    <th className="px-3 py-2">Available</th>
                    {isAdmin ? <th className="px-3 py-2" title="Prevent branch managers from changing this item's price">Lock price</th> : null}
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => {
                    const d = draft(p);
                    const has = !!overrides[p.id];
                    const busy = busyId === p.id;
                    const isLocked = locked.has(p.id);
                    const priceBlocked = (isLocked && !isAdmin) || !canPrice;
                    return (
                      <tr key={p.id} className="border-t border-slate-100">
                        <td className="px-3 py-2">
                          <input type="checkbox" checked={selected.has(p.id)} onChange={() => setSelected(toggle(selected, p.id))} />
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">
                          <div className="flex items-center gap-1.5">
                            <span>{p.name}</span>
                            {has ? <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Custom</span> : null}
                            {drafts[p.id] ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Unsaved</span> : null}
                          </div>
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-600">
                          {p.selling_price_inc_tax != null ? `${currencySign()}${formatMoney(Number(p.selling_price_inc_tax))}` : "-"}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1">
                            <input className="input w-32" inputMode="decimal" placeholder="Same as default" value={d.price} disabled={priceBlocked}
                              title={!canPrice ? PRICE_LOCKED_TITLE : priceBlocked ? "Price is set centrally" : undefined} onChange={(e) => change(p, { price: e.target.value })} />
                            {priceBlocked ? <Lock size={14} className="text-slate-400" /> : null}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <Select className="input" value={d.kitchen} onChange={(e) => change(p, { kitchen: e.target.value })}>
                            <option value="">Same as default</option>
                            {branchKitchens.map((k) => (
                              <option key={k.id} value={k.id}>{k.name}</option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={d.available}
                            aria-label={`Available: ${p.name}`}
                            onClick={() => change(p, { available: !d.available })}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${d.available ? "bg-emerald-500" : "bg-slate-300"}`}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${d.available ? "translate-x-6" : "translate-x-1"}`} />
                          </button>
                          {hiddenWithBase(p) ? (
                            <div className="mt-1 text-[11px] text-amber-700">Hidden with {hiddenWithBase(p)!.name}</div>
                          ) : null}
                        </td>
                        {isAdmin ? (
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isLocked}
                              aria-label={`Lock price: ${p.name}`}
                              onClick={() => toggleLock(p)}
                              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${isLocked ? "bg-amber-500" : "bg-slate-200"}`}
                            >
                              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${isLocked ? "translate-x-6" : "translate-x-1"}`} />
                            </button>
                          </td>
                        ) : null}
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          <button className="btn-blue mr-1.5 disabled:opacity-40" disabled={busy || !drafts[p.id]} onClick={() => save(p)}>Save</button>
                          <button
                            className="btn-outline inline-flex items-center gap-1 disabled:opacity-40"
                            title="Revert to default item settings"
                            disabled={busy || !has || (priceBlocked && overrides[p.id]?.selling_price_inc_tax != null)}
                            onClick={() => reset(p)}
                          >
                            <RotateCcw size={12} /> Reset
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {shown.length === 0 ? (
                    <tr>
                      <td className="px-3 py-6 text-center text-slate-500" colSpan={isAdmin ? 8 : 7}>No items</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}

          {history ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">Recent changes</h2>
                <button className="btn-outline" onClick={() => setHistory(null)}>Close</button>
              </div>
              {history.length === 0 ? (
                <p className="text-sm text-slate-500">No changes yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {history.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 py-1.5">
                      <span className="text-xs text-slate-400">{r.created_at ? new Date(r.created_at).toLocaleString() : ""}</span>
                      <span className="font-medium text-slate-800">{r.product_name ?? "-"}</span>
                      <span className="text-slate-600">{describe(r)}</span>
                      <span className="text-xs text-slate-400">{r.branch_name ? `${r.branch_name} · ` : ""}{r.actor_role ?? "user"} #{r.actor_id ?? "?"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </Layout>
  );
}

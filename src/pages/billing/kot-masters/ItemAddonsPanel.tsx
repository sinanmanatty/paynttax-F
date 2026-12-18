import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { getItemAddons, saveItemAddons } from "../../../services/billing/restaurantMenuService";
import { currencySign, formatMoney } from "../../../utils/currency";

type Dish = { id: number; name: string; category_name?: string; price?: number };

const errText = (e: any) => e?.response?.data?.detail || e?.message || "Could not save add-ons";

// Menu setup for paid add-ons: pick a dish, choose which products are offered with it (Burger -> Extra Cheese).
// An add-on is a normal product, so its price, tax and kitchen come from its own item master.
export default function ItemAddonsPanel({ products }: { products: Dish[] }) {
  const [dishSearch, setDishSearch] = useState("");
  const [dish, setDish] = useState<Dish | null>(null);
  const [addonIds, setAddonIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [addSearch, setAddSearch] = useState("");

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  useEffect(() => {
    if (!dish) return;
    let cancelled = false;
    setLoading(true);
    setDirty(false);
    getItemAddons(dish.id)
      .then((res) => {
        if (cancelled) return;
        const rows: any[] = res?.data?.data ?? [];
        setAddonIds(rows.map((r) => Number(r.product_id)));
      })
      .catch((e) => !cancelled && toast.error(errText(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [dish]);

  const shownDishes = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return products.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 200);
  }, [products, dishSearch]);

  const candidates = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    if (!q || !dish) return [];
    return products
      .filter((p) => p.id !== dish.id && !addonIds.includes(p.id) && p.name.toLowerCase().includes(q))
      .slice(0, 12);
  }, [products, addSearch, dish, addonIds]);

  const change = (ids: number[]) => {
    setAddonIds(ids);
    setDirty(true);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= addonIds.length) return;
    const next = [...addonIds];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  };

  const save = async () => {
    if (!dish) return;
    setSaving(true);
    try {
      await saveItemAddons(dish.id, addonIds);
      setDirty(false);
      toast.success("Add-ons saved");
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid h-full grid-cols-1 gap-0 md:grid-cols-[260px_1fr]">
      <div className="border-b border-slate-100 p-3 md:border-b-0 md:border-r">
        <div className="relative mb-2">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={dishSearch}
            onChange={(e) => setDishSearch(e.target.value)}
            placeholder="Find a dish..."
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#0D47A1]"
          />
        </div>
        <div className="max-h-[480px] space-y-1 overflow-y-auto">
          {shownDishes.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => (!dirty || window.confirm("Discard unsaved add-on changes?")) && setDish(p)}
              className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs ${
                dish?.id === p.id ? "border-[#0D47A1] bg-blue-50/80 font-bold text-[#0D47A1]" : "border-transparent text-slate-800 hover:bg-slate-50"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        {!dish ? (
          <p className="p-10 text-center text-xs text-slate-500">
            Pick a dish to choose the add-ons offered with it (for example Extra Cheese for a Burger). Each add-on is billed
            at its own item price and tax.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Add-ons for {dish.name}</h2>
              <button
                type="button"
                onClick={save}
                disabled={saving || loading || !dirty}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D47A1] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50"
              >
                {saving && <Loader2 size={13} className="animate-spin" />}
                Save
              </button>
            </div>

            {loading ? (
              <p className="text-xs text-slate-500">Loading...</p>
            ) : addonIds.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">No add-ons yet. Search below to add one.</p>
            ) : (
              <ul className="space-y-1.5">
                {addonIds.map((id, i) => {
                  const p = byId.get(id);
                  return (
                    <li key={id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        {p?.name ?? `Item #${id}`}
                        {p?.price != null && (
                          <span className="ml-2 font-normal text-slate-500">
                            {currencySign()}
                            {formatMoney(p.price)}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1">
                        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="p-1 text-slate-500 disabled:opacity-30">
                          <ArrowUp size={14} />
                        </button>
                        <button type="button" onClick={() => move(i, 1)} disabled={i === addonIds.length - 1} aria-label="Move down" className="p-1 text-slate-500 disabled:opacity-30">
                          <ArrowDown size={14} />
                        </button>
                        <button type="button" onClick={() => change(addonIds.filter((x) => x !== id))} aria-label="Remove add-on" className="p-1 text-red-600">
                          <Trash2 size={14} />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <div>
              <div className="relative">
                <Plus size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={addSearch}
                  onChange={(e) => setAddSearch(e.target.value)}
                  placeholder="Search a product to add as an add-on..."
                  className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#0D47A1]"
                />
              </div>
              {candidates.length > 0 && (
                <ul className="mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {candidates.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          change([...addonIds, p.id]);
                          setAddSearch("");
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                      >
                        <span>{p.name}</span>
                        <span className="text-slate-500">
                          {currencySign()}
                          {formatMoney(p.price ?? 0)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

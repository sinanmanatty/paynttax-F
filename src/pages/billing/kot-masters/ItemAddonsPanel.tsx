import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { getItemAddons, saveItemAddons } from "../../../services/billing/restaurantMenuService";
import { createProduct } from "../../../services/creations/productService";
import { currencySign, formatMoney } from "../../../utils/currency";
import { roundMoney } from "../../../utils/money";
import { itemPriceFields, loadSalesTaxes, type SalesTax } from "../../../utils/salesTax";
import Select from "../../../components/common/Select";

type Dish = {
  id: number;
  name: string;
  category_name?: string;
  price?: number;
  kitchen_id?: number | null;
  default_sales_tax_id?: number | null;
};

const errText = (e: any) => e?.response?.data?.detail || e?.message || "Could not save add-ons";

// Menu setup for paid add-ons: pick a dish, choose which products are offered with it (Burger -> Extra Cheese).
// An add-on is a normal product, so its price, tax and kitchen come from its own item master.
export default function ItemAddonsPanel({
  products,
  onProductCreated,
}: {
  products: Dish[];
  onProductCreated?: (p: any) => void;
}) {
  const [dishSearch, setDishSearch] = useState("");
  const [dish, setDish] = useState<Dish | null>(null);
  const [addonIds, setAddonIds] = useState<number[]>([]);
  // Per add-on: "" optional, "prompt" asked for when the dish is tapped, "required" one of these must be chosen.
  const [asked, setAsked] = useState<Record<number, "" | "prompt" | "required">>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newTaxId, setNewTaxId] = useState<number | null>(null);
  const [taxes, setTaxes] = useState<SalesTax[]>([]);
  const [newNonInv, setNewNonInv] = useState(true);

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
        setAsked(Object.fromEntries(rows.map((r) => [Number(r.product_id), r.is_required ? "required" : r.auto_prompt ? "prompt" : ""])));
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
      await saveItemAddons(
        dish.id, addonIds,
        addonIds.filter((id) => asked[id] === "required"),
        addonIds.filter((id) => asked[id] === "prompt"),
      );
      setDirty(false);
      toast.success("Add-ons saved");
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setSaving(false);
    }
  };

  const newTax = taxes.find((t) => t.id === newTaxId) ?? null;
  const openCreate = () => {
    setNewName(addSearch.trim());
    setNewTaxId(dish?.default_sales_tax_id ?? null); // an extra is taxed like its dish unless changed
    setCreateOpen(true);
    if (taxes.length === 0) loadSalesTaxes().then(setTaxes).catch((err) => toast.error(errText(err)));
  };

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dish) return;
    const trimmed = newName.trim();
    const exc = Number(newPrice);
    if (!trimmed) return toast.error("Enter an add-on name");
    if (!Number.isFinite(exc) || exc < 0) return toast.error("Enter a valid price");
    const prices = itemPriceFields(exc, newTax, roundMoney);
    setCreating(true);
    try {
      const res = await createProduct({
        name: trimmed,
        item_type: "product",
        ...prices,
        is_non_inventory: newNonInv,
        // Cooked where the dish is cooked: an item without a kitchen is refused when the order is sent.
        requires_kitchen: dish.kitchen_id != null,
        kitchen_id: dish.kitchen_id ?? null,
        show_in_kot: false,
      });
      const created = res?.data?.data ?? res?.data;
      const newId = Number(created?.id);
      if (!newId) {
        toast.error("Created product did not return an ID");
        return;
      }
      onProductCreated?.({
        ...created,
        id: newId,
        name: created?.name ?? trimmed,
        price: prices.selling_price_inc_tax,
        kitchen_id: dish.kitchen_id ?? null,
      });
      change([...addonIds, newId]);
      setCreateOpen(false);
      setNewName("");
      setNewPrice("");
      setNewNonInv(true);
      toast.success(`"${trimmed}" created and linked — click Save to apply`);
    } catch (err) {
      toast.error(errText(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="grid h-full grid-cols-1 gap-0 md:grid-cols-[240px_1fr]">
      <div className="border-b border-slate-100 p-3 md:border-b-0 md:border-r">
        <div className="relative mb-2">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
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
          <div className="p-10 text-center text-xs text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Pick a dish on the left to manage its add-ons</p>
            <p>Add-ons are normal items (like Extra Cheese or Salad). Each is billed at its own price and tax.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Add-ons for {dish.name}</h2>
                <p className="text-[11px] text-slate-500">Optional ones are behind &ldquo;+ Add-ons&rdquo; in the cart. The others open as soon as the dish is tapped.</p>
              </div>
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
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">No add-ons yet. Search an existing item below or click &ldquo;+ New Add-on&rdquo;.</p>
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
                        <select
                          aria-label={`When to ask for ${p?.name ?? `item ${id}`}`}
                          value={asked[id] ?? ""}
                          onChange={(e) => {
                            setAsked((prev) => ({ ...prev, [id]: e.target.value as "" | "prompt" | "required" }));
                            setDirty(true);
                          }}
                          className="mr-1 rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px]"
                        >
                          <option value="">Optional</option>
                          <option value="prompt">Ask when the dish is tapped</option>
                          <option value="required">Required: choose at least one</option>
                        </select>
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

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Plus size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={addSearch}
                    onChange={(e) => setAddSearch(e.target.value)}
                    placeholder="Search a product to add as an add-on..."
                    className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#0D47A1]"
                  />
                </div>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0D47A1] bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0D47A1] hover:bg-blue-100"
                >
                  <Plus size={13} /> New Add-on
                </button>
              </div>
              {candidates.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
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

      {createOpen && dish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreateAddon} className="w-full max-w-sm space-y-3 rounded-xl bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">New Add-on for {dish.name}</h3>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close" className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700">Name</span>
                <input
                  autoFocus
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Extra Cheese, Salad"
                  className="input"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Price (excl. tax)</span>
                  <input
                    required
                    inputMode="decimal"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="e.g. 30"
                    className="input"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Tax</span>
                  <Select
                    value={newTaxId ?? ""}
                    onChange={(e) => setNewTaxId(Number(e.target.value) || null)}
                    aria-label="Tax"
                    className="input"
                  >
                    <option value="">No tax</option>
                    {taxes.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </Select>
                </label>
              </div>
              {Number(newPrice) >= 0 && newPrice.trim() !== "" && (
                <p className="text-[11px] text-slate-500">
                  Customer pays:{" "}
                  <span className="font-semibold text-slate-800">
                    {currencySign()}
                    {formatMoney(itemPriceFields(Number(newPrice), newTax, roundMoney).selling_price_inc_tax)}
                  </span>{" "}
                  (incl. tax)
                </p>
              )}
              <label className="flex items-center gap-2 pt-1 text-slate-700">
                <input type="checkbox" checked={newNonInv} onChange={(e) => setNewNonInv(e.target.checked)} />
                <span>Do not track stock for this extra (recommended for toppings)</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" disabled={creating} className="btn-blue inline-flex items-center gap-1.5 disabled:opacity-50">
                {creating && <Loader2 size={13} className="animate-spin" />}
                Create &amp; Link
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Trash2, Plus } from "lucide-react";
import SearchableSelect from "../common/SearchableSelect";
import { getAllProducts } from "../../services/inventory/productService";

interface ProductOption {
  id: number;
  name?: string;
  product_name?: string;
  code?: string;
  product_code?: string;
  item_type?: string;
}

export interface RecipeIngredientRow {
  key: string;
  id?: number;              // existing recipe_item id — present only in edit mode
  raw_material_id: number | null;
  quantity: number;
  unit: string;
}

// Internal editing shape RecipeForm hands up via setFormData. RecipePage's
// buildPayload (pages/creation/RecipePage.tsx) validates this and converts
// it into the RecipeCreatePayload/RecipeUpdatePayload shape the backend
// expects (services/inventory/recipeService.ts).
export interface RecipeFormState {
  product_id: number | null;
  yield_qty: number;
  instructions: string;
  ingredients: RecipeIngredientRow[];
}

interface Props {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: RecipeFormState) => void;
}

let rowSeq = 0;
const nextKey = () => `ri-${++rowSeq}`;

export default function RecipeForm({ mode = "create", initialData, setFormData }: Props) {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [productId, setProductId] = useState<number | null>(null);
  const [yieldQty, setYieldQty] = useState<number>(1);
  const [instructions, setInstructions] = useState("");
  const [ingredients, setIngredients] = useState<RecipeIngredientRow[]>([
    { key: nextKey(), raw_material_id: null, quantity: 0, unit: "" },
  ]);

  const initialized = useRef(false);

  // ── Load all products once, split by item_type client-side ────────────────
  useEffect(() => {
    getAllProducts()
      .then((res) => {
        const data: ProductOption[] = res?.data?.data ?? res?.data ?? [];
        setProducts(data);
      })
      .catch(() => {});
  }, []);

  // ── Prefill on edit ──────────────────────────────────────────────────────
  useEffect(() => {
    if (initialized.current) return;
    if (mode === "edit" && initialData) {
      setProductId(initialData.product_id ?? null);
      setYieldQty(Number(initialData.yield_qty) || 1);
      setInstructions(initialData.instructions ?? "");
      const items = Array.isArray(initialData.items) ? initialData.items : [];
      setIngredients(
        items.length
          ? items.map((it: any) => ({
              key: nextKey(),
              id: it.id,
              raw_material_id: it.raw_material_id ?? null,
              quantity: Number(it.quantity) || 0,
              unit: it.unit ?? "",
            }))
          : [{ key: nextKey(), raw_material_id: null, quantity: 0, unit: "" }],
      );
      initialized.current = true;
    } else if (mode === "create") {
      initialized.current = true;
    }
  }, [mode, initialData]);

  // ── Push state up on every change ───────────────────────────────────────
  useEffect(() => {
    setFormData?.({
      product_id: productId,
      yield_qty: yieldQty,
      instructions,
      ingredients,
    });
  }, [productId, yieldQty, instructions, ingredients, setFormData]);

  const productName = (p: ProductOption) => p.name ?? p.product_name ?? `#${p.id}`;
  const productCode = (p: ProductOption) => p.code ?? p.product_code ?? "";

  const parentProductOptions = products
    .filter((p) => ["product", "finished_good"].includes((p.item_type || "product").toLowerCase()))
    .map((p) => ({
      value: p.id,
      label: productCode(p) ? `${productName(p)} (${productCode(p)})` : productName(p),
    }));

  const selectedProductLabel = (() => {
    const fromOptions = parentProductOptions.find((o) => o.value === productId)?.label;
    if (fromOptions) return fromOptions;
    const rawProduct = products.find((p) => p.id === productId);
    return rawProduct ? productName(rawProduct) : `#${productId}`;
  })();

  const rawMaterialOptions = products
    .filter((p) => (p.item_type || "").toLowerCase() === "raw_material")
    .map((p) => ({
      value: p.id,
      label: productCode(p) ? `${productName(p)} (${productCode(p)})` : productName(p),
    }));

  const updateRow = (key: string, patch: Partial<RecipeIngredientRow>) => {
    setIngredients((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    setIngredients((rows) => [...rows, { key: nextKey(), raw_material_id: null, quantity: 0, unit: "" }]);
  };

  const removeRow = (key: string) => {
    setIngredients((rows) => (rows.length > 1 ? rows.filter((r) => r.key !== key) : rows));
  };

  // Inline validation hints only — the hard block (throwing to abort
  // submit) lives in RecipePage.tsx's buildPayload, same pattern every
  // other CreationListPage form in this codebase uses.
  const hasNoValidIngredient = !ingredients.some(
    (r) => r.raw_material_id && r.quantity > 0,
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="label">Finished Product</label>
          {mode === "edit" ? (
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
              {selectedProductLabel}
              <span className="ml-2 text-xs text-slate-400">(cannot be changed after creation)</span>
            </div>
          ) : (
            <SearchableSelect
              options={parentProductOptions}
              placeholder="Select the product/finished good this recipe produces"
              value={productId}
              onChange={(v) => setProductId(Number(v))}
            />
          )}
          <p className="mt-1 text-xs text-slate-400">
            Restricted to item_type 'product' / 'finished_good' — raw materials and services
            can't have a recipe of their own.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Yield Qty</label>
            <input
              type="number"
              min={0.0001}
              step="0.01"
              className="input"
              value={yieldQty}
              onChange={(e) => setYieldQty(Number(e.target.value) || 1)}
            />
            <p className="mt-1 text-xs text-slate-400">
              Units of the finished product one full run of this recipe produces.
            </p>
          </div>
        </div>

        <div>
          <label className="label">Instructions</label>
          <textarea
            className="input min-h-[70px]"
            placeholder="Optional prep notes for the kitchen (not used by backflush logic)"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="label mb-0">Ingredients (Raw Materials)</label>
            <button
              type="button"
              onClick={addRow}
              className="flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              <Plus size={14} /> Add Ingredient
            </button>
          </div>

          <div className="space-y-2">
            {ingredients.map((row) => (
              <div key={row.key} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <SearchableSelect
                    options={rawMaterialOptions}
                    placeholder="Select raw material"
                    value={row.raw_material_id}
                    onChange={(v) => updateRow(row.key, { raw_material_id: Number(v) })}
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min={0.0001}
                    step="0.01"
                    className="input"
                    placeholder="Qty"
                    value={row.quantity || ""}
                    onChange={(e) => updateRow(row.key, { quantity: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="text"
                    className="input"
                    placeholder="Unit"
                    value={row.unit}
                    onChange={(e) => updateRow(row.key, { unit: e.target.value })}
                  />
                </div>
                <div className="col-span-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    disabled={ingredients.length === 1}
                    className="text-red-500 hover:text-red-700 disabled:text-slate-300 disabled:cursor-not-allowed"
                    title="Remove ingredient"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {hasNoValidIngredient && (
            <p className="mt-2 text-xs text-red-500">
              Add at least one ingredient with a raw material selected and quantity greater than 0.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

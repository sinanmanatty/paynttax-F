import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import RightDrawer from "../common/RightDrawer";
import CategoryForm from "./CategoryForm";
import UnitForm from "./unitiForm";
import { getParentCategories } from "../../services/creations/categoryService";
import { getParentUnits } from "../../services/creations/unitService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { getResponseList } from "../../utils/apiResponse";

// ─── Types ────────────────────────────────────────────────────────────────────

type MainTab = "GENERAL" | "ADDITIONAL";
type SubTab = "PRICING" | "OPENING" | "STOCK" | "IMAGE";

export interface OpeningStockRow {
  id?: number;
  location_id: number;
  unit_id: number;
  quantity: number;
  purchase_cost: number;
  location_label?: string;
  unit_label?: string;
}

export interface ProductFormPayload {
  item_type: string;
  category_id: number | null;
  name: string;
  code: string;
  local_name: string;
  manufacturer_name: string;
  unit_id: number | null;
  barcode: string;
  is_non_inventory: boolean;
  is_tax_on_margin: boolean;  // ✅ new
  sale_tax_percent: number;
  purchase_tax_percent: number;
  purchase_cost: number;
  margin_percent: number;
  margin_amount: number;
  selling_price_exc_tax: number;
  selling_price_inc_tax: number;
  min_selling_rate: number;
  max_selling_rate: number;
  min_stock_qty: number;
  max_stock_qty: number;
  reorder_level: number;
  stock_unit_id: number | null;
  image_url: string | null;
  specifications: string;
  opening_stocks: Omit<OpeningStockRow, "location_label" | "unit_label">[];
}

interface ProductFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: ProductFormPayload) => void;
}

const DEFAULT = {
  item_type: "product",
  category_id: "",
  name: "",
  code: "",
  local_name: "",
  manufacturer_name: "",
  unit_id: "",
  barcode: "",
  is_non_inventory: false,
  is_tax_on_margin: true, // ✅ new — checked by default
  sale_tax_percent: "0",  // ✅ changed from sale_tax_id
  purchase_tax_percent: "0", // ✅ changed from purchase_tax_id
  purchase_cost: "0",
  margin_percent: "0",
  margin_amount: "0",
  selling_price_exc_tax: "0",
  selling_price_inc_tax: "0",
  min_selling_rate: "0",
  max_selling_rate: "0",
  min_stock_qty: "0",
  max_stock_qty: "0",
  reorder_level: "0",
  stock_unit_id: "",
  image_url: "",
  specifications: "",
};

const toNumber = (value: unknown) => parseFloat(String(value ?? "")) || 0;
const moneyString = (value: number) => String(parseFloat(value.toFixed(2)));

const calculatePricing = (next: typeof DEFAULT) => {
  const cost = toNumber(next.purchase_cost);
  const marginPct = toNumber(next.margin_percent);
  const saleTaxPct = toNumber(next.sale_tax_percent);
  const marginAmount = (cost * marginPct) / 100;
  const sellingExcTax = cost + marginAmount;
  const taxableAmount = next.is_tax_on_margin ? marginAmount : sellingExcTax;
  const taxAmount = (taxableAmount * saleTaxPct) / 100;

  return {
    ...next,
    margin_amount: moneyString(marginAmount),
    selling_price_exc_tax: moneyString(sellingExcTax),
    selling_price_inc_tax: moneyString(sellingExcTax + taxAmount),
  };
};

export default function ProductForm({
  mode = "create",
  initialData,
  setFormData,
}: ProductFormProps) {
  const [mainTab, setMainTab] = useState<MainTab>("GENERAL");
  const [subTab, setSubTab] = useState<SubTab>("PRICING");
  const [form, setForm] = useState(DEFAULT);
  const [openingStocks, setOpeningStocks] = useState<OpeningStockRow[]>([]);
  const [openCategory, setOpenCategory] = useState(false);
  const [openUnit, setOpenUnit] = useState(false);
  const [categoryFormKey, setCategoryFormKey] = useState(0);
  const [unitFormKey, setUnitFormKey] = useState(0);

  // ── Dropdown data ───────────────────────────────────────────────────────────
  const [categories, setCategories] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);

  const loadCategories = async () => {
    try {
      const res = await getParentCategories();
      setCategories(getResponseList(res));
    } catch (err) {
      console.error("Failed to load categories", err);
    }
  };

  const loadUnits = async () => {
    try {
      const res = await getParentUnits();
      setUnits(getResponseList(res));
    } catch (err) {
      console.error("Failed to load units", err);
    }
  };

  useEffect(() => {
    loadCategories();
    loadUnits();
  }, []);

  // ── Populate on edit ────────────────────────────────────────────────────────
  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        item_type: initialData.item_type ?? "product",
        category_id: String(initialData.category_id ?? ""),
        name: initialData.name ?? "",
        code: initialData.code ?? "",
        local_name: initialData.local_name ?? "",
        manufacturer_name: initialData.manufacturer_name ?? "",
        unit_id: String(initialData.unit_id ?? ""),
        barcode: initialData.barcode ?? "",
        is_non_inventory: initialData.is_non_inventory ?? false,
        is_tax_on_margin: initialData.is_tax_on_margin ?? true, // ✅ new
        sale_tax_percent: String(initialData.sale_tax_percent ?? 0), // ✅
        purchase_tax_percent: String(initialData.purchase_tax_percent ?? 0), // ✅
        purchase_cost: String(initialData.purchase_cost ?? 0),
        margin_percent: String(initialData.margin_percent ?? 0),
        margin_amount: String(initialData.margin_amount ?? 0),
        selling_price_exc_tax: String(initialData.selling_price_exc_tax ?? 0),
        selling_price_inc_tax: String(initialData.selling_price_inc_tax ?? 0),
        min_selling_rate: String(initialData.min_selling_rate ?? 0),
        max_selling_rate: String(initialData.max_selling_rate ?? 0),
        min_stock_qty: String(initialData.min_stock_qty ?? 0),
        max_stock_qty: String(initialData.max_stock_qty ?? 0),
        reorder_level: String(initialData.reorder_level ?? 0),
        stock_unit_id: String(initialData.stock_unit_id ?? ""),
        image_url: initialData.image_url ?? "",
        specifications: initialData.specifications ?? "",
      });
      setOpeningStocks(initialData.opening_stocks ?? []);
    }
  }, [mode, initialData]);

  // ── Push payload up to parent ───────────────────────────────────────────────
  useEffect(() => {
    setFormData?.({
      item_type: form.item_type,
      category_id: form.category_id ? Number(form.category_id) : null,
      name: form.name,
      code: form.code,
      local_name: form.local_name,
      manufacturer_name: form.manufacturer_name,
      unit_id: form.unit_id ? Number(form.unit_id) : null,
      barcode: form.barcode,
      is_non_inventory: form.is_non_inventory,
      is_tax_on_margin: form.is_tax_on_margin, // ✅ new
      sale_tax_percent: parseFloat(form.sale_tax_percent) || 0, // ✅
      purchase_tax_percent: parseFloat(form.purchase_tax_percent) || 0, // ✅
      purchase_cost: parseFloat(form.purchase_cost) || 0,
      margin_percent: parseFloat(form.margin_percent) || 0,
      margin_amount: parseFloat(form.margin_amount) || 0,
      selling_price_exc_tax: parseFloat(form.selling_price_exc_tax) || 0,
      selling_price_inc_tax: parseFloat(form.selling_price_inc_tax) || 0,
      min_selling_rate: parseFloat(form.min_selling_rate) || 0,
      max_selling_rate: parseFloat(form.max_selling_rate) || 0,
      min_stock_qty: parseFloat(form.min_stock_qty) || 0,
      max_stock_qty: parseFloat(form.max_stock_qty) || 0,
      reorder_level: parseFloat(form.reorder_level) || 0,
      stock_unit_id: form.stock_unit_id ? Number(form.stock_unit_id) : null,
      image_url: form.image_url || null,
      specifications: form.specifications,
      opening_stocks: openingStocks.map(
        ({ location_label, unit_label, ...rest }) => rest,
      ),
    });
  }, [form, openingStocks, setFormData]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name } = e.target;
    const target = e.target as HTMLInputElement;
    if (target.type === "checkbox") {
      setForm((prev) => {
        const next = { ...prev, [name]: target.checked };
        return name === "is_tax_on_margin" ? calculatePricing(next) : next;
      });
    } else {
      setForm((prev) => ({ ...prev, [name]: target.value }));
    }
  };

  const handleCostOrMarginChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => calculatePricing({ ...prev, [name]: value }));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(["GENERAL", "ADDITIONAL"] as MainTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMainTab(tab)}
            className={`rounded-md border border-slate-300 py-1.5 text-xs font-semibold ${
              mainTab === tab
                ? "bg-[#0146AD] text-white"
                : "bg-white text-[#0d254b]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      {mainTab === "GENERAL" ? (
      <div className="space-y-4 text-sm">
        {/* ROW 1 — Item Type + Category */}
        <div className="flex gap-4">
          <div className="w-1/2">
            <label className="label">Item Type</label>
            <select
              name="item_type"
              className="input"
              value={form.item_type}
              onChange={handleChange}
            >
              <option value="product">Product</option>
              <option value="service">Service</option>
            </select>
          </div>

          <div className="w-1/2 flex gap-2">
            <div className="flex-1">
              <label className="label">Product Category</label>
              <select
                name="category_id"
                className="input"
                value={form.category_id}
                onChange={handleChange}
              >
                <option value="">Select</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setCategoryFormKey((key) => key + 1);
                setOpenCategory(true);
              }}
              className="bg-[#0146AD] text-white px-3 rounded mt-4"
            >
              +
            </button>
          </div>
        </div>

        {/* Product Name */}
        <div>
          <label className="label">Product Name</label>
          <input
            name="name"
            className="input"
            placeholder="Product Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        {/* Product Code */}
        <div>
          <label className="label">Product Code</label>
          <input
            name="code"
            className="input"
            placeholder="Product Code"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        {/* Local Name */}
        <div>
          <label className="label">Product Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Product Local Name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        {/* ROW — Manufacturer + Unit */}
        <div className="flex gap-4">
          <div className="w-1/2">
            <label className="label">Manufacturer</label>
            <input
              name="manufacturer_name"
              className="input"
              placeholder="Manufacturer"
              value={form.manufacturer_name}
              onChange={handleChange}
            />
          </div>

          <div className="w-1/2 flex gap-2">
            <div className="flex-1">
              <label className="label">Base Unit</label>
              <select
                name="unit_id"
                className="input"
                value={form.unit_id}
                onChange={handleChange}
              >
                <option value="">Select</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setUnitFormKey((key) => key + 1);
                setOpenUnit(true);
              }}
              className="bg-[#0146AD] text-white px-3 rounded mt-4"
            >
              +
            </button>
          </div>
        </div>

        {/* Barcode */}
        <div>
          <label className="label">Barcode</label>
          <input
            name="barcode"
            className="input"
            placeholder="Barcode"
            value={form.barcode}
            onChange={handleChange}
          />
        </div>

        {/* Non-Inventory */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name="is_non_inventory"
            checked={form.is_non_inventory}
            onChange={handleChange}
          />
          <span>Non-Inventory Item</span>
        </div>

        {/* ✅ Calculate Tax on Margin */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name="is_tax_on_margin"
            checked={form.is_tax_on_margin}
            onChange={handleChange}
          />
          <span>Calculate Tax on Margin</span>
        </div>

        {/* ── SUB TABS ──────────────────────────────────────────────────────── */}
        <div className="flex gap-2 mt-4">
          {(["PRICING", "OPENING", "STOCK", "IMAGE"] as SubTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubTab(t)}
              className={`flex-1 py-2 rounded-md text-xs ${subTab === t ? "bg-[#0146AD] text-white" : "bg-gray-100"
                }`}
            >
              {t === "OPENING"
                ? "OPENING STOCK"
                : t === "STOCK"
                  ? "STOCK LEVELS"
                  : t}
            </button>
          ))}
        </div>

        {/* ── PRICING ───────────────────────────────────────────────────────── */}
        {subTab === "PRICING" && (
          <div className="grid grid-cols-2 gap-4 mt-4 text-sm">

            <div>
              <label className="block mb-1 text-gray-600">Sale Tax (%)</label>
              <input
                name="sale_tax_percent"
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="input"
                placeholder="0"
                value={form.sale_tax_percent}
                onChange={handleCostOrMarginChange}
              />
            </div>

            <div>
              <label className="block mb-1 text-gray-600">Purchase Tax (%)</label>
              <input
                name="purchase_tax_percent"
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="input"
                placeholder="0"
                value={form.purchase_tax_percent}
                onChange={handleChange}
              />
            </div>

            <div>
              <label className="label">Purchase Cost</label>
              <input
                name="purchase_cost"
                type="number"
                className="input"
                placeholder="0"
                value={form.purchase_cost}
                onChange={handleCostOrMarginChange}
              />
            </div>

            <div>
              <label className="label">Margin %</label>
              <input
                name="margin_percent"
                type="number"
                className="input"
                placeholder="0"
                value={form.margin_percent}
                onChange={handleCostOrMarginChange}
              />
            </div>

            <div>
              <label className="label">Margin Amount</label>
              <input
                name="margin_amount"
                type="number"
                className="input bg-gray-50"
                placeholder="0"
                value={form.margin_amount}
                readOnly
              />
            </div>

            <div>
              <label className="label">Selling Price (Tax Exc)</label>
              <input
                name="selling_price_exc_tax"
                type="number"
                className="input"
                placeholder="0"
                value={form.selling_price_exc_tax}
                onChange={handleChange}
              />
            </div>

            <div>
              <label className="label">Selling Price (Tax Inc)</label>
              <input
                name="selling_price_inc_tax"
                type="number"
                className="input"
                placeholder="0"
                value={form.selling_price_inc_tax}
                onChange={handleChange}
              />
            </div>

            <div>
              <label className="label">Minimum Selling Rate</label>
              <input
                name="min_selling_rate"
                type="number"
                className="input"
                placeholder="0"
                value={form.min_selling_rate}
                onChange={handleChange}
              />
            </div>

            <div>
              <label className="label">Maximum Selling Rate</label>
              <input
                name="max_selling_rate"
                type="number"
                className="input"
                placeholder="0"
                value={form.max_selling_rate}
                onChange={handleChange}
              />
            </div>
          </div>
        )}

        {/* ── OPENING STOCK ─────────────────────────────────────────────────── */}
        {subTab === "OPENING" && (
          <OpeningStockTab
            entries={openingStocks}
            setEntries={setOpeningStocks}
            units={units}
          />
        )}

        {/* ── STOCK LEVEL ───────────────────────────────────────────────────── */}
        {subTab === "STOCK" && (
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <label className="label">Minimum Stock Qty</label>
              <input
                name="min_stock_qty"
                type="number"
                className="input"
                placeholder="0"
                value={form.min_stock_qty}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="label">Maximum Stock Qty</label>
              <input
                name="max_stock_qty"
                type="number"
                className="input"
                placeholder="0"
                value={form.max_stock_qty}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="label">Re Order Level</label>
              <input
                name="reorder_level"
                type="number"
                className="input"
                placeholder="0"
                value={form.reorder_level}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="label">Unit</label>
              <select
                name="stock_unit_id"
                className="input"
                value={form.stock_unit_id}
                onChange={handleChange}
              >
                <option value="">Select</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* ── IMAGE ─────────────────────────────────────────────────────────── */}
        {subTab === "IMAGE" && (
          <div className="flex flex-col items-center gap-4 mt-6">
            {form.image_url && (
              <img
                src={form.image_url}
                alt="product"
                className="w-32 h-32 object-cover rounded border"
              />
            )}
            <label className="border px-6 py-3 rounded flex items-center gap-2 cursor-pointer">
              ☁️ Choose File
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    setForm((prev) => ({
                      ...prev,
                      image_url:
                        typeof reader.result === "string" ? reader.result : "",
                    }));
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>
        )}
      </div>
      ) : (
        <div className="space-y-5 text-sm">
          <div>
            <label className="label">Specifications</label>
            <textarea
              name="specifications"
              className="input min-h-[140px] resize-y py-3"
              placeholder="Specifications"
              value={form.specifications}
              onChange={handleChange}
            />
          </div>

          <div className="border-t border-slate-200 pt-5">
            <p className="mb-3 font-semibold text-[#0d254b]">Custom Fields</p>
            <div className="w-full max-w-md rounded-md border border-slate-300 bg-white px-4 py-3 text-[#0d254b]">
              <p className="font-semibold">No Custom Fields Available!</p>
              <p className="mt-1 text-sm">
                To create custom fields goto : Settings &gt; Custom Fields
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── DRAWERS ────────────────────────────────────────────────────────────── */}
      <RightDrawer
        open={openCategory}
        onClose={() => {
          setOpenCategory(false);
          setCategoryFormKey((key) => key + 1);
        }}
        title="Create Category"
      >
        <CategoryForm
          key={categoryFormKey}
          onSuccess={() => {
            setOpenCategory(false);
            setCategoryFormKey((key) => key + 1);
            loadCategories();
          }}
        />
      </RightDrawer>
      <RightDrawer
        open={openUnit}
        onClose={() => {
          setOpenUnit(false);
          setUnitFormKey((key) => key + 1);
        }}
        title="Create Unit"
      >
        <UnitForm
          key={unitFormKey}
          onSuccess={() => {
            setOpenUnit(false);
            setUnitFormKey((key) => key + 1);
            loadUnits();
          }}
        />
      </RightDrawer>
    </div>
  );
}

// ─── Opening Stock Tab ────────────────────────────────────────────────────────

interface OpeningStockTabProps {
  entries: OpeningStockRow[];
  setEntries: React.Dispatch<React.SetStateAction<OpeningStockRow[]>>;
  units: any[];
}

function OpeningStockTab({ entries, setEntries, units }: OpeningStockTabProps) {
  const [locationId, setLocationId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [qty, setQty] = useState("");
  const [cost, setCost] = useState("");
  const [stockLocations, setStockLocations] = useState<any[]>([]);
  const [stockLocationsLoading, setStockLocationsLoading] = useState(false);
  const [stockLocationsError, setStockLocationsError] = useState("");

  useEffect(() => {
    setStockLocationsLoading(true);
    setStockLocationsError("");
    getStockLocations()
      .then((res) => setStockLocations(getResponseList(res)))
      .catch(() => {
        setStockLocations([]);
        setStockLocationsError("Stock locations could not be loaded");
      })
      .finally(() => setStockLocationsLoading(false));
  }, []);

  const handleAdd = () => {
    if (!locationId || !unitId || !qty) {
      toast.error("Please fill stock location, unit and opening stock");
      return;
    }
    const selectedLocation = stockLocations.find(
      (location) => String(location.id) === locationId,
    );
    const selectedUnit = units.find((u) => String(u.id) === unitId);
    setEntries((prev) => [
      ...prev,
      {
        location_id: Number(locationId) || 0,
        unit_id: Number(unitId),
        quantity: parseFloat(qty),
        purchase_cost: parseFloat(cost) || 0,
        location_label: selectedLocation?.name ?? locationId,
        unit_label: selectedUnit?.name ?? unitId,
      },
    ]);
    setLocationId("");
    setUnitId("");
    setQty("");
    setCost("");
    toast.success("Opening stock added");
  };

  const handleRemove = (index: number) =>
    setEntries((prev) => prev.filter((_, i) => i !== index));

  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <label className="label">Stock Location *</label>
          <select
            className="input"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
          >
            <option value="">Select</option>
            {stockLocationsLoading && (
              <option value="" disabled>
                Loading stock locations...
              </option>
            )}
            {!stockLocationsLoading && stockLocationsError && (
              <option value="" disabled>
                {stockLocationsError}
              </option>
            )}
            {!stockLocationsLoading && !stockLocationsError && stockLocations.length === 0 && (
              <option value="" disabled>
                No stock locations found
              </option>
            )}
            {stockLocations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Opening Unit</label>
          <select
            className="input"
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
          >
            <option value="">Select</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Opening Stock *</label>
          <input
            className="input"
            type="number"
            placeholder="Opening Stock"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Purchase Cost (Single Unit)</label>
          <input
            className="input"
            type="number"
            placeholder="Purchase Cost"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="rounded-md bg-[#0146AD] px-5 py-2 text-sm font-semibold text-white"
      >
        Add
      </button>

      <table className="w-full text-sm mt-3 border-collapse">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Location</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Stock</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Unit</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Purchase Cost</th>
            <th className="border-b border-slate-200 p-3 text-center font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr>
              <td colSpan={5} className="border-b border-slate-200 p-8 text-center text-slate-500">
                No opening stock entries. Use the form above to add stock per location.
              </td>
            </tr>
          ) : (
            entries.map((e, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="p-3 text-slate-700">
                  {e.location_label ?? (e.location_id === 0 ? "IN Store" : e.location_id)}
                </td>
                <td className="p-3 text-slate-700">{e.quantity}</td>
                <td className="p-3 text-slate-700">{e.unit_label ?? e.unit_id}</td>
                <td className="p-3 text-slate-700">{e.purchase_cost}</td>
                <td className="p-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemove(i)}
                    className="text-red-500 hover:underline text-xs"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <button type="button" className="border px-4 py-2 rounded text-blue-600">
        Add Serial Number (Optional)
      </button>
    </div>
  );
}

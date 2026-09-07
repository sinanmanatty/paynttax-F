import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CommonModal from "../../components/POS/CommonModal";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import SearchableSelect from "../../components/common/SearchableSelect";
import { getProducts } from "../../services/creations/productService";
import {
  getAllBundles,
  createBundle,
  updateBundle,
  deleteBundle,
  type Bundle,
  type BundleItemPayload,
} from "../../services/inventory/bundleService";

// Same price-field fallback order pos.tsx's normalizeProduct uses -- kept
// identical so "Standard Price" here always agrees with what the product
// would actually ring up as at POS (different product rows populate
// different subsets of these fields depending on how they were created).
const resolveProductPrice = (product: any): number =>
  Number(
    product?.price ??
      product?.selling_price_exc_tax ??
      product?.selling_price_inc_tax ??
      product?.min_selling_rate ??
      product?.max_selling_rate ??
      product?.sales_price ??
      product?.sale_price ??
      product?.rate ??
      product?.mrp ??
      product?.purchase_cost ??
      0,
  ) || 0;

type ProductOption = { id: number; name: string; price: number };

const money = (value: unknown) => `₹${Number(value || 0).toFixed(2)}`;

const labelClass = "mb-1 block text-xs font-medium text-slate-600";
const inputClass =
  "h-10 w-full rounded-md border border-[#B8C7DD] bg-white px-3 text-sm text-[#0d254b] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
const thClass =
  "border-r border-[#2f66bd] px-3 py-2 text-left text-xs font-medium uppercase text-white last:border-r-0";
const tdClass = "border-r border-gray-300 px-3 py-2 text-[#0d254b] last:border-r-0";

// One editable item-row inside the Create/Edit modal — a plain
// {product_id, qty} pair, same shape the API wants, plus a client-only
// `key` so React can track rows across add/remove without relying on
// product_id (still 0/blank until the cashier picks one).
type ItemRow = BundleItemPayload & { key: number };

let rowKeySeq = 0;
const newRow = (): ItemRow => ({ key: ++rowKeySeq, product_id: 0, qty: 1 });

export default function ComboBuilderPage() {
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<ProductOption[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [barcode, setBarcode] = useState("");
  const [price, setPrice] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [rows, setRows] = useState<ItemRow[]>([newRow()]);

  const [deleteTarget, setDeleteTarget] = useState<Bundle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBundles = async () => {
    setLoading(true);
    try {
      const res = await getAllBundles();
      const data = res?.data?.data ?? res?.data ?? [];
      setBundles(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || "Failed to load combos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBundles();
  }, []);

  const openCreateModal = async () => {
    setEditingId(null);
    setName("");
    setBarcode("");
    setPrice("");
    setIsActive(true);
    setRows([newRow()]);
    setModalOpen(true);
    await loadProductOptions();
  };

  const openEditModal = async (bundle: Bundle) => {
    setEditingId(bundle.id);
    setName(bundle.name);
    setBarcode(bundle.barcode);
    setPrice(String(bundle.price ?? ""));
    setIsActive(bundle.is_active);
    setRows(
      bundle.items.length > 0
        ? bundle.items.map((i) => ({ key: ++rowKeySeq, product_id: i.product_id, qty: i.qty }))
        : [newRow()],
    );
    setModalOpen(true);
    await loadProductOptions();
  };

  const loadProductOptions = async () => {
    try {
      const res = await getProducts();
      const raw = res?.data?.data ?? res?.data ?? [];
      const list = Array.isArray(raw) ? raw : [];
      setProducts(
        list
          .filter((p: any) => p && p.id && p.name)
          .map((p: any) => ({ id: p.id, name: p.name, price: resolveProductPrice(p) })),
      );
    } catch {
      // Non-fatal — the product pickers just stay empty if this fails,
      // same "degrade, don't block the modal" approach as PettyCashPage's
      // ledger-fetch failure.
    }
  };

  const productOptions = useMemo(
    () => products.map((p) => ({ value: p.id, label: p.name })),
    [products],
  );
  const productById = useMemo(() => {
    const map = new Map<number, ProductOption>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  // Sum of each picked component's own standard price × qty — the "what
  // this would cost if rung up as separate items" figure, shown next to
  // the Combo Price input so the admin can see the discount they're
  // actually offering as they build the combo (rows with no product
  // picked yet just contribute 0).
  const standardTotal = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const product = productById.get(r.product_id);
        return sum + (product ? product.price * (Number(r.qty) || 0) : 0);
      }, 0),
    [rows, productById],
  );
  const parsedComboPrice = parseFloat(price);
  const hasComboPrice = !isNaN(parsedComboPrice) && price !== "";
  const savings = hasComboPrice ? standardTotal - parsedComboPrice : 0;
  const savingsPct = standardTotal > 0 ? (savings / standardTotal) * 100 : 0;

  const addRow = () => setRows((prev) => [...prev, newRow()]);
  const removeRow = (key: number) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  const updateRow = (key: number, patch: Partial<ItemRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Enter a combo name");
      return;
    }
    if (!barcode.trim()) {
      toast.error("Enter a barcode");
      return;
    }
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Enter a valid price");
      return;
    }
    const items = rows
      .filter((r) => r.product_id)
      .map((r) => ({ product_id: Number(r.product_id), qty: Number(r.qty) || 0 }));
    if (items.length === 0) {
      toast.error("Add at least one item");
      return;
    }
    if (items.some((i) => i.qty <= 0)) {
      toast.error("Every item's qty must be greater than 0");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        barcode: barcode.trim(),
        price: parsedPrice,
        is_active: isActive,
        items,
      };
      if (editingId) {
        await updateBundle(editingId, payload);
        toast.success("Combo updated");
      } else {
        await createBundle(payload);
        toast.success("Combo created");
      }
      setModalOpen(false);
      await loadBundles();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || "Failed to save combo");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBundle(deleteTarget.id);
      toast.success("Combo deleted");
      setDeleteTarget(null);
      await loadBundles();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || "Failed to delete combo");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-3">
        <Breadcrumb type="combo_builder" />
        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-semibold text-[#102c57]">Combo Builder</h1>
                <p className="text-xs text-slate-500">
                  Promotional combos — scanning one barcode adds every component to the POS cart
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="flex h-9 items-center gap-1.5 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]"
              >
                <Plus size={16} /> Create Combo
              </button>
            </div>

            <div className="flex-1 overflow-auto px-5 py-4">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0146AD]">
                    <th className={thClass}>Name</th>
                    <th className={thClass}>Barcode</th>
                    <th className={thClass}>Price</th>
                    <th className={thClass}>Items</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td className={tdClass} colSpan={6}>
                        Loading…
                      </td>
                    </tr>
                  ) : bundles.length === 0 ? (
                    <tr>
                      <td className={tdClass} colSpan={6}>
                        No combos yet — click Create Combo to add one.
                      </td>
                    </tr>
                  ) : (
                    bundles.map((b) => (
                      <tr key={b.id} className="border-b border-gray-200">
                        <td className={tdClass}>{b.name}</td>
                        <td className={tdClass}>{b.barcode}</td>
                        <td className={tdClass}>{money(b.price)}</td>
                        <td className={tdClass}>
                          {b.items.map((i) => `${i.product_name || `#${i.product_id}`} x${i.qty}`).join(", ")}
                        </td>
                        <td className={tdClass}>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              b.is_active ? "bg-[#ECFDF5] text-[#047857]" : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {b.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className={tdClass}>
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => openEditModal(b)}
                              className="text-xs font-semibold text-[#0146AD] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(b)}
                              className="text-xs font-semibold text-red-600 hover:underline"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </MineWhiteBody>
      </div>

      <CommonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Combo" : "Create Combo"}
        width="max-w-2xl"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Combo Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="e.g. Breakfast Combo"
                autoFocus
              />
            </div>
            <div>
              <label className={labelClass}>Barcode</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className={inputClass}
                placeholder="Scan or type a new barcode"
              />
            </div>
            <div>
              <label className={labelClass}>Combo Price</label>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={inputClass}
                placeholder="0.00"
              />
              {/* Visual price check -- lets the admin see the discount
                  they're actually offering as they pick items, instead of
                  having to total the components up by hand. Standard
                  Price is 0 until at least one row has a product picked. */}
              <p className="mt-1 text-[11px] text-slate-400">
                Standard Price: {money(standardTotal)}
                {hasComboPrice && standardTotal > 0 && (
                  <>
                    {" "}
                    {savings > 0 ? (
                      <span className="text-emerald-600">
                        (saves {money(savings)} / {savingsPct.toFixed(0)}%)
                      </span>
                    ) : savings < 0 ? (
                      <span className="text-red-500">
                        (combo price is {money(-savings)} more than standard)
                      </span>
                    ) : (
                      <span>(no discount)</span>
                    )}
                  </>
                )}
              </p>
            </div>
            <div>
              <label className={labelClass}>&nbsp;</label>
              <label className="flex h-10 items-center gap-2 text-sm text-[#0d254b]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active (scannable at POS)
              </label>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className={labelClass}>Items in this combo</label>
              <button
                type="button"
                onClick={addRow}
                className="flex items-center gap-1 text-xs font-semibold text-[#0146AD] hover:underline"
              >
                <Plus size={14} /> Add Item
              </button>
            </div>
            <div className="space-y-2">
              {rows.map((row) => (
                <div key={row.key} className="grid grid-cols-[7fr_2fr_1fr] items-center gap-2">
                  <SearchableSelect
                    options={productOptions}
                    value={row.product_id || undefined}
                    onChange={(value) => updateRow(row.key, { product_id: Number(value) })}
                    placeholder="Search product…"
                  />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={row.qty}
                    onChange={(e) => updateRow(row.key, { qty: Number(e.target.value) })}
                    className={inputClass}
                    placeholder="Qty"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    disabled={rows.length === 1}
                    className="flex h-10 w-full items-center justify-center rounded-md text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                    title="Remove item"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={submitting}
            className="h-11 w-full rounded-md bg-[#0146AD] text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Saving…" : editingId ? "Update Combo" : "Create Combo"}
          </button>
        </div>
      </CommonModal>

      <DeleteConfirmPopup
        open={!!deleteTarget}
        title="Delete Combo"
        message={`Delete "${deleteTarget?.name}"? This won't touch any past invoices — those already have their own component lines.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        confirmLoading={deleting}
      />
    </Layout>
  );
}

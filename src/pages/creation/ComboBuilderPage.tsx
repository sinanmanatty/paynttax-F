import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import CommonModal from "../../components/POS/CommonModal";
import { validityStatus, validityStatusClass } from "../../utils/validityStatus";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import SearchableSelect from "../../components/common/SearchableSelect";
import NormalTable, { type Column } from "../../components/Billing/NormalTable";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { getProducts } from "../../services/creations/productService";
import {
  getAllBundles,
  createBundle,
  updateBundle,
  deleteBundle,
  type Bundle,
  type BundleItemPayload,
} from "../../services/inventory/bundleService";
import { currencySign, formatMoney } from "../../utils/currency";
import { moneyStep } from "../../utils/money";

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

const money = (value: unknown) => `${currencySign()}${formatMoney(Number(value || 0))}`;

const labelClass = "mb-1 block text-xs font-medium text-slate-600";
const inputClass =
  "h-10 w-full rounded-md border border-[#B8C7DD] bg-white px-3 text-sm text-[#0d254b] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";

// Reusable column set for the shared NormalTable -- gives this page the
// same bordered/rounded card shell, icon actions (Pencil/Trash2 via
// TouchButton), and mobile table-to-card behavior every other list page
// already gets, instead of a hand-rolled <table>.
const comboColumns: Column<Bundle>[] = [
  { key: "name", label: "Name" },
  { key: "barcode", label: "Barcode" },
  { key: "price", label: "Price", render: (row) => money(row.price) },
  {
    key: "items",
    label: "Items",
    render: (row) =>
      row.items.map((i) => `${i.product_name || `#${i.product_id}`} x${i.qty}`).join(", "),
  },
  {
    key: "start_at",
    label: "Valid From",
    render: (row) => (row.start_at ? new Date(row.start_at).toLocaleDateString() : "-"),
  },
  {
    key: "end_at",
    label: "Valid Until",
    render: (row) => (row.end_at ? new Date(row.end_at).toLocaleDateString() : "-"),
  },
  {
    key: "is_active",
    label: "Status",
    render: (row) => {
      const status = validityStatus(row.is_active, row.start_at, row.end_at);
      return (
        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${validityStatusClass[status]}`}>
          {status}
        </span>
      );
    },
  },
];

// Same filterable-column shape SearchAndNavigateRow expects everywhere
// else (TaxPage, BranchPage, ...) -- derived once from comboColumns so
// the Search By dropdown always matches the table.
const filterColumns = comboColumns
  .filter((col) => col.key && col.label)
  .map((col) => ({ key: col.key as string, label: col.label as string }));

// One editable item-row inside the Create/Edit modal — a plain
// {product_id, qty} pair, same shape the API wants, plus a client-only
// `key` so React can track rows across add/remove without relying on
// product_id (still 0/blank until the cashier picks one).
type ItemRow = BundleItemPayload & { key: number };

let rowKeySeq = 0;
const newRow = (): ItemRow => ({ key: ++rowKeySeq, product_id: 0, qty: 1 });

export default function ComboBuilderPage({ sectionTabs }: { sectionTabs?: React.ReactNode } = {}) {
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
  const [returnNoteAvailable, setReturnNoteAvailable] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rows, setRows] = useState<ItemRow[]>([newRow()]);

  const [deleteTarget, setDeleteTarget] = useState<Bundle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { filteredData, applyFilter } = useTableFilter(bundles);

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
    setReturnNoteAvailable(true);
    setStartDate("");
    setEndDate("");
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
    setReturnNoteAvailable(bundle.return_note_available ?? true);
    setStartDate(bundle.start_at ? String(bundle.start_at).slice(0, 10) : "");
    setEndDate(bundle.end_at ? String(bundle.end_at).slice(0, 10) : "");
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
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Enter a valid price");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      toast.error("End date must be on or after the start date");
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
        barcode: barcode.trim() || undefined,
        price: parsedPrice,
        is_active: isActive,
        return_note_available: returnNoteAvailable,
        start_at: startDate ? `${startDate}T00:00:00` : null,
        end_at: endDate ? `${endDate}T23:59:59` : null,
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
      <div className="space-y-3">
        <Breadcrumb type="combo_builder" />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          {sectionTabs}
          <BillingHeaderCard type="combo_builder" title={sectionTabs ? "Offers & Combos" : undefined} onCreateClick={openCreateModal} />

          <p className="px-4 pt-2 text-xs text-slate-500">
            Promotional combos — scanning one barcode adds every component to the POS cart
          </p>

          <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

          <div className="p-4">
            {loading && bundles.length === 0 ? (
              <p className="pb-2 text-xs text-slate-400">Loading…</p>
            ) : null}
            <NormalTable<Bundle>
              columns={comboColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, delete: true }}
              onActionClick={(type, row) => {
                if (type === "edit") openEditModal(row);
                if (type === "delete") setDeleteTarget(row);
              }}
            />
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
              <label className={labelClass}>Barcode (optional)</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className={inputClass}
                placeholder="Leave blank to generate automatically"
              />
            </div>
            <div>
              <label className={labelClass}>Combo Price</label>
              <input
                type="number"
                min="0"
                step={moneyStep()}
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
              <label className={labelClass}>Valid From (optional)</label>
              <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Valid Until (optional)</label>
              <input className="input" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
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
            <div>
              <label className="flex h-10 items-center gap-2 text-sm text-[#0d254b]">
                <input
                  type="checkbox"
                  checked={returnNoteAvailable}
                  onChange={(event) => setReturnNoteAvailable(event.target.checked)}
                />
                Block Returns for Promotional / Combo Items
              </label>
              <p className="text-xs text-gray-500">
                When checked, items sold under this promotion or combo cannot be returned on a Sales Return. Uncheck to allow returns (other return rules still apply).
              </p>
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
        message={`Delete "${deleteTarget?.name}"? If it was ever sold it is kept as Inactive (history stays); if never sold it is removed. Past invoices are not touched.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        confirmLoading={deleting}
      />
    </Layout>
  );
}

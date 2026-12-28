import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import ProductForm from "../../components/creation/productForm";
// @ts-expect-error Phase 2 configurator is intentionally authored in JavaScript.
import ProductUomConfigurator from "../../components/creation/ProductUomConfigurator";
import NewProductUnitsStep, {
  buildNewProductUnitsPayload,
  useUnitsById,
  validateNewProductUnits,
// @ts-expect-error UOM v3 guided-creation step is authored in JavaScript like the configurator.
} from "../../components/creation/NewProductUnitsStep";
import type { ProductFormPayload } from "../../components/creation/productForm";
import { productColumns } from "../../components/columns/productcolumn";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  checkProductEditable,
  createProductVariantGroup,
  getProductVariantGroup,
  updateProductVariantGroup,
} from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import type { Product } from "../../types/creationTable";
import ModuleTabs from "../../components/common/ModuleTabs";
import { exportTableToExcel } from "../../utils/exportToExcel";
import ImportWizard from "../../components/importExport/ImportWizard";

const formatNumber = (value: unknown, decimals = 2) => {
  const number = Number(value ?? 0);
  return Number.isFinite(number)
    ? number.toFixed(decimals)
    : (0).toFixed(decimals);
};

const formatDateTime = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString() : "-";

// UOM v3 S5 guided creation (Spec 4.4): Details -> Units -> Review. Step 1 is the existing product form,
// unchanged (tax selection included); step 2 adds the product's units; the server saves both in one request.
const CREATE_STEPS = ["Details & base unit", "Units", "Review & create"];

const needsBaseUnit = (fields: any) =>
  Boolean(fields) && fields.item_type !== "service" && !fields.is_non_inventory && fields.tracking_mode === "quantity";

function GuidedCreateSteps({ step, onBack }: { step: number; onBack: () => void }) {
  return (
    <nav aria-label="Create item steps" className="mb-3 flex flex-wrap items-center gap-2 text-xs">
      {CREATE_STEPS.map((label, index) => {
        const n = index + 1;
        return (
          <span key={label} aria-current={n === step ? "step" : undefined}
            className={`rounded-full px-3 py-1 ${n === step ? "bg-[#0146AD] text-white" : n < step ? "bg-blue-50 text-[#0146AD]" : "bg-slate-100 text-slate-500"}`}>
            {n}. {label}
          </span>
        );
      })}
      {step > 1 && (
        <button type="button" onClick={onBack} className="ml-auto text-[#0146AD] hover:underline">Back</button>
      )}
    </nav>
  );
}

function GuidedCreateReview({ fields, unitRows, unitsById }: { fields: any; unitRows: any[]; unitsById: Map<number, any> }) {
  const name = (id: unknown) => unitsById.get(Number(id))?.name ?? `Unit ${id}`;
  const opening = (fields?.opening_stocks || []) as any[];
  return (
    <section aria-label="Review" className="space-y-3 text-sm">
      <div className="rounded border border-slate-200 p-3">
        <p><strong>{fields?.name || "Unnamed item"}</strong>{fields?.code ? ` · ${fields.code}` : ""}</p>
        <p className="text-slate-600">Base unit: {needsBaseUnit(fields) ? name(fields?.unit_id) : fields?.tracking_mode === "serial" || fields?.tracking_mode === "imei" ? "counted by serial / IMEI" : "not stock-counted"}</p>
      </div>
      <div className="rounded border border-slate-200 p-3">
        <p className="mb-1 font-semibold">Units</p>
        {unitRows.length === 0 ? <p className="text-slate-500">Base unit only</p> : (
          <ul className="list-disc pl-5">
            {unitRows.map((row) => (
              <li key={row.key}>
                {name(row.unit_id)}: {row.mode === "VARIABLE" ? "Variable content" : `${row.mode === "EDITABLE" ? "Editable, default " : ""}${row.factor} × ${name(fields?.unit_id)}`}
                {row.is_default_purchase ? " · default purchase" : ""}{row.is_default_sales ? " · default sales" : ""}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded border border-slate-200 p-3">
        <p className="mb-1 font-semibold">Opening stock</p>
        {opening.length === 0 ? <p className="text-slate-500">None</p> : (
          <ul className="list-disc pl-5">
            {opening.map((row, index) => (
              <li key={index}>{row.quantity} {name(row.unit_id)}{row.package_content_qty ? ` (content ${row.package_content_qty})` : ""}
                {String(row.unit_id) !== String(fields?.unit_id) ? " · converted to the base unit by the server on save" : ""}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// ── Format raw product into table row with info array ─────────────────────────
const formatProduct = (p: any, categoryNames: Map<number, string>) => ({
  ...p,
  category_name:
    p.category_id == null
      ? null
      : categoryNames.get(Number(p.category_id)) ?? null,
  info: [
    { label: "Item Name", value: p.name ?? "-" },
    { label: "Item Code", value: p.code ?? "-" },
    {
      label: "Item Type",
      value:
        { raw_material: "RAW MATERIAL" }[
          p.item_type as string
        ] ??
        p.item_type?.toUpperCase() ??
        "-",
    },
    { label: "Manufacturer", value: p.manufacturer_name ?? "-" },
    { label: "Barcode", value: p.barcode ?? "-" },
    { label: "Source", value: p.barcode_source ?? "-" },
    { label: "Local Name", value: p.local_name ?? "-" },
    { label: "Non-Inventory", value: p.is_non_inventory ? "Yes" : "No" },
    { label: "Base Unit", value: p.base_unit_name || (p.base_unit_status === "reconciliation_pending" ? "Legacy Stock Reconciliation Pending" : p.tracking_mode === "serial" || p.tracking_mode === "imei" ? "Each (serial / IMEI)" : "Not set") },
    { label: "Sale Tax", value: `${formatNumber(p.sale_tax_percent)} %` },
    { label: "Purchase Tax", value: `${formatNumber(p.purchase_tax_percent)} %` },
    { label: "Landing Cost", value: formatNumber(p.purchase_cost) },
    {
      label: "Selling Rate (Exc Tax)",
      value: formatNumber(p.selling_price_exc_tax),
    },
    {
      label: "Selling Rate (Inc Tax)",
      value: formatNumber(p.selling_price_inc_tax),
    },
    { label: "Margin %", value: `${formatNumber(p.margin_percent)} %` },
    { label: "Margin Amount", value: formatNumber(p.margin_amount) },
    { label: "MRP", value: p.mrp != null ? formatNumber(p.mrp) : "-" },
    { label: "Max Selling Rate", value: formatNumber(p.max_selling_rate) },
    { label: "Min Stock Qty", value: `${p.min_stock_qty ?? 0}` },
    { label: "Max Stock Qty", value: `${p.max_stock_qty ?? 0}` },
    { label: "Reorder Level", value: `${p.reorder_level ?? 0}` },
    { label: "Specifications", value: p.specifications ?? "-" },
    { label: "Created At", value: formatDateTime(p.created_at) },
  ],
});

function ProductExpandedDetails({ product }: { product: any }) {
  const info = product.info ?? [];
  const openingStocks = product.opening_stocks ?? [];

  return (
    <div className="mx-auto w-[94%] max-w-[1550px] space-y-4 py-2 text-xs">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-[#0d254b]">
          Item Details
        </h3>
        <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 rounded-md border border-slate-300 px-5 py-3 sm:grid-cols-2 xl:grid-cols-3">
          {info.map((item: any, index: number) => (
            <div
              key={`${item.label}-${index}`}
              className="grid min-w-0 grid-cols-[132px_minmax(0,1fr)] items-baseline gap-3 leading-5"
            >
              <p className="truncate font-semibold text-[#0d254b]">
                {item.label}
              </p>
              <p className="truncate text-slate-600">{item.value ?? "-"}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-slate-300 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-[#0d254b]">
          Opening Stock
        </div>
        <div className="overflow-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">
                  Stock Location
                </th>
                <th className="px-3 py-2 text-left font-semibold">Unit</th>
                <th className="px-3 py-2 text-right font-semibold">Stock</th>
                <th className="px-3 py-2 text-right font-semibold">
                  Purchase Cost
                </th>
              </tr>
            </thead>
            <tbody>
              {openingStocks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                    No opening stock entries
                  </td>
                </tr>
              ) : (
                openingStocks.map((entry: any, index: number) => (
                  <tr key={entry.id ?? index} className="border-t border-slate-200">
                    <td className="px-3 py-2 text-slate-700">
                      {entry.location_label ??
                        entry.stock_location_name ??
                        entry.location_id ??
                        "-"}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {entry.unit_label ?? entry.unit_name ?? entry.unit_id ?? "-"}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-700">
                      {entry.quantity ?? 0}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-700">
                      {formatNumber(entry.purchase_cost)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AddProductPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormPayload | null>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successOpen, setSuccessOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [deletePopup, setDeletePopup] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [createStep, setCreateStep] = useState(1);
  const [newUnits, setNewUnits] = useState<any[]>([]);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const { byId: unitsById } = useUnitsById();

  const { filteredData, applyFilter } = useTableFilter(products);
  const [searchParams, setSearchParams] = useSearchParams();
  // Guards the auto-open-for-edit effect below so it only ever fires once
  // per page visit -- without it, every products refresh (e.g. right after
  // Save) would see the same ?editItemId= still in the URL and reopen the
  // drawer on top of itself.
  const autoEditHandledRef = useRef(false);


  // ── Load ──────────────────────────────────────────────────────────────────────
  const loadProducts = async () => {
    try {
      const [productRes, categoryRes] = await Promise.all([
        getProducts(),
        getCategories(),
      ]);
      const categoryList = (categoryRes.data.data || []) as Array<{
        id: number;
        name: string;
      }>;
      const categoryNames = new Map(
        categoryList.map((category) => [Number(category.id), category.name]),
      );
      const formatted = (productRes.data.data || []).map((product: Product) =>
        formatProduct(product, categoryNames),
      );
      setCategories(categoryList);
      setProducts(formatted);
      return formatted;
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // ── Create ────────────────────────────────────────────────────────────────────
  const handleCreateProduct = () => {
    setDrawerMode("create");
    setSelectedProduct(null);
    setFormData(null);
    setCreateStep(1);
    setNewUnits([]);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const showError = (message: string) => {
    setErrorMessage(message);
    setErrorPopup(true);
  };

  // Drawer primary button: NEXT on steps 1-2 of guided creation, CREATE / UPDATE otherwise.
  const handleDrawerSubmit = async () => {
    if (drawerMode !== "create") return handleSubmit();
    const fields = formData as any;
    if (createStep === 1) {
      if (!fields) return showError("Fill in the item details first");
      if (needsBaseUnit(fields) && !fields.unit_id) return showError("Select a base unit for quantity-tracked items");
      setCreateStep(needsBaseUnit(fields) && !fields.variantGroup ? 2 : 3);
      return;
    }
    if (createStep === 2) {
      const problem = validateNewProductUnits(newUnits, fields?.unit_id);
      if (problem) return showError(problem);
      setCreateStep(3);
      return;
    }
    return handleSubmit();
  };

  // ── Edit ──────────────────────────────────────────────────────────────────────
  const handleEditProduct = async (product: Product) => {
    try {
      await checkProductEditable(product.id);

      // Clicking Edit on ANY sibling of a portion/size group (not just the
      // base "Chicken Biryani" row) opens the same unified grid — fetch
      // every sibling via the variant-group-read endpoint and hand them to
      // ProductForm as __variantSiblings so it can pre-fill the grid keyed
      // by each row's real id (see productForm.tsx's edit-populate effect).
      let editTarget: any = product;
      const groupKey = (product as any).variant_group_key;
      if (groupKey) {
        try {
          const res = await getProductVariantGroup(groupKey);
          const siblings = (res.data?.data || []) as any[];
          if (siblings.length > 0) {
            const baseRow = siblings.find((s) => s.is_base_variant) || product;
            editTarget = { ...baseRow, __variantSiblings: siblings };
          }
        } catch (err) {
          console.error("Failed to load size group", err);
          // Fall back to editing just the clicked row as a plain single
          // item rather than blocking Edit entirely on a fetch hiccup.
        }
      }

      setDrawerMode("edit");
      setSelectedProduct(editTarget);
      setFormData(null);
      setFormKey((key) => key + 1);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  // ── Auto-open for edit when arriving with ?editItemId= (e.g. the pencil
  // icon on a POS product tile) -- waits for the product list to load, then
  // opens the same edit drawer a manual row-click would.
  useEffect(() => {
    const editItemId = searchParams.get("editItemId");
    if (!editItemId || autoEditHandledRef.current || products.length === 0) return;
    autoEditHandledRef.current = true;

    const match = products.find((product) => String(product.id) === editItemId);
    if (match) handleEditProduct(match);

    setSearchParams(
      (params) => {
        params.delete("editItemId");
        return params;
      },
      { replace: true },
    );
  }, [products, searchParams, setSearchParams]);

  // ── Delete ────────────────────────────────────────────────────────────────────
  const handleDeleteProduct = (product: Product) => {
    setProductToDelete(product);
    setDeletePopup(true);
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    try {
      await deleteProduct(productToDelete.id);
      setSuccessMessage("Product Deleted Successfully");
      setSuccessOpen(true);
      loadProducts();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    } finally {
      setDeletePopup(false);
      setProductToDelete(null);
    }
  };

  // ── Submit ────────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!formData || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const { variantGroup, ...sharedFields } = formData as any;
      let createdProductId: number | null = null;
      const needsBase = sharedFields.item_type !== "service" && !sharedFields.is_non_inventory && sharedFields.tracking_mode === "quantity";
      if (drawerMode === "create" && needsBase && !sharedFields.unit_id) {
        setErrorMessage("Select a base unit for quantity-tracked items");
        setErrorPopup(true);
        return;
      }
      if (variantGroup) {
        // Portion/Size grid: one atomic bulk request instead of N separate
        // create/update calls — see productForm.tsx's "Add Portions" grid
        // and the backend's create_product_variant_group /
        // update_product_variant_group (single-transaction, all-or-nothing).
        const payload = { ...sharedFields, base_unit_id: drawerMode === "create" && needsBase ? sharedFields.unit_id : undefined,
          variants: variantGroup.variants };
        if (drawerMode === "create") {
          await createProductVariantGroup(payload);
          setSuccessMessage("Size Group Created Successfully");
        } else {
          if (!variantGroup.variant_group_key) return;
          await updateProductVariantGroup(variantGroup.variant_group_key, payload);
          setSuccessMessage("Size Group Updated Successfully");
        }
      } else if (drawerMode === "create") {
        const units = needsBase && newUnits.length ? buildNewProductUnitsPayload(newUnits, unitsById) : undefined;
        const response = await createProduct({ ...sharedFields, base_unit_id: needsBase ? sharedFields.unit_id : null,
          ...(units ? { units } : {}) });
        createdProductId = Number(response.data?.data?.id) || null;
        setSuccessMessage(units ? "Product and its units created." : "Product created. Configure purchase and sales units below.");
        setNewUnits([]);
        setCreateStep(1);
      } else {
        if (!selectedProduct) return;
        await updateProduct(selectedProduct.id, formData);
        setSuccessMessage("Product Updated Successfully");
      }
      const refreshed = await loadProducts();
      const newProduct = createdProductId && refreshed?.find((item: Product) => item.id === createdProductId);
      if (newProduct) {
        setSelectedProduct(newProduct);
        setDrawerMode("edit");
        setFormData(null);
        setFormKey((key) => key + 1);
        setSuccessOpen(true);
        return;
      }
      setFormData(null);
      setSelectedProduct(null);
      setOpenDrawer(false);
      setSuccessOpen(true);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      setErrorMessage(typeof detail === "string" ? detail
        : Array.isArray(detail) ? detail.map((d: any) => d?.msg).filter(Boolean).join("; ") : "Something went wrong");
      setErrorPopup(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // ── Filter columns ────────────────────────────────────────────────────────────
  const filterColumns = productColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleExport = () => {
    exportTableToExcel(filterColumns, filteredData, "Items");
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="add_product" />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="add_product"
            onCreateClick={handleCreateProduct}
            onAction={(action) => {
              if (action === "export") handleExport();
              if (action === "import") setImportOpen(true);
            }}
          />
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
            selectOptionsByColumn={{
              category_name: categories.map((category) => ({
                value: category.name,
                label: category.name,
              })),
            }}
          />
          <div className="p-4">
            <NormalTable
              columns={productColumns.filter((c) => c.key !== "barcode" && c.key !== "barcode_source")}
              data={filteredData}
              pagination
              expandable
              renderExpanded={(row) => <ProductExpandedDetails product={row} />}
              actions={{ edit: true, delete: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditProduct(row);
                if (type === "delete") handleDeleteProduct(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      {/* ── Create / Edit Drawer ──────────────────────────────────────────────── */}
      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Item" : "Edit Item"}
        submitLabel={saving ? "SAVING…" : drawerMode === "create" ? (createStep < 3 ? "NEXT" : "CREATE") : "UPDATE"}
        onSubmit={handleDrawerSubmit}
      >
        {drawerMode === "create" && (
          <GuidedCreateSteps step={createStep} onBack={() => setCreateStep((step) => (
            step === 3 && !(needsBaseUnit(formData) && !(formData as any)?.variantGroup) ? 1 : Math.max(1, step - 1)))} />
        )}
        <div className={drawerMode === "create" && createStep !== 1 ? "hidden" : undefined}>
          <ProductForm
            key={`${drawerMode}-${selectedProduct?.id ?? "new"}-${formKey}`}
            mode={drawerMode}
            initialData={selectedProduct}
            setFormData={setFormData}
          />
        </div>
        {drawerMode === "create" && createStep === 2 && (
          <NewProductUnitsStep baseUnitId={(formData as any)?.unit_id} rows={newUnits} onChange={setNewUnits}
            disabled={saving} />
        )}
        {drawerMode === "create" && createStep === 3 && (
          <GuidedCreateReview fields={formData} unitRows={newUnits} unitsById={unitsById} />
        )}
        {drawerMode === "edit" && selectedProduct && <ProductUomConfigurator
          product={selectedProduct} onChanged={loadProducts} />}
      </RightDrawer>

      {/* ── Delete Confirm ────────────────────────────────────────────────────── */}
      <DeleteConfirmPopup
        open={deletePopup}
        title="Delete Product"
        message={`Are you sure you want to delete "${productToDelete?.name}"?`}
        onClose={() => {
          setDeletePopup(false);
          setProductToDelete(null);
        }}
        onConfirm={confirmDelete}
      />

      {/* ── Error Popup ───────────────────────────────────────────────────────── */}
      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
        successOpen={successOpen}
        successMessage={successMessage}
        onSuccessClose={() => setSuccessOpen(false)}
      />

      <ImportWizard
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="item"
        entityLabel="Item"
        onImported={loadProducts}
      />
    </Layout>
  );
}

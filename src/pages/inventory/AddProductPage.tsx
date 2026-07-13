import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import ProductForm from "../../components/creation/productForm";
import type { ProductFormPayload } from "../../components/creation/productForm";
import { productColumns } from "../../components/columns/productcolumn";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  checkProductEditable,
} from "../../services/creations/productService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import type { Product } from "../../types/creationTable";
import ModuleTabs from "../../components/common/ModuleTabs";

// ── Format raw product into table row with info array ─────────────────────────
const formatProduct = (p: any) => ({
  ...p,
  info: [
    { label: "Item Name", value: p.name ?? "-" },
    { label: "Item Code", value: p.code ?? "-" },
    { label: "Item Type", value: p.item_type?.toUpperCase() ?? "-" },
    { label: "Barcode", value: p.barcode ?? "-" },
    { label: "Local Name", value: p.local_name ?? "-" },
    { label: "Non-Inventory", value: p.is_non_inventory ? "Yes" : "No" },
    {
      label: "Sale Tax",
      value: p.sale_tax_id ? `Tax ID: ${p.sale_tax_id}` : "0 %",
    },
    {
      label: "Purchase Tax",
      value: p.purchase_tax_id ? `Tax ID: ${p.purchase_tax_id}` : "0 %",
    },
    { label: "Landing Cost", value: `${(p.purchase_cost ?? 0).toFixed(2)}` },
    {
      label: "Selling Rate (Exc Tax)",
      value: `${(p.selling_price_exc_tax ?? 0).toFixed(2)}`,
    },
    {
      label: "Selling Rate (Inc Tax)",
      value: `${(p.selling_price_inc_tax ?? 0).toFixed(2)}`,
    },
    { label: "Margin %", value: `${(p.margin_percent ?? 0).toFixed(2)} %` },
    { label: "Margin Amount", value: `${(p.margin_amount ?? 0).toFixed(2)}` },
    {
      label: "Min Selling Rate",
      value: `${(p.min_selling_rate ?? 0).toFixed(2)}`,
    },
    {
      label: "Max Selling Rate",
      value: `${(p.max_selling_rate ?? 0).toFixed(2)}`,
    },
    { label: "Min Stock Qty", value: `${p.min_stock_qty ?? 0}` },
    { label: "Max Stock Qty", value: `${p.max_stock_qty ?? 0}` },
    { label: "Reorder Level", value: `${p.reorder_level ?? 0}` },
    {
      label: "Created At",
      value: p.created_at ? new Date(p.created_at).toLocaleString() : "-",
    },
  ],
});

export default function AddProductPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormPayload | null>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [deletePopup, setDeletePopup] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const { filteredData, applyFilter } = useTableFilter(products);

  // ── Load ──────────────────────────────────────────────────────────────────────
  const loadProducts = async () => {
    try {
      const res = await getProducts();
      const formatted = (res.data.data || []).map(formatProduct);
      setProducts(formatted);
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
    setOpenDrawer(true);
  };

  // ── Edit ──────────────────────────────────────────────────────────────────────
  const handleEditProduct = async (product: Product) => {
    try {
      await checkProductEditable(product.id);
      setDrawerMode("edit");
      setSelectedProduct(product);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────────
  const handleDeleteProduct = (product: Product) => {
    setProductToDelete(product);
    setDeletePopup(true);
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    try {
      await deleteProduct(productToDelete.id);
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
    if (!formData) return;
    try {
      if (drawerMode === "create") {
        await createProduct(formData);
      } else {
        if (!selectedProduct) return;
        await updateProduct(selectedProduct.id, formData);
      }
      loadProducts();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  // ── Filter columns ────────────────────────────────────────────────────────────
  const filterColumns = productColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="add_product" />
        <ModuleTabs type="inventory" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="add_product"
            onCreateClick={handleCreateProduct}
          />
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
          />
          <div className="p-4">
            <NormalTable
              columns={productColumns}
              data={filteredData}
              pagination
              expandable
              actions={{ edit: true, print: true }}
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
        title={drawerMode === "create" ? "Create Product" : "Edit Product"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <ProductForm
          mode={drawerMode}
          initialData={selectedProduct}
          setFormData={setFormData}
        />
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
      />
    </Layout>
  );
}

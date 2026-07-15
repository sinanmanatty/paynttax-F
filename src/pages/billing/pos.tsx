import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";

import { Header } from "../../components/layout/Header";

import RightDrawer from "../../components/common/RightDrawer";
import ItemForm from "../../components/creation/productForm";

import POSHeader from "../../components/POS/POSHeader";
import ProductGrid from "../../components/POS/ProductGrid";
import POSSidebar from "../../components/POS/POSSidebar";

import {
  CustomerModal,
  EmployeeModal,
  HoldInvoiceModal,
  RecallHoldModal,
} from "../../components/POS/modals";

import POSPaymentPage from "../../components/payment/POSPaymentPage";

import { posProducts } from "../../data/POS/POSData";
import { getProducts } from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";

const normalizeText = (value: any) => String(value || "").trim().toLowerCase();

const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

const getCategoryName = (category: any) =>
  category?.name ??
  category?.category_name ??
  category?.label ??
  category?.title ??
  "";

const getCategoryId = (value: any) =>
  value?.category_id ?? value?.categoryId ?? value?.category?.id ?? null;

const isSameCategory = (left: any, right: any) =>
  normalizeText(left) === normalizeText(right);

const normalizeProduct = (product: any) => {
  const price =
    Number(
      product.price ??
        product.selling_price_inc_tax ??
        product.selling_price_exc_tax ??
        product.min_selling_rate ??
        product.max_selling_rate ??
        product.sales_price ??
        product.sale_price ??
        product.rate ??
        product.mrp ??
        product.purchase_cost ??
        0,
    ) || 0;

  return {
    ...product,
    id: product.id,
    name: product.name ?? product.product_name ?? product.item_name ?? "",
    product_name:
      product.product_name ?? product.name ?? product.item_name ?? "",
    product_code: product.product_code ?? product.code ?? "",
    price,
    category_id: getCategoryId(product),
    category:
      product.category_name ??
      product.categoryName ??
      product.category?.name ??
      product.category?.category_name ??
      product.category ??
      "",
    unit: product.unit_name ?? product.unit ?? "Nos",
    tax_pct:
      Number(product.tax_pct ?? product.tax_rate ?? product.vat ?? 0) || 0,
  };
};

export default function POS() {
  const navigate = useNavigate();

  const [openDrawer, setOpenDrawer] = useState(false);

  const [products, setProducts] = useState<any[]>(posProducts);
  const [masterCategories, setMasterCategories] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);

  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);

  const [showCustomer, setShowCustomer] = useState(false);
  const [showEmployee, setShowEmployee] = useState(false);

  const [showHoldInvoice, setShowHoldInvoice] = useState(false);
  const [showRecall, setShowRecall] = useState(false);

  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [showSalesInfo, setShowSalesInfo] = useState(false);

  const [salesInfo, setSalesInfo] = useState({
    date: "2026-07-06",
    series: "BL-SALE",
    employee: "Default",
    stockLocation: "IN Store",
    salesLedger: "SALE",
    pricelist: "Default",
    storeLocation: "INSTORE",
  });

  const [isFullscreen, setIsFullscreen] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  useEffect(() => {
    getProducts()
      .then((res) => {
        const raw = extractRows(res);

        const backendProducts = Array.isArray(raw)
          ? raw
              .map(normalizeProduct)
              .filter((product) => product.id && product.name)
          : [];

        if (backendProducts.length > 0) {
          setProducts(backendProducts);
        }
      })
      .catch(() => {
        setProducts(posProducts.map(normalizeProduct));
      });
  }, []);

  useEffect(() => {
    getCategories()
      .then((res) => {
        const raw = extractRows(res);

        setMasterCategories(Array.isArray(raw) ? raw : []);
      })
      .catch(() => {
        setMasterCategories([]);
      });
  }, []);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();

    masterCategories.forEach((category: any) => {
      const id = category?.id ?? category?.category_id;
      const name = getCategoryName(category);

      if (id !== null && id !== undefined && name) {
        map.set(String(id), name);
      }
    });

    return map;
  }, [masterCategories]);

  const productsForPos = useMemo(() => {
    return products.map((product: any) => {
      const normalizedProduct = normalizeProduct(product);
      const categoryId = getCategoryId(normalizedProduct);

      const categoryFromId =
        categoryId !== null && categoryId !== undefined
          ? categoryNameById.get(String(categoryId))
          : "";

      return {
        ...normalizedProduct,
        category: categoryFromId || normalizedProduct.category || "General",
      };
    });
  }, [products, categoryNameById]);

  const searchedProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return productsForPos;

    return productsForPos.filter((product: any) => {
      const name = String(product.name || product.product_name || "");
      const code = String(product.product_code || "");
      const category = String(product.category || "");

      return [name, code, category].some((value) =>
        value.toLowerCase().includes(term),
      );
    });
  }, [productsForPos, search]);

  const categoryOptions = useMemo(() => {
    const countMap = new Map<string, number>();
    const labelMap = new Map<string, string>();

    searchedProducts.forEach((product: any) => {
      const categoryName = product.category || "General";
      const key = normalizeText(categoryName);

      countMap.set(key, (countMap.get(key) || 0) + 1);
      labelMap.set(key, categoryName);
    });

    masterCategories.forEach((category: any) => {
      const categoryName = getCategoryName(category);

      if (!categoryName) return;

      const key = normalizeText(categoryName);

      if (!labelMap.has(key)) {
        labelMap.set(key, categoryName);
      }

      if (!countMap.has(key)) {
        countMap.set(key, 0);
      }
    });

    const categories = Array.from(labelMap.entries())
      .map(([key, name]) => ({
        name,
        count: countMap.get(key) || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const generalIndex = categories.findIndex((category) =>
      isSameCategory(category.name, "General"),
    );

    if (generalIndex > 0) {
      const [general] = categories.splice(generalIndex, 1);
      categories.unshift(general);
    }

    return categories;
  }, [searchedProducts, masterCategories]);

  const categories = useMemo(
    () => categoryOptions.map((category) => category.name),
    [categoryOptions],
  );

  const filteredProducts = useMemo(() => {
    if (!selectedCategory) return searchedProducts;

    return searchedProducts.filter((product: any) =>
      isSameCategory(product.category, selectedCategory),
    );
  }, [searchedProducts, selectedCategory]);

  useEffect(() => {
    if (!selectedCategory) return;

    const selectedStillExists = categoryOptions.some((category) =>
      isSameCategory(category.name, selectedCategory),
    );

    if (!selectedStillExists) {
      setSelectedCategory("");
    }
  }, [categoryOptions, selectedCategory]);

  const addToCart = (product: any) => {
    const exist = cart.find((item) => item.id === product.id);

    if (exist) {
      setCart(
        cart.map((item) =>
          item.id === product.id
            ? {
                ...item,
                qty: item.qty + 1,
              }
            : item,
        ),
      );

      return;
    }

    setCart([
      ...cart,
      {
        ...product,
        qty: 1,
      },
    ]);
  };

  const updateQty = (id: number, type: string) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id
            ? {
                ...item,
                qty: type === "inc" ? item.qty + 1 : item.qty - 1,
              }
            : item,
        )
        .filter((item) => item.qty > 0),
    );
  };

  const grandTotal = cart.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
    0,
  );

  const handleKotClick = () => {
    navigate("/billing/kot/new", {
      state: {
        source: "pos",
        customer: selectedCustomer,
        employee: selectedEmployee,
        salesInfo,
        cart: cart.map((item) => ({
          product_id: item.id,
          product_name: item.product_name || item.name,
          product_code: item.product_code || "",
          qty: Number(item.qty || 0),
          unit: item.unit || "Nos",
          rate: Number(item.price || 0),
          tax_pct: Number(item.tax_pct || 0),
        })),
      },
    });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (error) {
      console.log(error);
    }
  };

  if (showPaymentPage) {
    return (
      <POSPaymentPage
        total={grandTotal}
        customerName={selectedCustomer?.name || "Cash Sale"}
        onBack={() => setShowPaymentPage(false)}
      />
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-gray-100">
      <Header />

      <div className="flex h-[calc(100vh-64px)]">
        <main className="flex min-w-0 flex-1 flex-col p-2">
          <POSHeader
            onAddItem={() => setOpenDrawer(true)}
            onFullscreen={toggleFullscreen}
            isFullscreen={isFullscreen}
            search={search}
            setSearch={setSearch}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            categories={categories}
          />

          <div className="min-h-0 flex-1 overflow-y-auto">
            <ProductGrid products={filteredProducts} addToCart={addToCart} />
          </div>
        </main>

        <CategorySection
          search={search}
          categoryOptions={categoryOptions}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          totalCount={searchedProducts.length}
          filteredCount={filteredProducts.length}
        />

        <POSSidebar
          cart={cart}
          total={grandTotal}
          updateQty={updateQty}
          selectedCustomer={selectedCustomer}
          selectedEmployee={selectedEmployee}
          onCustomerClick={() => setShowCustomer(true)}
          onEmployeeClick={() => setShowEmployee(true)}
          onMoreInfoClick={() => setShowSalesInfo(true)}
          onHoldClick={() => setShowHoldInvoice(true)}
          onRecallClick={() => setShowRecall(true)}
          onPayClick={() => setShowPaymentPage(true)}
          onKotClick={handleKotClick}
        />
      </div>

      <MoreSalesInfoModal
        open={showSalesInfo}
        value={salesInfo}
        onChange={setSalesInfo}
        onClose={() => setShowSalesInfo(false)}
      />

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Item"
      >
        <ItemForm />
      </RightDrawer>

      <CustomerModal
        open={showCustomer}
        onClose={() => setShowCustomer(false)}
        onSelect={setSelectedCustomer}
        onNewCustomer={() => alert("Open new customer form")}
      />

      <EmployeeModal
        open={showEmployee}
        onClose={() => setShowEmployee(false)}
        onSelect={setSelectedEmployee}
      />

      <HoldInvoiceModal
        open={showHoldInvoice}
        onClose={() => setShowHoldInvoice(false)}
        onDone={(description) => {
          console.log("Hold Saved:", description);
          setShowHoldInvoice(false);
        }}
      />

      <RecallHoldModal
        open={showRecall}
        onClose={() => setShowRecall(false)}
        onRecall={(item) => {
          console.log("Recalled:", item);
          setShowRecall(false);
        }}
        onDelete={(item) => console.log("Deleted:", item)}
      />
    </div>
  );
}

function CategorySection({
  search,
  categoryOptions,
  selectedCategory,
  onSelectCategory,
  totalCount,
  filteredCount,
}: {
  search: string;
  categoryOptions: { name: string; count: number }[];
  selectedCategory: string;
  onSelectCategory: (value: string) => void;
  totalCount: number;
  filteredCount: number;
}) {
  return (
    <aside className="hidden h-full w-[230px] shrink-0 border-l border-r border-slate-200 bg-white p-3 xl:block">
      <div className="mb-3 rounded-xl bg-[#24395d] px-4 py-3 text-white">
        <h2 className="text-sm font-bold">Categories</h2>

        <p className="mt-1 text-xs text-white/70">
          {selectedCategory ? filteredCount : totalCount} items shown
        </p>

        {search.trim() && (
          <p className="mt-1 truncate text-[11px] text-white/60">
            Search: {search}
          </p>
        )}
      </div>

      <div className="space-y-2 overflow-y-auto pb-3">
        <button
          type="button"
          onClick={() => onSelectCategory("")}
          className={`flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-left text-sm font-semibold transition ${
            selectedCategory === ""
              ? "border-[#820911] bg-[#820911] text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-[#820911] hover:text-[#820911]"
          }`}
        >
          <span>All Items</span>

          <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">
            {totalCount}
          </span>
        </button>

        {categoryOptions.map((category) => (
          <button
            key={category.name}
            type="button"
            onClick={() => onSelectCategory(category.name)}
            className={`flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-left text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.name)
                ? "border-[#820911] bg-[#820911] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#820911] hover:text-[#820911]"
            }`}
          >
            <span className="truncate">{category.name}</span>

            <span className="ml-2 rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {category.count}
            </span>
          </button>
        ))}

        {categoryOptions.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">
            No categories found
          </div>
        )}
      </div>
    </aside>
  );
}

type SalesInfo = {
  date: string;
  series: string;
  employee: string;
  stockLocation: string;
  salesLedger: string;
  pricelist: string;
  storeLocation: string;
};

function MoreSalesInfoModal({
  open,
  value,
  onChange,
  onClose,
}: {
  open: boolean;
  value: SalesInfo;
  onChange: (value: SalesInfo) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const update = (key: keyof SalesInfo, nextValue: string) => {
    onChange({ ...value, [key]: nextValue });
  };

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-black/30 backdrop-blur-sm">
      <aside className="flex h-full w-full max-w-[470px] flex-col bg-white shadow-xl">
        <header className="flex items-center justify-between bg-[#24395d] px-4 py-3 text-white">
          <h2 className="text-sm font-semibold">More Sales Info</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-white/10"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          <InfoInput
            label="Date"
            type="date"
            value={value.date}
            onChange={(nextValue) => update("date", nextValue)}
          />

          <InfoSelect
            label="SERIES"
            value={value.series}
            options={["BL-SALE", "SALE", "POS"]}
            onChange={(nextValue) => update("series", nextValue)}
          />

          <InfoSelect
            label="Employee"
            value={value.employee}
            options={["Default"]}
            onChange={(nextValue) => update("employee", nextValue)}
          />

          <InfoSelect
            label="Stock Location"
            value={value.stockLocation}
            options={["IN Store", "Main Store"]}
            onChange={(nextValue) => update("stockLocation", nextValue)}
          />

          <InfoSelect
            label="Sales Ledger"
            value={value.salesLedger}
            options={["SALE", "CASH SALE"]}
            onChange={(nextValue) => update("salesLedger", nextValue)}
          />

          <InfoSelect
            label="Pricelist"
            value={value.pricelist}
            options={["Default"]}
            onChange={(nextValue) => update("pricelist", nextValue)}
          />

          <InfoSelect
            label="Store Location"
            value={value.storeLocation}
            options={["INSTORE", "MAIN"]}
            onChange={(nextValue) => update("storeLocation", nextValue)}
          />
        </div>

        <footer className="flex gap-3 bg-[#24395d] p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-md bg-[#087ec4] py-2 text-sm font-semibold text-white transition hover:bg-[#056ca9]"
          >
            Done
          </button>
        </footer>
      </aside>
    </div>
  );
}

function InfoInput({
  label,
  type = "text",
  value,
  onChange,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#263955]">
        {label}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input"
      />
    </label>
  );
}

function InfoSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#263955]">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input bg-white"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Home,
  LayoutGrid,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
} from "lucide-react";

import RightDrawer from "../../components/common/RightDrawer";
import ItemForm from "../../components/creation/productForm";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import EmployeeCreationDrawer from "../../components/POS/EmployeeCreationDrawer";

import POSHeader from "../../components/POS/POSHeader";
import ProductGrid from "../../components/POS/ProductGrid";
import POSSidebar from "../../components/POS/POSSidebar";
import CommonModal from "../../components/POS/CommonModal";

import {
  CustomerModal,
  EmployeeModal,
  HoldInvoiceModal,
  RecallHoldModal,
} from "../../components/POS/modals";
import type { HoldItem } from "../../components/POS/RecallHoldModal";

import POSPaymentPage from "../../components/payment/POSPaymentPage";

import { getProducts } from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllCustomers } from "../../services/creations/customerService";

const normalizeText = (value: any) => String(value || "").trim().toLowerCase();
const POS_HOLDS_STORAGE_KEY = "paynttax_pos_holds";
const todayISO = () => new Date().toISOString().slice(0, 10);
const round4 = (value: number) => Math.round((value + Number.EPSILON) * 10000) / 10000;
const lineNetAmount = (item: any) => {
  const amount = Number(item.price || 0) * Number(item.qty || 0);
  const discountAmount = amount * (Number(item.discount_pct || 0) / 100);
  return round4(amount - discountAmount);
};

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
        product.selling_price_exc_tax ??
        product.selling_price_inc_tax ??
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
      Number(product.sale_tax_percent ?? product.tax_pct ?? product.tax_rate ?? product.vat ?? 0) || 0,
  };
};

export default function POS() {
  const navigate = useNavigate();

  const [openDrawer, setOpenDrawer] = useState(false);

  const [products, setProducts] = useState<any[]>([]);
  const [masterCategories, setMasterCategories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [heldInvoices, setHeldInvoices] = useState<HoldItem[]>([]);
  const [cartUndoStack, setCartUndoStack] = useState<any[][]>([]);
  const [cartRedoStack, setCartRedoStack] = useState<any[][]>([]);

  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);

  const [showCustomer, setShowCustomer] = useState(false);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [showEmployee, setShowEmployee] = useState(false);
  const [showNewEmployee, setShowNewEmployee] = useState(false);

  const [showHoldInvoice, setShowHoldInvoice] = useState(false);
  const [showRecall, setShowRecall] = useState(false);
  const [editingCartItem, setEditingCartItem] = useState<any | null>(null);

  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [showSalesInfo, setShowSalesInfo] = useState(false);

  const [salesInfo, setSalesInfo] = useState({
    date: todayISO(),
    series: "BL-SALE",
    employee: "Default",
    stockLocation: "IN Store",
    salesLedger: "SALE",
    pricelist: "Default",
    storeLocation: "INSTORE",
  });

  const [isFullscreen, setIsFullscreen] = useState(false);

  const [search, setSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [gridLayout, setGridLayout] = useState<"compact" | "normal" | "large">("normal");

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
        setProducts([]);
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

  const loadEmployees = async () => {
    try {
      const res = await getEmployees();
      const raw = extractRows(res);
      const employeeRows = Array.isArray(raw)
        ? raw
            .map((employee: any) => ({
              ...employee,
              id: employee.id,
              name:
                employee.name ??
                employee.employee_name ??
                employee.ledger_name ??
                `Employee #${employee.id}`,
            }))
            .filter((employee) => employee.id && employee.name)
        : [];

      setEmployees(employeeRows);
    } catch {
      setEmployees([]);
    }
  };

  const loadCustomers = async () => {
    try {
      const res = await getAllCustomers({ direct_only: false });
      const raw = extractRows(res);
      const customerRows = Array.isArray(raw)
        ? raw
            .map((customer: any) => ({
              ...customer,
              id: customer.id,
              name:
                customer.name ??
                customer.customer_name ??
                customer.ledger_name ??
                `Customer #${customer.id}`,
              code: customer.code ?? customer.customer_code ?? customer.ledger_code ?? "",
            }))
            .filter((customer) => customer.id && customer.name)
        : [];

      setCustomers([
        { id: 0, name: "Cash Sale", code: "CashSale" },
        ...customerRows,
      ]);
    } catch {
      setCustomers([{ id: 0, name: "Cash Sale", code: "CashSale" }]);
    }
  };

  useEffect(() => {
    loadEmployees();
    loadCustomers();
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(POS_HOLDS_STORAGE_KEY);
      setHeldInvoices(saved ? JSON.parse(saved) : []);
    } catch {
      setHeldInvoices([]);
    }
  }, []);

  const persistHeldInvoices = (nextHolds: HoldItem[]) => {
    try {
      window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, JSON.stringify(nextHolds));
      setHeldInvoices(nextHolds);
      return true;
    } catch {
      return false;
    }
  };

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

    return categories;
  }, [searchedProducts, masterCategories]);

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

  const commitCartChange = (nextCart: any[]) => {
    setCartUndoStack((prev) => [...prev, cart]);
    setCartRedoStack([]);
    setCart(nextCart);
  };

  const undoCartChange = () => {
    setCartUndoStack((prev) => {
      if (prev.length === 0) return prev;

      const previousCart = prev[prev.length - 1];
      setCartRedoStack((redoPrev) => [...redoPrev, cart]);
      setCart(previousCart);

      return prev.slice(0, -1);
    });
  };

  const redoCartChange = () => {
    setCartRedoStack((prev) => {
      if (prev.length === 0) return prev;

      const nextCart = prev[prev.length - 1];
      setCartUndoStack((undoPrev) => [...undoPrev, cart]);
      setCart(nextCart);

      return prev.slice(0, -1);
    });
  };

  const resetCart = () => {
    if (cart.length === 0) return;
    commitCartChange([]);
  };

  const addToCart = (product: any) => {
    const exist = cart.find((item) => item.id === product.id);

    if (exist) {
      commitCartChange(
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

    commitCartChange([
      ...cart,
      {
        ...product,
        qty: 1,
      },
    ]);
  };

  const updateQty = (id: number, type: string) => {
    const nextCart = cart
      .map((item) =>
        item.id === id
          ? {
              ...item,
              qty:
                type === "remove"
                  ? 0
                  : type === "inc"
                    ? item.qty + 1
                    : item.qty - 1,
            }
          : item,
      )
      .filter((item) => item.qty > 0);

    commitCartChange(nextCart);
  };

  const updateCartItem = (updatedItem: any) => {
    commitCartChange(
      cart.map((item) =>
        item.id === updatedItem.id
          ? {
              ...item,
              ...updatedItem,
              price: Number(updatedItem.price || 0),
              qty: Number(updatedItem.qty || 0),
              discount_pct: Number(updatedItem.discount_pct || 0),
              unit: updatedItem.unit || item.unit || "Nos",
              specification: updatedItem.specification || "",
            }
          : item,
      ).filter((item) => Number(item.qty || 0) > 0),
    );
    setEditingCartItem(null);
  };

  const grandTotal = round4(
    cart.reduce((sum, item) => {
      const net = lineNetAmount(item);
      const taxAmount = net * (Number(item.tax_pct || 0) / 100);
      return sum + net + taxAmount;
    }, 0),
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
          discount_pct: Number(item.discount_pct || 0),
          tax_pct: Number(item.tax_pct || 0),
          specification: item.specification || "",
        })),
      },
    });
  };

  const handleHoldInvoice = (description: string) => {
    if (cart.length === 0) {
      setShowHoldInvoice(false);
      return;
    }

    const heldInvoice: HoldItem = {
      id: `${Date.now()}`,
      invoiceNo: heldInvoices.length + 1,
      customerName: selectedCustomer?.name || "Cash Sale",
      description: description.trim() || selectedCustomer?.name || "Cash Sale",
      heldAt: new Date().toISOString(),
      total: grandTotal,
      cart,
      customer: selectedCustomer,
      employee: selectedEmployee,
      salesInfo,
    };

    if (!persistHeldInvoices([heldInvoice, ...heldInvoices])) {
      alert("Could not hold this invoice. Please try again or complete the sale.");
      setShowHoldInvoice(false);
      return;
    }
    setCartUndoStack([]);
    setCartRedoStack([]);
    setCart([]);
    setShowHoldInvoice(false);
  };

  const handleRecallHold = (hold: HoldItem) => {
    const productIds = new Set(productsForPos.map((product: any) => Number(product.id)));
    const missingItems = (hold.cart || []).filter(
      (item: any) => item.id && !productIds.has(Number(item.id)),
    );

    if (missingItems.length > 0) {
      alert("This held invoice contains an item that no longer exists. Please delete the hold and create it again.");
      return;
    }

    setCart(hold.cart || []);
    setSelectedCustomer(hold.customer || null);
    setSelectedEmployee(hold.employee || null);
    if (hold.salesInfo) setSalesInfo(hold.salesInfo);
    setCartUndoStack([]);
    setCartRedoStack([]);
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
    setShowRecall(false);
  };

  const handleDeleteHold = (hold: HoldItem) => {
    persistHeldInvoices(heldInvoices.filter((item) => item.id !== hold.id));
  };

  const handleSelectEmployee = (employee: any | null) => {
    setSelectedEmployee(employee);
    setSalesInfo((prev) => ({
      ...prev,
      employee: employee?.name || employee?.employee_name || "Default",
    }));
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
        customer={selectedCustomer}
        employee={selectedEmployee}
        salesInfo={salesInfo}
        cart={cart}
        onBack={() => setShowPaymentPage(false)}
        onSaved={() => {
          setCart([]);
          setCartUndoStack([]);
          setCartRedoStack([]);
          setShowPaymentPage(false);
        }}
      />
    );
  }

  return (
    // This screen's layout (fixed pixel widths, a top-left scale transform,
    // and absolute-positioned popovers) predates i18n and assumes LTR math
    // throughout. Mirroring it for RTL breaks the positioning, so it's kept
    // pinned to LTR structurally — the visible text still translates via
    // the language dictionary regardless of this.
    <div dir="ltr" className="h-screen overflow-hidden bg-[#f1f4f8]" style={{ textAlign: "left" }}>
      <div
        className="flex"
        style={{
          height: "125vh",
          transform: "scale(0.8)",
          transformOrigin: "top left",
          width: "125vw",
        }}
      >
        <POSActionRail
          onHome={() => navigate("/dashboard")}
          onPrevious={undoCartChange}
          onNext={redoCartChange}
          canPrevious={cartUndoStack.length > 0}
          canNext={cartRedoStack.length > 0}
          onResetCart={resetCart}
          onFullscreen={toggleFullscreen}
          isFullscreen={isFullscreen}
          onReload={() => window.location.reload()}
          onSalesReport={() => navigate("/report/sales-report")}
          onSalesReturnReport={() => navigate("/report/sales-return-report")}
          gridLayout={gridLayout}
          onSelectLayout={setGridLayout}
        />

        <main className="flex min-w-0 flex-1 flex-col p-2">
          <POSHeader
            onAddItem={() => setOpenDrawer(true)}
            search={search}
            setSearch={setSearch}
          />

          <div className="min-h-0 flex-1 overflow-y-auto px-0 py-4">
            <ProductGrid
              products={filteredProducts}
              addToCart={addToCart}
              layout={gridLayout}
            />
          </div>
        </main>

        <CategorySection
          categorySearch={categorySearch}
          setCategorySearch={setCategorySearch}
          categoryOptions={categoryOptions}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          totalCount={searchedProducts.length}
        />

        <POSSidebar
          cart={cart}
          total={grandTotal}
          updateQty={updateQty}
          onEditItem={setEditingCartItem}
          selectedCustomer={selectedCustomer}
          selectedEmployee={selectedEmployee}
          onCustomerClick={() => setShowCustomer(true)}
          onEmployeeClick={() => setShowEmployee(true)}
          onMoreInfoClick={() => setShowSalesInfo(true)}
          onHoldClick={() => setShowHoldInvoice(true)}
          onRecallClick={() => setShowRecall(true)}
          recallCount={heldInvoices.length}
          onPayClick={() => setShowPaymentPage(true)}
          onKotClick={handleKotClick}
        />
      </div>

      <MoreSalesInfoModal
        open={showSalesInfo}
        value={salesInfo}
        onChange={setSalesInfo}
        onClose={() => setShowSalesInfo(false)}
        employees={employees}
        selectedEmployee={selectedEmployee}
        onEmployeeSelect={handleSelectEmployee}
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
        customers={customers}
        onNewCustomer={() => {
          setShowCustomer(false);
          setShowNewCustomer(true);
        }}
      />

      <CustomerCreationDrawer
        open={showNewCustomer}
        onClose={() => setShowNewCustomer(false)}
        onCreated={(customer) => {
          setSelectedCustomer(customer);
          setShowNewCustomer(false);
          loadCustomers();
        }}
      />

      <EmployeeModal
        open={showEmployee}
        onClose={() => setShowEmployee(false)}
        onSelect={handleSelectEmployee}
        employees={employees}
        onNewEmployee={() => {
          setShowEmployee(false);
          setShowNewEmployee(true);
        }}
      />

      <EmployeeCreationDrawer
        open={showNewEmployee}
        onClose={() => setShowNewEmployee(false)}
        onCreated={(employee) => {
          handleSelectEmployee(employee);
          setShowNewEmployee(false);
          loadEmployees();
        }}
      />

      <HoldInvoiceModal
        open={showHoldInvoice}
        onClose={() => setShowHoldInvoice(false)}
        onDone={handleHoldInvoice}
      />

      <RecallHoldModal
        open={showRecall}
        onClose={() => setShowRecall(false)}
        holds={heldInvoices}
        onRecall={handleRecallHold}
        onDelete={handleDeleteHold}
      />

      <CartItemEditModal
        item={editingCartItem}
        onClose={() => setEditingCartItem(null)}
        onDone={updateCartItem}
      />
    </div>
  );
}

function CartItemEditModal({
  item,
  onClose,
  onDone,
}: {
  item: any | null;
  onClose: () => void;
  onDone: (item: any) => void;
}) {
  const [form, setForm] = useState({
    price: "0",
    qty: "1",
    unit: "Nos",
    discountPct: "0",
    discountAmount: "0.00",
    specification: "",
  });

  useEffect(() => {
    if (!item) return;
    const price = Number(item.price || item.rate || 0);
    const qty = Number(item.qty || 0);
    const discountPct = Number(item.discount_pct || 0);
    const amount = price * qty;

    setForm({
      price: String(price),
      qty: String(qty),
      unit: item.unit || "Nos",
      discountPct: String(discountPct),
      discountAmount: ((amount * discountPct) / 100).toFixed(2),
      specification: item.specification || "",
    });
  }, [item]);

  const amount = Number(form.price || 0) * Number(form.qty || 0);

  const updateDiscountPct = (value: string) => {
    const pct = Number(value || 0);
    setForm((prev) => ({
      ...prev,
      discountPct: value,
      discountAmount: ((amount * pct) / 100).toFixed(2),
    }));
  };

  const updateDiscountAmount = (value: string) => {
    const discountAmount = Number(value || 0);
    const pct = amount > 0 ? (discountAmount / amount) * 100 : 0;
    setForm((prev) => ({
      ...prev,
      discountAmount: value,
      discountPct: pct.toFixed(2),
    }));
  };

  const handleDone = () => {
    if (!item) return;
    onDone({
      ...item,
      price: Number(form.price || 0),
      qty: Number(form.qty || 0),
      unit: form.unit || "Nos",
      discount_pct: Number(form.discountPct || 0),
      specification: form.specification,
    });
  };

  const fieldCls =
    "h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
  const labelCls = "text-xs font-semibold text-[#081b3f]";

  return (
    <CommonModal open={Boolean(item)} onClose={onClose} title="Edit" width="max-w-md">
      <div className="space-y-3">
        <label className="block space-y-2">
          <span className={labelCls}>Rate (Exc Rate)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))}
            className={fieldCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-2">
            <span className={labelCls}>Quantity</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.qty}
              onChange={(event) => setForm((prev) => ({ ...prev, qty: event.target.value }))}
              className={fieldCls}
            />
          </label>

          <label className="block space-y-2">
            <span className={labelCls}>Unit</span>
            <select
              value={form.unit}
              onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value }))}
              className={fieldCls}
            >
              {[form.unit, "Nos", "Pcs", "Kg", "Ltr", "Cm", "Sq.Cm"]
                .filter(Boolean)
                .filter((unit, index, units) => units.indexOf(unit) === index)
                .map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Percentage</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.discountPct}
            onChange={(event) => updateDiscountPct(event.target.value)}
            className={fieldCls}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Amount</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.discountAmount}
            onChange={(event) => updateDiscountAmount(event.target.value)}
            className={fieldCls}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Specification</span>
          <textarea
            value={form.specification}
            onChange={(event) => setForm((prev) => ({ ...prev, specification: event.target.value }))}
            placeholder="Specification"
            className={`${fieldCls} min-h-14 resize-none py-2`}
          />
        </label>
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-md bg-red-500 px-5 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-9 rounded-md bg-[#0146AD] px-7 text-sm font-bold text-white transition hover:bg-[#003f98]"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}

function POSActionRail({
  onHome,
  onPrevious,
  onNext,
  canPrevious,
  canNext,
  onResetCart,
  onFullscreen,
  isFullscreen,
  onReload,
  onSalesReport,
  onSalesReturnReport,
  gridLayout,
  onSelectLayout,
}: {
  onHome: () => void;
  onPrevious: () => void;
  onNext: () => void;
  canPrevious: boolean;
  canNext: boolean;
  onResetCart: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  onReload: () => void;
  onSalesReport: () => void;
  onSalesReturnReport: () => void;
  gridLayout: "compact" | "normal" | "large";
  onSelectLayout: (layout: "compact" | "normal" | "large") => void;
}) {
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);

  const actions = [
    { label: "Home", icon: Home, onClick: onHome },
    { label: "Previous", icon: ChevronLeft, onClick: onPrevious, disabled: !canPrevious },
    { label: "Next", icon: ChevronRight, onClick: onNext, disabled: !canNext },
    { label: "Reset Cart", icon: SlashedCartIcon, onClick: onResetCart },
    {
      label: isFullscreen ? "Exit Fullscreen" : "Fullscreen",
      icon: isFullscreen ? Minimize2 : Maximize2,
      onClick: onFullscreen,
    },
    { label: "Reload", icon: RotateCw, onClick: onReload },
    { label: "Sales Report", icon: BarChart3, onClick: onSalesReport },
    { label: "Sales Return Report", icon: ArrowLeft, onClick: onSalesReturnReport },
    { label: "Select Layout", icon: LayoutGrid, onClick: () => setLayoutOpen((open) => !open) },
  ];

  return (
    <aside className="flex h-full w-[72px] shrink-0 flex-col items-center border-r border-slate-200 bg-white py-[10px]">
      <div className="relative flex flex-1 flex-col items-center gap-[34px]">
        {actions.map(({ label, icon: Icon, onClick, disabled }) => (
          <div key={label} className="relative">
            <button
              type="button"
              onClick={disabled ? undefined : onClick}
              onMouseEnter={() => setHoveredAction(label)}
              onMouseLeave={() => setHoveredAction((current) => (current === label ? null : current))}
              onFocus={() => setHoveredAction(label)}
              onBlur={() => setHoveredAction((current) => (current === label ? null : current))}
              disabled={disabled}
              aria-label={label}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#0146AD]"
            >
              <Icon size={23} strokeWidth={3} />
            </button>
            {hoveredAction === label && (
              <div className="pointer-events-none absolute left-[46px] top-1/2 z-[70] -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-100 shadow-lg">
                {label}
              </div>
            )}
          </div>
        ))}

        {layoutOpen && (
          <div className="absolute bottom-0 left-[54px] z-50 w-[236px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_16px_38px_rgba(15,23,42,0.22)]">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-bold text-[#081b3f]">Select Layout</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                Change product grid size
              </p>
            </div>

            <div className="space-y-1 p-2">
            {[
              { key: "compact", label: "Compact Grid", hint: "More items" },
              { key: "normal", label: "Normal Grid", hint: "Default" },
              { key: "large", label: "Large Grid", hint: "Bigger cards" },
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => {
                  onSelectLayout(option.key as "compact" | "normal" | "large");
                  setLayoutOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition hover:bg-slate-50 ${
                  gridLayout === option.key
                    ? "bg-blue-50 text-[#0146AD]"
                    : "text-[#081b3f]"
                }`}
              >
                <LayoutPreviewIcon
                  variant={option.key as "compact" | "normal" | "large"}
                  active={gridLayout === option.key}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{option.label}</span>
                  <span className="block text-[11px] font-medium text-slate-400">
                    {option.hint}
                  </span>
                </span>
                {gridLayout === option.key && (
                  <span className="rounded-full bg-[#0146AD] px-2 py-0.5 text-[10px] font-bold text-white">
                    ON
                  </span>
                )}
              </button>
            ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function LayoutPreviewIcon({
  variant,
  active,
}: {
  variant: "compact" | "normal" | "large";
  active: boolean;
}) {
  const cells = {
    compact: 9,
    normal: 6,
    large: 4,
  }[variant];

  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-md border ${
        active
          ? "border-[#0146AD] bg-white text-[#0146AD]"
          : "border-slate-200 bg-slate-50 text-slate-400"
      }`}
    >
      <span
        className={`grid gap-0.5 ${
          variant === "large" ? "grid-cols-2" : "grid-cols-3"
        }`}
      >
        {Array.from({ length: cells }).map((_, index) => (
          <span
            key={index}
            className="block h-1.5 w-1.5 rounded-[1px] bg-current"
          />
        ))}
      </span>
    </span>
  );
}

function SlashedCartIcon({
  size = 29,
  strokeWidth = 3,
}: {
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 3l18 18M3.8 6h2.6l2.1 9.2h8.3c.9 0 1.7-.6 2-1.4l1.1-3.5H8.1M9.2 19.2h.1M17.2 19.2h.1"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CategorySection({
  categorySearch,
  setCategorySearch,
  categoryOptions,
  selectedCategory,
  onSelectCategory,
  totalCount,
}: {
  categorySearch: string;
  setCategorySearch: (value: string) => void;
  categoryOptions: { name: string; count: number }[];
  selectedCategory: string;
  onSelectCategory: (value: string) => void;
  totalCount: number;
}) {
  const term = categorySearch.trim().toLowerCase();
  const visibleCategories = categoryOptions.filter((category) =>
    category.name.toLowerCase().includes(term),
  );

  return (
    <aside className="h-full w-[255px] shrink-0 border-l border-r border-slate-200 bg-white p-3">
      <h2 className="mb-3 text-base font-bold text-[#081b3f]">Categories</h2>

      <div className="relative mb-3">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m21 21-4.35-4.35M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
        <input
          value={categorySearch}
          onChange={(event) => setCategorySearch(event.target.value)}
          placeholder="Search category..."
          className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
        />
      </div>

      <div className="space-y-2 overflow-y-auto pb-3">
        {!term && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              selectedCategory === ""
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
            }`}
          >
            <span>All Items</span>

            <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {totalCount}
            </span>
          </button>
        )}

        {visibleCategories.map((category) => (
          <button
            key={category.name}
            type="button"
            onClick={() => onSelectCategory(category.name)}
            className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition ${
              isSameCategory(selectedCategory, category.name)
                ? "border-[#0146AD] bg-[#0146AD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
            }`}
          >
            <span className="truncate">{category.name}</span>

            <span className="ml-2 rounded-full bg-black/10 px-2 py-0.5 text-xs">
              {category.count}
            </span>
          </button>
        ))}

        {visibleCategories.length === 0 && (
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
  employees,
  selectedEmployee,
  onEmployeeSelect,
}: {
  open: boolean;
  value: SalesInfo;
  onChange: (value: SalesInfo) => void;
  onClose: () => void;
  employees: any[];
  selectedEmployee: any;
  onEmployeeSelect: (employee: any | null) => void;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const update = (key: keyof SalesInfo, nextValue: string) => {
    onChange({ ...value, [key]: nextValue });
  };

  const employeeOptions = [
    "Default",
    ...employees.map((employee) => employee.name || employee.employee_name).filter(Boolean),
  ];

  const updateEmployee = (nextValue: string) => {
    if (nextValue === "Default") {
      onEmployeeSelect(null);
      onChange({ ...value, employee: "Default" });
      return;
    }

    const employee = employees.find(
      (item) => (item.name || item.employee_name) === nextValue,
    );

    onEmployeeSelect(employee || null);
    onChange({ ...value, employee: nextValue });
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
            value={selectedEmployee?.name || selectedEmployee?.employee_name || value.employee}
            options={employeeOptions}
            onChange={updateEmployee}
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
            label="Stock Location"
            value={value.storeLocation}
            options={["INSTORE", "MAIN"]}
            onChange={(nextValue) => update("storeLocation", nextValue)}
          />
        </div>

        <footer className="flex gap-3 bg-[#24395d] p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-md bg-[#0146AD] py-2 text-sm font-semibold text-white transition hover:bg-[#003f98]"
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

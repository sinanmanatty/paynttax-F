import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createKot,
  getTables,
  getOrderTypes,
} from "../../services/creations/kotMasterService";
import { getProducts } from "../../services/creations/productService"; // existing product/item service in your project

interface CartItem {
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  tax_pct: number;
}

export default function KOTPage() {
  const navigate = useNavigate();

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>(["All", "General"]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");

  const [tables, setTables] = useState<any[]>([]);
  const [orderTypes, setOrderTypes] = useState<any[]>([]);
  const [tableId, setTableId] = useState("");
  const [orderTypeId, setOrderTypeId] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProducts()
      .then((res) => {
        const data = res.data.data || [];
        setProducts(data);
        const cats = Array.from(
          new Set(data.map((p: any) => p.category || "General"))
        ) as string[];
        setCategories(["All", ...cats]);
      })
      .catch(() => setProducts([]));

    getTables().then((res) => setTables(res.data.data)).catch(() => setTables([]));
    getOrderTypes().then((res) => setOrderTypes(res.data.data)).catch(() => setOrderTypes([]));
  }, []);

  const filteredProducts = products.filter((p) => {
    const matchesCategory =
      activeCategory === "All" || (p.category || "General") === activeCategory;
    const matchesSearch = p.name?.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const addToCart = (p: any) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product_id === p.id);
      if (existing) {
        return prev.map((c) =>
          c.product_id === p.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        {
          product_id: p.id,
          product_name: p.name,
          product_code: p.code,
          qty: 1,
          unit: p.unit || "Nos",
          rate: p.rate || 0,
          tax_pct: p.tax_pct || 0,
        },
      ];
    });
  };

  const updateQty = (index: number, qty: number) => {
    setCart((prev) =>
      prev.map((c, i) => (i === index ? { ...c, qty: Math.max(qty, 0) } : c))
    );
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const cartTotal = cart.reduce((sum, c) => sum + c.qty * c.rate, 0);

  const handleSaveKot = async () => {
    if (cart.length === 0) return;
    setSaving(true);
    try {
      const selectedTable = tables.find((t) => String(t.id) === tableId);
      await createKot({
        table_no: selectedTable?.name || null,
        items: cart.map((c) => ({
          product_id: c.product_id,
          product_name: c.product_name,
          product_code: c.product_code,
          qty: c.qty,
          unit: c.unit,
          rate: c.rate,
          tax_pct: c.tax_pct,
        })),
      });
      navigate("/billing/kot");
    } catch (err) {
      console.log(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <div className="flex items-center gap-3">
          <select
            className="input text-sm"
            value={tableId}
            onChange={(e) => setTableId(e.target.value)}
          >
            <option value="">Select Table</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select
            className="input text-sm"
            value={orderTypeId}
            onChange={(e) => setOrderTypeId(e.target.value)}
          >
            <option value="">Select Order Type</option>
            {orderTypes.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
        <button
          className="bg-red-800 text-white px-4 py-2 rounded"
          onClick={handleSaveKot}
          disabled={saving || cart.length === 0}
        >
          {saving ? "Saving..." : "Save KOT"}
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* categories */}
        <div className="w-56 border-r p-3 space-y-1">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setActiveCategory(c)}
              className={`w-full text-left px-3 py-2 rounded text-sm ${activeCategory === c
                  ? "bg-red-800 text-white"
                  : "hover:bg-gray-100"
                }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* items */}
        <div className="flex-1 p-4 overflow-y-auto">
          <input
            className="input w-full mb-4"
            placeholder="Search items"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-gray-400 mt-20 text-sm">
              No items found.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className="border rounded-lg p-3 text-left hover:border-red-800 transition"
                >
                  <div className="font-medium text-sm">{p.name}</div>
                  <div className="text-xs text-gray-500">₹ {p.rate}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* cart */}
        <div className="w-80 border-l p-4 overflow-y-auto">
          <h3 className="font-semibold text-red-800 mb-3">Cart</h3>
          {cart.length === 0 ? (
            <p className="text-sm text-gray-400">No items yet. Add items from the grid.</p>
          ) : (
            <div className="space-y-3">
              {cart.map((c, i) => (
                <div key={i} className="flex items-center justify-between text-sm border-b pb-2">
                  <div>
                    <div className="font-medium">{c.product_name}</div>
                    <div className="text-xs text-gray-500">₹ {c.rate} x {c.qty}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      className="input w-14 text-center"
                      value={c.qty}
                      onChange={(e) => updateQty(i, Number(e.target.value))}
                    />
                    <button
                      className="text-red-600 text-xs"
                      onClick={() => removeFromCart(i)}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex justify-between font-semibold pt-2">
                <span>Total</span>
                <span>₹ {cartTotal.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

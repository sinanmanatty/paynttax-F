import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import {
  getAllSuppliers,
  createSupplier,
} from "../../services/creations/supplierService";
import RightDrawer from "../../components/common/RightDrawer";
import CustomerForm from "../../components/creation/CustomerForm";

interface Supplier {
  id: number;
  name: string;
  code?: string;
  phone?: string;
  closing_balance?: number;
  balance_type?: string;
  category?: string;
}

interface Props {
  value?: number | null;
  label?: string;
  onChange: (id: number, supplier: Supplier) => void;
  onClear?: () => void;
  /** Hide the pinned "Cash Purchase" row (Purchase Return: backend needs a real supplier). */
  hideCashOption?: boolean;
}

// Sentinel id for the pinned "Cash Purchase" row — real supplier ids
// start at 1, so 0 can never collide with an actual Supplier.
export const CASH_PURCHASE_ID = 0;
export const CASH_PURCHASE_SUPPLIER: Supplier = {
  id: CASH_PURCHASE_ID,
  name: "Cash Purchase",
};

function buildPendingInvoices(rows: any[] = []) {
  return rows
    .filter(
      (row) =>
        row?.invoice_no ||
        row?.invoice_date ||
        row?.invoice_amount ||
        row?.remarks,
    )
    .map((row) => ({
      invoice_no: row.invoice_no || "",
      invoice_date: row.invoice_date || "",
      invoice_amount: Number(row.invoice_amount || 0),
      remarks: row.remarks || "",
    }));
}

export default function SupplierSearchInput({
  value,
  label,
  onChange,
  onClear,
  hideCashOption = false,
}: Props) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [filtered, setFiltered] = useState<Supplier[]>([]);
  const [search, setSearch] = useState(label || "");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });

  // ── Drawer state ──────────────────────────────────────────────────────────
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formData, setFormData] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Fetch suppliers ───────────────────────────────────────────────────────
  const loadSuppliers = () => {
    setLoading(true);
    getAllSuppliers({ direct_only: true })
      .then((res) => {
        const raw =
          res?.data?.data ??
          res?.data?.suppliers ??
          res?.data?.results ??
          (Array.isArray(res?.data) ? res.data : null) ??
          [];

        const data: Supplier[] = raw
          .filter((s: any) => s != null)
          .map((s: any) => ({
            id: s.id,
            name:
              s.name ??
              s.supplier_name ??
              s.company_name ??
              s.ledger_name ??
              `Supplier #${s.id}`,
            code: s.code ?? s.supplier_code ?? s.ledger_code ?? undefined,
            phone: s.phone ?? s.mobile ?? s.phone_number ?? undefined,
            closing_balance:
              s.closing_balance ?? s.balance ?? s.opening_balance ?? undefined,
            balance_type: s.balance_type ?? s.opening_type ?? undefined,
            category:
              s.category ?? s.group_name ?? s.account_group ?? undefined,
          }))
          .filter((s: Supplier) => s.name);

        setSuppliers(data);
        setFiltered([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  // ── Sync label ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (label) setSearch(label);
  }, [label]);

  // ── Filter on search ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!search.trim()) {
      setFiltered([]);
      return;
    }
    const q = search.toLowerCase();
    setFiltered(
      suppliers
        .filter(
          (s) =>
            (s.name ?? "").toLowerCase().includes(q) ||
            (s.code ?? "").toLowerCase().includes(q),
        )
        .slice(0, 10),
    );
  }, [search, suppliers]);

  // ── Dropdown position ─────────────────────────────────────────────────────
  const updateDropPos = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropPos({
        top: rect.bottom + window.scrollY + 4,
        left: rect.left + window.scrollX,
        width: rect.width,
      });
    }
  };

  const handleFocus = () => {
    updateDropPos();
    setOpen(true);
  };

  // ── Close on outside click ────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const portalEl = document.getElementById("supplier-search-portal");
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!portalEl || !portalEl.contains(target))
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Reposition on scroll / resize ────────────────────────────────────────
  useEffect(() => {
    if (!open) return;
    const fn = () => updateDropPos();
    window.addEventListener("scroll", fn, true);
    window.addEventListener("resize", fn);
    return () => {
      window.removeEventListener("scroll", fn, true);
      window.removeEventListener("resize", fn);
    };
  }, [open]);

  // ── Select supplier ───────────────────────────────────────────────────────
  const handleSelect = (s: Supplier) => {
    setSearch(s.name);
    setOpen(false);
    onChange(s.id, s);
  };

  const handleClear = () => {
    setSearch("");
    setOpen(false);
    onClear?.();
    inputRef.current?.focus();
  };

  // ── Create new supplier ───────────────────────────────────────────────────
  const handleCreateSupplier = async () => {
    if (!formData) return;
    setSaving(true);
    try {
      const payload = {
        ledger_name: formData?.ledger_name || "",
        ledger_code: formData?.ledger_code || "",
        ledger_local_name: formData?.ledger_local_name || "",
        account_group: formData?.account_group || "SUNDRY CREDITORS",
        maintain_billwise: formData?.maintain_billwise || false,
        is_customer: formData?.is_customer || false,
        is_vendor: formData?.is_vendor || false,
        opening_type: formData?.opening_type || "Credit",
        opening_balance: Number(formData?.opening_balance || 0),
        phone_number: formData?.phone_number || "",
        pricelist: formData?.pricelist || "",
        sub_ledger: formData?.sub_ledger || false,
        address: formData?.address || "",
        local_address: formData?.local_address || "",
        trn: formData?.trn || "",
        zipcode: formData?.zipcode || "",
        phone: formData?.phone || "",
        mobile: formData?.mobile || "",
        email: formData?.email || "",
        country: formData?.country || "",
        state: formData?.state || "",
        opening_pending_invoices: formData?.maintain_billwise
          ? buildPendingInvoices(formData?.opening_pending_invoices)
          : [],
        status: formData?.status || "Active",
      };

      const res = await createSupplier(payload);

      // Reload list so new supplier appears
      loadSuppliers();
      setDrawerOpen(false);
      setFormData(null);
      setFormKey((key) => key + 1);

      // Auto-select the newly created supplier
      const newId = res?.data?.data?.id;
      const newName = payload.ledger_name;
      if (newId) {
        setSearch(newName);
        onChange(newId, {
          id: newId,
          name: newName,
          code: payload.ledger_code,
          phone: payload.phone,
          category: payload.account_group,
        });
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to create supplier");
    } finally {
      setSaving(false);
    }
  };

  const balanceColor = (type?: string) =>
    type === "CR" ? "text-red-500" : "text-green-600";

  // ── Portal dropdown ───────────────────────────────────────────────────────
  const dropdown = open
    ? createPortal(
        <div
          id="supplier-search-portal"
          style={{
            position: "absolute",
            top: dropPos.top,
            left: dropPos.left,
            width: dropPos.width,
            zIndex: 9999,
          }}
          className="bg-white border border-gray-200 rounded-lg shadow-xl max-h-72 overflow-y-auto"
        >
          {!hideCashOption &&
            (!search.trim() ||
              "cash purchase".includes(search.toLowerCase())) && (
            <div
              key="cash-purchase"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(CASH_PURCHASE_SUPPLIER);
              }}
              className={`px-4 py-3 cursor-pointer border-b border-gray-100
                hover:bg-blue-50 transition-colors
                ${value === CASH_PURCHASE_ID ? "bg-blue-50" : ""}`}
            >
              <span className="text-sm font-semibold text-[#0146AD]">
                Cash Purchase
              </span>
              <p className="text-xs text-gray-500 mt-0.5">
                No supplier — cash transaction
              </p>
            </div>
          )}
          {loading ? (
            <div className="px-4 py-3 text-sm text-gray-400 text-center">
              Loading...
            </div>
          ) : suppliers.length === 0 ? (
            <div className="px-4 py-3 text-sm text-gray-400 text-center">
              No suppliers found
            </div>
          ) : !search.trim() ? (
            <div className="px-4 py-3 text-sm text-gray-400 text-center">
              Type to search
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-3 text-sm text-gray-400 text-center">
              No match for "{search}"
            </div>
          ) : (
            filtered.map((s) => (
              <div
                key={s.id}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(s);
                }}
                className={`px-4 py-3 cursor-pointer border-b border-gray-100 last:border-0
              hover:bg-blue-50 transition-colors
              ${value === s.id ? "bg-blue-50" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-gray-800">
                    {s.name}
                  </span>
                  {s.category && (
                    <span className="text-[11px] text-[#0146AD] font-medium uppercase tracking-wide shrink-0">
                      {s.category}
                    </span>
                  )}
                </div>
                {s.code && (
                  <p className="text-xs font-medium text-gray-600 mt-0.5">
                    CODE : {s.code}
                  </p>
                )}
                {s.closing_balance !== undefined && (
                  <p
                    className={`text-xs font-medium mt-0.5 ${balanceColor(s.balance_type)}`}
                  >
                    CLOSING BALANCE: INR{" "}
                    {Math.abs(s.closing_balance).toFixed(2)}{" "}
                    {s.balance_type || "DR"}
                  </p>
                )}
              </div>
            ))
          )}
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      <div className="space-y-1">
        {/* Label + New Supplier button */}
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-gray-500">
            Supplier Name <span className="text-red-500">*</span>
          </label>
          <button
            type="button"
          onClick={() => {
            setOpen(false);
            setFormData(null);
            setFormKey((key) => key + 1);
            setDrawerOpen(true);
          }}
            className="flex items-center gap-1 text-xs font-medium text-[#0146AD] transition-opacity hover:opacity-80"
          >
            <Plus className="h-4 w-4" />
            New Supplier
          </button>
        </div>

        {/* Search input */}
        <div ref={containerRef} className="relative">
          <div
            className={`flex items-center border rounded-lg overflow-hidden transition-colors
              ${open ? "border-blue-500 ring-1 ring-blue-500" : "border-gray-300"}`}
          >
            <input
              ref={inputRef}
              type="text"
              value={search}
              placeholder="Search supplier..."
              onFocus={handleFocus}
              onChange={(e) => {
                setSearch(e.target.value);
                updateDropPos();
                setOpen(true);
              }}
              className="flex-1 px-3 h-9 text-sm focus:outline-none bg-white placeholder:text-gray-400"
            />
            {search && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleClear();
                }}
                className="px-2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {dropdown}
        </div>
      </div>

      {/* Right Drawer with supplier creation form */}
      <RightDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setFormData(null);
          setFormKey((key) => key + 1);
        }}
        title="Create Supplier"
        submitLabel={saving ? "CREATING..." : "CREATE"}
        onSubmit={handleCreateSupplier}
      >
        <CustomerForm
          key={formKey}
          formType="supplier"
          mode="create"
          initialData={null}
          setFormData={setFormData}
          onStatusChange={() => {}}
        />
      </RightDrawer>
    </>
  );
}

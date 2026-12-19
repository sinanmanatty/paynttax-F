import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { customerLedgerBalanceTone, formatCustomerLedgerBalance, useCustomerLedgerBalance, type CustomerLedgerBalance } from "./useCustomers";

type Customer = {
  id: number | string;
  name: string;
  trn?: string;
  phone?: string;
  email?: string;
  code?: string;
  category?: string;
};

type Props = {
  customers: Customer[];
  value: string;          // customer_id
  displayValue?: string;  // customer_name (for display)
  onChange: (customer: Customer) => void;
  onClear: () => void;
  placeholder?: string;
  className?: string;
  selectedBalance?: CustomerLedgerBalance;
  currency?: string;
  allowCashSale?: boolean;  // false where the document needs a real customer
};

// "Cash Sale" -> no customer_id at all (customer_id is nullable with no
// FK check server-side), matching the existing KOT -> Invoice convention
// that already sends customer_name "Cash Sale" with an empty customer_id.
export const CASH_SALE_ID = "";
export const CASH_SALE_CUSTOMER: Customer = {
  id: CASH_SALE_ID,
  name: "Cash Sale",
};

function CustomerResultBalance({ customerId, currency }: { customerId: number; currency: string }) {
  const { balance } = useCustomerLedgerBalance(customerId);
  return (
    <span className={`mt-1 block text-[11px] font-semibold ${customerLedgerBalanceTone(balance)}`} role="status">
      {formatCustomerLedgerBalance(balance, currency)}
    </span>
  );
}

export default function CustomerSelect({
  customers,
  value,
  displayValue,
  onChange,
  onClear,
  placeholder = "Type to search",
  className = "",
  selectedBalance,
  currency = "",
  allowCashSale = true,
}: Props) {
  const [query, setQuery] = useState(displayValue || "");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync display name when parent changes it (e.g. pre-fill from source doc)
  useEffect(() => {
    setQuery(displayValue || "");
  }, [displayValue]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return customers.filter((c) =>
      c.name.toLowerCase().includes(q) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      (c.phone && c.phone.includes(q)) ||
      (c.trn && c.trn.toLowerCase().includes(q)),
    ).slice(0, 10);
  }, [customers, query]);

  const handleClear = () => {
    setQuery("");
    onClear();
    inputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <div className="flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 focus-within:border-[#0146AD] focus-within:ring-1 focus-within:ring-[#0146AD]">
        <input
          ref={inputRef}
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 140)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          className="flex-1 bg-transparent text-sm text-[#102c57] outline-none placeholder:text-slate-400"
        />
        {(query || value) && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className="ml-1 shrink-0 text-slate-400 hover:text-slate-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {value && query === displayValue && selectedBalance && selectedBalance.customerId === Number(value) && (
        <div className={`mt-1 text-xs font-semibold ${customerLedgerBalanceTone(selectedBalance)}`} role="status">
          {formatCustomerLedgerBalance(selectedBalance, currency)}
        </div>
      )}

      {open && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-72 w-full overflow-y-auto rounded-md border border-slate-200 bg-white shadow-[0_10px_24px_rgba(15,23,42,0.16)]">
          {allowCashSale && (!query.trim() || "cash sale".includes(query.trim().toLowerCase())) && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(CASH_SALE_CUSTOMER);
                setQuery(CASH_SALE_CUSTOMER.name);
                setOpen(false);
              }}
              className={`w-full border-b border-slate-100 px-4 py-2 text-left text-sm hover:bg-slate-50 ${
                String(value) === CASH_SALE_ID
                  ? "bg-slate-100 font-semibold text-[#0146AD]"
                  : "text-[#0146AD] font-medium"
              }`}
            >
              <span className="block">Cash Sale</span>
              <span className="block text-[11px] text-slate-400">No customer — cash transaction</span>
            </button>
          )}
          {filtered.length > 0 ? (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(c);
                  setQuery(c.name);
                  setOpen(false);
                }}
                className={`w-full border-b border-slate-100 px-4 py-3 text-left text-sm last:border-b-0 hover:bg-[#d8e9fb] ${
                  String(c.id) === String(value)
                    ? "bg-[#cfe2f3] text-[#102c57]"
                    : "text-[#102c57]"
                }`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.name}</span>
                    {c.code && (
                      <span className="mt-2 block text-[13px] text-slate-900">
                        CODE : {c.code}
                      </span>
                    )}
                    {currency && (String(c.id) === String(value) && selectedBalance?.customerId === Number(c.id)
                      ? <span className={`mt-1 block text-[11px] font-semibold ${customerLedgerBalanceTone(selectedBalance)}`} role="status">
                          {formatCustomerLedgerBalance(selectedBalance, currency)}
                        </span>
                      : <CustomerResultBalance customerId={Number(c.id)} currency={currency} />)}
                  </span>
                  {c.category && (
                    <span className="mt-8 shrink-0 text-[12px] font-medium uppercase italic text-sky-400">
                      {c.category}
                    </span>
                  )}
                </span>
                {!c.code && c.phone && (
                  <span className="mt-1 block text-[11px] text-slate-500">{c.phone}</span>
                )}
              </button>
            ))
          ) : (
            <div className="px-4 py-3 text-sm text-slate-400">
              {query ? "No customers found" : "Type to search"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

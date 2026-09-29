import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface Customer {
  id: number;
  name: string;
  code?: string;
  customer_name?: string;
  ledger_name?: string;
  phone?: string;
  email?: string;
  trn_no?: string;
}

interface CustomerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (customer: Customer) => void;
  customers?: Customer[];
  onNewCustomer?: () => void;
}

const defaultCustomers: Customer[] = [
  { id: 1, name: "Cash Sale", code: "CashSale" },
  { id: 2, name: "sajjad customer", code: "C1" },
];

export function CustomerModal({
  open,
  onClose,
  onSelect,
  customers = defaultCustomers,
  onNewCustomer,
}: CustomerModalProps) {
  const [search, setSearch] = useState("");

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.body.style.overflow = open ? "hidden" : "";
    if (open) document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const filtered = customers.filter((customer) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;

    return [customer.name, customer.code]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(term));
  });

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/18 backdrop-blur-[3px]">
      <section
        className="flex h-[592px] w-[450px] origin-center flex-col rounded-md bg-white px-[35px] py-[26px] shadow-[0_18px_45px_rgba(15,23,42,0.18)]"
        style={{ transform: "scale(0.8)" }}
      >
        <h2 className="text-base font-bold text-[#081b3f]">Choose Customer</h2>

        <div className="relative mt-[25px]">
          <Search
            size={22}
            strokeWidth={2.5}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#24395d]"
          />
          <input
            type="text"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-md border border-slate-300 bg-slate-50 pl-13 pr-4 text-base text-[#081b3f] outline-none placeholder:text-slate-400 focus:border-[#0146AD] focus:bg-white"
            autoFocus
          />
        </div>

        <div className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {filtered.map((customer, index) => (
            <button
              key={customer.id}
              type="button"
              onClick={() => {
                onSelect(customer);
                onClose();
              }}
              className={`flex h-[53px] w-full items-center rounded-lg border px-5 text-left text-base text-[#081b3f] transition hover:border-[#0146AD] hover:bg-blue-50 ${
                index === 0 ? "border-slate-900 bg-slate-50" : "border-slate-900 bg-white"
              }`}
            >
              {customer.name}
              {customer.code ? ` (${customer.code})` : ""}
            </button>
          ))}

          {filtered.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400">
              No customers found
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md bg-[#ff1744] px-5 text-sm font-bold text-white transition hover:bg-[#e5123c]"
          >
            Close
          </button>

          {onNewCustomer && (
            <button
              type="button"
              onClick={onNewCustomer}
              className="h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98]"
            >
              New Customer
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

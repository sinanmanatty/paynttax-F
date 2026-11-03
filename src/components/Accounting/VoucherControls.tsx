import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, Pencil, X } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { activePaymentModes } from "../../services/billing/paymentModes";

const defaultPaymentModes = [
  { label: "CASH", value: "CASH" },
  { label: "Cheque", value: "CHEQUE" },
];

// Backend refund_method enum value for Sales Return "Credit Note" payments
// (schemas/billing/salesReturnSchema.py :: SalesReturnCreate.refund_method).
// The raw enum string should never be shown to the user — this is the only
// mode value in the app where the display label intentionally differs from
// the value sent to the backend.
const modeDisplayLabels: Record<string, string> = {
  CREDIT_NOTE: "Credit",
  CUSTOMER_CREDIT: "Historical Customer Credit",
};

const displayLabel = (value: string) => modeDisplayLabels[value] || value;

type PaymentModeSelectProps = {
  value: string;
  onChange: (value: string) => void;
  modes?: string[];
  className?: string;
  compact?: boolean;
  getOptionAction?: (value: string, close: () => void) => ReactNode;
};

type LedgerOption = {
  id: number;
  ledger_name: string;
  ledger_code?: string;
  status?: string;
};

export function PaymentModeSelect({
  value,
  onChange,
  modes,
  className = "",
  compact = false,
  getOptionAction,
}: PaymentModeSelectProps) {
  const [open, setOpen] = useState(false);
  const paymentModes = modes
    ? activePaymentModes(modes).map((m) => ({ label: displayLabel(m), value: m }))
    : defaultPaymentModes;
  const selected = paymentModes.find((mode) => mode.value === value);

  return (
    <div className={`relative max-w-[380px] ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        className={`flex h-9 w-full items-center justify-between rounded-lg border bg-white px-3 text-left text-sm text-[#102c57] outline-none ${
          open ? "border-[#0146AD] ring-1 ring-[#0146AD]" : "border-slate-300"
        }`}
      >
        <span className="truncate">{selected?.label || displayLabel(value)}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className={`absolute left-0 z-50 w-full rounded-b-lg bg-white shadow-[0_10px_24px_rgba(15,23,42,0.16)] ${compact ? "top-[calc(100%+4px)] p-1.5" : "top-[calc(100%+8px)] p-3"}`}>
          <div className="space-y-1">
            {paymentModes.map((mode) => (
              <div
                key={mode.value}
                className={`flex w-full items-center rounded-md text-sm ${compact ? "h-9 px-3" : "h-10 px-4"} ${
                  value === mode.value
                    ? "bg-slate-100 text-[#102c57]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-[#102c57]"
                }`}
              >
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onChange(mode.value);
                    setOpen(false);
                  }}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {mode.label}
                </button>
                {getOptionAction?.(mode.value, () => setOpen(false))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type LedgerSelectProps = {
  value: string;
  ledgers: LedgerOption[];
  onChange: (ledger: LedgerOption) => void;
};

export function LedgerSelect({ value, ledgers, onChange }: LedgerSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [hasTypedSearch, setHasTypedSearch] = useState(false);

  useEffect(() => {
    setQuery(value);
    setHasTypedSearch(false);
  }, [value]);

  const filteredLedgers = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!hasTypedSearch || !search) return [];

    const matchesSearch = (text?: string) => {
      if (!text) return false;

      const normalized = text.toLowerCase();
      return normalized
        .split(/[\s\-_/]+/)
        .some((word) => word.startsWith(search));
    };

    return ledgers
      .filter((ledger) => ledger.status !== "Suspended")
      .filter((ledger) =>
        [ledger.ledger_name, ledger.ledger_code].some(matchesSearch),
      );
  }, [hasTypedSearch, ledgers, query]);

  return (
    <div className="relative flex-1">
      <input
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 140)}
        onChange={(event) => {
          setQuery(event.target.value);
          setHasTypedSearch(Boolean(event.target.value.trim()));
          setOpen(true);
        }}
        placeholder="Ledger Name"
        className="h-9 w-full rounded-md border border-slate-200 px-3 pr-8 text-xs outline-none focus:border-[#0146AD]"
      />

      <ChevronDown
        size={15}
        className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition ${
          open ? "rotate-180" : ""
        }`}
      />

      {open && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-56 w-full overflow-x-hidden overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-[0_10px_24px_rgba(15,23,42,0.16)]">
          {filteredLedgers.length > 0 ? (
            filteredLedgers.map((ledger) => (
              <button
                key={ledger.id}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(ledger);
                  setQuery(ledger.ledger_name);
                  setHasTypedSearch(false);
                  setOpen(false);
                }}
                className="w-full rounded-md px-3 py-2 text-left text-xs text-[#102c57] hover:bg-slate-100"
              >
                <span className="block font-semibold">
                  {ledger.ledger_name}
                </span>
                {ledger.ledger_code && (
                  <span className="block text-[11px] text-slate-400">
                    {ledger.ledger_code}
                  </span>
                )}
              </button>
            ))
          ) : !hasTypedSearch || !query.trim() ? (
            <div className="px-3 py-3 text-center text-sm text-slate-400">
              Type to search
            </div>
          ) : (
            <div className="px-3 py-3 text-xs text-slate-400">
              No ledgers found
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type ExchangeRateActionProps = {
  currency?: string;
  onClick: () => void;
};

export function ExchangeRateAction({ currency = "INR", onClick }: ExchangeRateActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#0146AD] hover:text-[#003f98]"
    >
      <span>Exchange Rate (1 {currency})</span>
      <Pencil size={14} />
    </button>
  );
}

type VoucherNarrationModalProps = {
  open: boolean;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
};

export function VoucherNarrationModal({
  open,
  value,
  onChange,
  onClose,
}: VoucherNarrationModalProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) setDraft(value);
    return () => { document.body.style.overflow = ""; };
  }, [open, value]);

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[1000] flex items-start justify-center bg-slate-900/20 pt-[110px] backdrop-blur-sm">
      <div className="w-full max-w-[560px] overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-[#102c57]">Narration</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 text-red-500 hover:bg-red-50"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-4">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Narration"
            className="h-[105px] w-full resize-none rounded-md border border-slate-300 px-4 py-3 text-sm text-[#102c57] outline-none focus:border-[#0146AD]"
          />
        </div>

        <div className="flex justify-end px-6 pb-5">
          <button
            type="button"
            onClick={() => {
              onChange(draft);
              onClose();
            }}
            className="h-10 min-w-[170px] rounded-md bg-[#0146AD] px-6 text-sm font-bold text-white hover:bg-[#003f98]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

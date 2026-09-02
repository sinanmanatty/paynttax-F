import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getNextTakeawayToken } from "../../../services/creations/kotMasterService";
import { X } from "lucide-react";
import type { TableOption } from "./NewOrderModal";

export type CustomerOption = {
  id: number;
  name: string;
  phone?: string;
  address?: string;
};

export type OrderMode = "DINE_IN" | "TAKEAWAY" | "DELIVERY" | "ONLINE";

// One value object big enough to cover all 4 modes' fields -- the modal
// only ever fills in the subset the active mode's form shows; RestaurantCafePOS.tsx
// merges whatever comes back into orderMeta with setOrderMeta (extra keys
// from other modes are simply left at their previous value, untouched).
export type OrderModePayload = {
  tableId: number | null;
  tableName: string | null;
  coverCount: number | null;
  customerName: string | null;
  customerPhone: string;
  tokenNumber: string;
  deliveryAddress: string;
  isCod: boolean;
  // Free text (2026-09-02) -- was a hardcoded "Swiggy"|"Zomato"|"Direct
  // Web" union. See ONLINE_ORDER_TYPE_MODE below for why: this field is
  // no longer a fixed enum, it's a combobox seeded from the admin's own
  // Order Type master data.
  aggregatorPlatform: string | null;
  platformOrderId: string;
  riderPickupPin: string;
};

// Minimal shape this modal needs from an Order Type row -- deliberately
// not importing posOrderStore's OrderType type here to avoid coupling this
// component to the store; RestaurantCafePOS.tsx's real OrderType[] already
// satisfies this structurally.
export type OrderTypeOption = {
  name: string;
  order_mode: string;
};

const ONLINE_ORDER_TYPE_MODE = "online";

type Props = {
  open: boolean;
  mode: OrderMode | null;
  tables: TableOption[];
  customers: CustomerOption[];
  // Full Order Type master list (not filtered) -- the Aggregator Platform
  // combobox below derives its own suggestions from whichever rows have
  // order_mode "Online" (case-insensitive). CRITICAL CAVEAT: an Order
  // Type's `name` was designed for CartPanel's tab-matching (Dine In/
  // Takeaway/Delivery/Online buckets), not as a dedicated "list of
  // aggregator platforms" field -- reusing it here means an admin who
  // wants Swiggy/Zomato as selectable suggestions must go create actual
  // Order Type rows named "Swiggy"/"Zomato" (order_mode = Online) purely
  // for this dropdown's sake, which has nothing to do with those rows'
  // original job. It works (no schema conflict, this is read-only here),
  // but it's overloading one master list for two different purposes. If
  // that gets confusing in practice, the honest fix is a dedicated
  // "Aggregator Platforms" master instead of piggybacking on Order Type.
  orderTypes: OrderTypeOption[];
  initial: OrderModePayload;
  onConfirm: (payload: OrderModePayload) => void;
  onClose: () => void;
};

const MODE_TITLE: Record<OrderMode, string> = {
  DINE_IN: "Dine In — Table & Covers",
  TAKEAWAY: "Takeaway Order",
  DELIVERY: "Delivery Order",
  ONLINE: "Online Order",
};

// Server-atomic, resets daily -- GET /kot/next-takeaway-token
// (KotRepository.get_next_takeaway_token), locked with the same Postgres
// advisory lock kot_no/invoice_no use, so two terminals punching Takeaway
// at the same moment can't collide on the same token. Falls back to a
// client-side localStorage counter ONLY if the request fails (offline
// terminal, backend down) -- degraded but still usable, just no longer
// collision-safe across terminals for as long as that lasts.
const TOKEN_FALLBACK_STORAGE_KEY = "paynttax_pos_takeaway_token_fallback";

function fallbackLocalToken(): string {
  const today = new Date().toISOString().slice(0, 10);
  let state: { date: string; seq: number };
  try {
    state = JSON.parse(window.localStorage.getItem(TOKEN_FALLBACK_STORAGE_KEY) || "null") ?? { date: today, seq: 0 };
  } catch {
    state = { date: today, seq: 0 };
  }
  if (state.date !== today) state = { date: today, seq: 0 };
  state.seq += 1;
  try {
    window.localStorage.setItem(TOKEN_FALLBACK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable (private mode, quota) -- token still works
    // for this one order, just won't persist the running count.
  }
  return `T-${state.seq} (offline)`;
}

const fieldCls =
  "h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm text-[#081b3f] outline-none focus:border-[#0D47A1]";
const labelCls = "mb-1 block text-xs font-bold uppercase text-slate-500";

// Self-styled replacement for a native <input list>+<datalist> combobox --
// browsers render <datalist>'s popup as an unstyleable OS-level autocomplete
// box (dark, ignores page CSS, looked out of place next to the rest of this
// modal). Same behavior otherwise: typing always allowed (never locked to
// `options`), suggestions filter live as you type, click-outside/Escape
// closes it.
function AggregatorPlatformCombobox({
  value,
  options,
  onChange,
}: {
  value: string | null;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const filtered = useMemo(() => {
    const q = (value || "").trim().toLowerCase();
    if (!q) return options;
    return options.filter((name) => name.toLowerCase().includes(q));
  }, [options, value]);

  return (
    <div ref={containerRef} className="relative">
      <input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={
          options.length > 0 ? "Pick a suggestion or type a new platform" : "Type the platform name (e.g. Swiggy, Zomato)"
        }
        className={fieldCls}
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-40 w-full overflow-y-auto rounded-md border border-slate-300 bg-white py-1 text-sm shadow-lg">
          {filtered.map((name) => (
            <li key={name}>
              <button
                type="button"
                // onMouseDown (not onClick) fires before the input's onBlur/
                // the outside-click handler would otherwise close this list
                // first and swallow the selection.
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(name);
                  setOpen(false);
                }}
                className="block w-full px-3 py-2 text-left text-[#081b3f] hover:bg-slate-50"
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {options.length === 0 && (
        <p className="mt-1 text-[11px] text-slate-500">
          No Online Order Types set up yet (KOT Masters -&gt; Order Type) -- typing here still works.
        </p>
      )}
    </div>
  );
}

export default function OrderModeModal({ open, mode, tables, customers, orderTypes, initial, onConfirm, onClose }: Props) {
  const [form, setForm] = useState<OrderModePayload>(initial);
  const [tokenLoading, setTokenLoading] = useState(false);

  // Aggregator Platform combobox suggestions -- Order Type rows whose
  // order_mode is "Online" (case-insensitive), deduped by name. Empty
  // array when the admin hasn't set any up yet, which just means the
  // <datalist> has no <option>s and the field behaves as plain free text
  // -- never blocks the cashier from typing a platform name manually.
  const onlinePlatformOptions = useMemo(() => {
    const names = new Set<string>();
    orderTypes.forEach((ot) => {
      if ((ot.order_mode || "").toLowerCase() === ONLINE_ORDER_TYPE_MODE) names.add(ot.name);
    });
    return Array.from(names);
  }, [orderTypes]);

  const assignTakeawayToken = useCallback(async () => {
    setTokenLoading(true);
    try {
      const res = await getNextTakeawayToken();
      const token = res?.data?.data?.token_number ?? res?.data?.token_number;
      setForm((prev) => ({ ...prev, tokenNumber: token || fallbackLocalToken() }));
    } catch {
      setForm((prev) => ({ ...prev, tokenNumber: fallbackLocalToken() }));
    } finally {
      setTokenLoading(false);
    }
  }, []);

  // Fresh copy of whatever the order already has every time the modal
  // opens (or the mode being asked about changes) -- re-clicking a tab
  // to edit covers/address shows the current values, not a blank form.
  // Takeaway's token is fetched async right after (not inline here) since
  // it needs a network round trip -- form starts with whatever token this
  // order already had (empty on a brand-new order) and gets the freshly
  // assigned one a moment later.
  useEffect(() => {
    if (!open) return;
    setForm(initial);
    if (mode === "TAKEAWAY" && !initial.tokenNumber) {
      assignTakeawayToken();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  const sections = useMemo(() => {
    const names = new Set<string>();
    tables.forEach((t) => t.section_name && names.add(t.section_name));
    return Array.from(names);
  }, [tables]);
  const [section, setSection] = useState("");
  const filteredTables = useMemo(
    () => (section ? tables.filter((t) => t.section_name === section) : tables),
    [tables, section],
  );

  // Repeat-customer autofetch (Delivery/Takeaway) -- as soon as the typed
  // phone number matches an existing Customer, pull their name/address in.
  // Doesn't overwrite anything the cashier already typed by hand for a
  // *different* phone number mid-edit -- only fires on an exact match.
  const handlePhoneChange = (phone: string) => {
    setForm((prev) => {
      const match = customers.find((c) => c.phone && c.phone === phone);
      if (!match) return { ...prev, customerPhone: phone };
      return {
        ...prev,
        customerPhone: phone,
        customerName: prev.customerName || match.name,
        deliveryAddress: mode === "DELIVERY" && !prev.deliveryAddress ? match.address || prev.deliveryAddress : prev.deliveryAddress,
      };
    });
  };

  if (!open || !mode) return null;

  const canConfirm =
    !tokenLoading &&
    (mode === "DINE_IN"
      ? form.tableId != null
      : mode === "DELIVERY"
        ? form.customerPhone.trim().length > 0 && form.deliveryAddress.trim().length > 0
        : mode === "ONLINE"
          ? form.aggregatorPlatform != null && form.platformOrderId.trim().length > 0
          : true); // TAKEAWAY -- token is auto-assigned, name/phone are nice-to-have not mandatory

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirm(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E0E0E0] bg-[#0D47A1] px-4 py-3 text-white">
          <span className="font-bold">{MODE_TITLE[mode]}</span>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {mode === "DINE_IN" && (
            <>
              <div>
                <label className={labelCls}>Section</label>
                <select
                  value={section}
                  onChange={(e) => {
                    setSection(e.target.value);
                    setForm((prev) => ({ ...prev, tableId: null, tableName: null }));
                  }}
                  className={fieldCls}
                >
                  <option value="">All sections</option>
                  {sections.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Table</label>
                <select
                  value={form.tableId ?? ""}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : null;
                    const table = tables.find((t) => t.id === id) ?? null;
                    setForm((prev) => ({ ...prev, tableId: table?.id ?? null, tableName: table?.name ?? null }));
                  }}
                  className={fieldCls}
                >
                  <option value="">Select table</option>
                  {filteredTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.floor_name ? ` — ${t.floor_name}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Cover Count (Pax)</label>
                <input
                  type="number"
                  min="1"
                  value={form.coverCount ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, coverCount: e.target.value ? Number(e.target.value) : null }))}
                  placeholder="e.g. 4"
                  className={fieldCls}
                />
              </div>
            </>
          )}

          {mode === "TAKEAWAY" && (
            <>
              <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
                <p className="flex justify-between text-slate-600">
                  <span>Token Number</span>
                  <span className="font-bold text-[#0D47A1]">
                    {tokenLoading ? "Assigning…" : form.tokenNumber || "—"}
                  </span>
                </p>
              </div>
              <div>
                <label className={labelCls}>Customer Name</label>
                <input
                  value={form.customerName ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, customerName: e.target.value }))}
                  placeholder="Walk-in"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone</label>
                <input
                  value={form.customerPhone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="10-digit mobile"
                  className={fieldCls}
                />
              </div>
            </>
          )}

          {mode === "DELIVERY" && (
            <>
              <div>
                <label className={labelCls}>Customer Name</label>
                <input
                  value={form.customerName ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, customerName: e.target.value }))}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone</label>
                <input
                  value={form.customerPhone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="Matches an existing customer -- auto-fills address"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Delivery Address</label>
                <textarea
                  value={form.deliveryAddress}
                  onChange={(e) => setForm((prev) => ({ ...prev, deliveryAddress: e.target.value }))}
                  placeholder="Full address with landmark"
                  className={`${fieldCls} h-20 resize-none py-2`}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isCod}
                  onChange={(e) => setForm((prev) => ({ ...prev, isCod: e.target.checked }))}
                  className="h-4 w-4"
                />
                Cash on Delivery (COD)
              </label>
            </>
          )}

          {mode === "ONLINE" && (
            <>
              <div>
                <label className={labelCls}>Aggregator Platform</label>
                <AggregatorPlatformCombobox
                  value={form.aggregatorPlatform}
                  options={onlinePlatformOptions}
                  onChange={(value) => setForm((prev) => ({ ...prev, aggregatorPlatform: value || null }))}
                />
              </div>
              <div>
                <label className={labelCls}>Platform Order ID</label>
                <input
                  value={form.platformOrderId}
                  onChange={(e) => setForm((prev) => ({ ...prev, platformOrderId: e.target.value }))}
                  placeholder="e.g. SWG-84213"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Rider Pickup PIN</label>
                <input
                  value={form.riderPickupPin}
                  onChange={(e) => setForm((prev) => ({ ...prev, riderPickupPin: e.target.value }))}
                  placeholder="4-digit handover PIN"
                  className={fieldCls}
                />
              </div>
            </>
          )}
        </div>

        <div className="flex gap-2 border-t border-[#E0E0E0] p-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!canConfirm}
            className="h-10 flex-1 rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

// Laundry > New Order (spec v5 section 9): mobile lookup, quick customer,
// garment tiles, services, per-kg lines, express, pay now, confirm & print.
// Prices and totals come from the server (preview); the draft survives a
// refresh (sessionStorage) and its request key makes a retry safe.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Minus, Plus, Printer, Search, Trash2, X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { type LaundryOrderType, type LaundryTrip, laundryApi, newRequestKey, type LaundryAny, type LaundryLineDraft, type LaundryOrderBody } from "../../services/laundry/laundryService";
import { LAUNDRY_COUNTRY_OPTIONS, isoForCountry, normalizeMobile } from "../../utils/laundryPhone";
import {
  isPrintablePayment, printLaundryReceipt, printLaundryTags, printPaymentReceipt, printTokenSlip, type PrintChannel,
} from "../../utils/laundryPrint";
import { LaundryShell, btnPrimary, btnSecondary, cardCls } from "./LaundryCommon";
import { money, narrow, slipWord, tokenSuffix } from "./laundryFormat";

const DRAFT_KEY = "laundry-new-order-draft";
const GROUP_LABELS: Record<string, string> = {
  men: "Men", women: "Women", kids: "Kids", household: "Household", footwear: "Footwear",
  accessories: "Accessories", other: "Other",
};

type Draft = {
  key: string;
  country: string;
  mobile: string;
  name: string;
  customerId: number | null;
  customerLabel: string;
  lines: LaundryLineDraft[];
  isExpress: boolean;
  promisedAt: string;
  discount: number;
  payMethod: string;
  payAmount: number;
  bankId: number | null;
  notes: string;
  addons?: { addon_id: number; line_ref?: string }[];
  orderType?: LaundryOrderType;
  pickup?: LaundryTrip;
  delivery?: LaundryTrip;
  offerId?: number | null;
  couponCode?: string;
};

const ORDER_TYPES: [LaundryOrderType, string][] = [
  ["walk_in", "Walk-in"], ["pickup", "Customer pickup"], ["delivery", "Home delivery"], ["pickup_delivery", "Pickup & delivery"],
];
const hasPickup = (t?: string) => t === "pickup" || t === "pickup_delivery";
const hasDelivery = (t?: string) => t === "delivery" || t === "pickup_delivery";

const CONDITION_TYPES = ["stain", "tear", "hole", "missing button", "colour fade", "burn", "shrink", "other"];
const CONDITION_PLACES = ["", "collar", "cuff", "front", "back", "sleeve", "pocket", "hem"];

const emptyDraft = (country: string): Draft => ({
  key: newRequestKey(), country, mobile: "", name: "", customerId: null, customerLabel: "", lines: [],
  isExpress: false, promisedAt: "", discount: 0, payMethod: "CASH", payAmount: 0, bankId: null, notes: "",
});

function loadDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export default function LaundryNewOrderPage() {
  const navigate = useNavigate();
  // Advance chosen: show the amount field even before an amount is typed.
  const [advanceMode, setAdvanceMode] = useState(false);
  const [boot, setBoot] = useState<LaundryAny>(null);
  const [bootError, setBootError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(loadDraft());
  const [group, setGroup] = useState("men");
  const [nextService, setNextService] = useState<number | "default">("default");
  const [lookup, setLookup] = useState<LaundryAny>(null);
  const [preview, setPreview] = useState<LaundryAny>(null);
  const [previewError, setPreviewError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<LaundryAny>(null);
  const [detailsFor, setDetailsFor] = useState<string | null>(null);
  const mobileRef = useRef<HTMLInputElement>(null);
  // Synchronous guard: a double click / Enter+F9 within one render sends exactly one request.
  const inFlight = useRef(false);

  useEffect(() => {
    laundryApi.bootstrap()
      .then((data: LaundryAny) => {
        setBoot(data);
        setDraft((current) => current ?? emptyDraft(isoForCountry(data.company_country)));
        const groups = Array.from(new Set((data.garments || []).map((g: LaundryAny) => g.group_code)));
        if (groups.length) setGroup(String(groups[0]));
      })
      .catch((error) => setBootError(apiErrorMessage(error, "Could not load Laundry settings.")));
  }, []);

  useEffect(() => {
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft]);

  const update = useCallback((patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d)), []);

  const services = useMemo(() => new Map<number, LaundryAny>((boot?.services || []).map((s: LaundryAny) => [s.id, s])), [boot]);
  const garments = useMemo(() => new Map<number, LaundryAny>((boot?.garments || []).map((g: LaundryAny) => [g.id, g])), [boot]);
  const priceFor = useCallback((serviceId: number, garmentId: number | null) => {
    const rows = (boot?.prices || []).filter((p: LaundryAny) => p.service_id === serviceId && (p.garment_type_id ?? null) === garmentId);
    const row = rows.find((p: LaundryAny) => p.branch_id) ?? rows.find((p: LaundryAny) => !p.branch_id);
    return row ? Number(row.rate) : null;
  }, [boot]);

  // Customer lookup by mobile (after 4 digits, debounced).
  useEffect(() => {
    if (!draft || draft.customerId) return;
    const digits = draft.mobile.replace(/\D/g, "");
    if (digits.length < 4) {
      setLookup(null);
      return;
    }
    const timer = window.setTimeout(() => {
      laundryApi.lookup(draft.mobile, draft.country).then(setLookup).catch(() => setLookup(null));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draft?.mobile, draft?.country, draft?.customerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = useMemo((): LaundryOrderBody | null => {
    if (!draft) return null;
    return {
      idempotency_key: draft.key,
      customer: draft.customerId
        ? { customer_id: draft.customerId, country_code: draft.country, mobile: draft.mobile || undefined }
        : { customer_id: null, country_code: draft.country, mobile: draft.mobile, name: draft.name },
      is_express: draft.isExpress,
      promised_at: draft.promisedAt || null,
      lines: draft.lines,
      addons: draft.addons ?? [],
      discount_amount: Number(draft.discount || 0),
      payment: { method: draft.payMethod, amount: Number(draft.payAmount || 0), bank_id: draft.bankId },
      notes: draft.notes || undefined,
      order_type: draft.orderType ?? "walk_in",
      pickup: hasPickup(draft.orderType) ? draft.pickup ?? {} : null,
      delivery: hasDelivery(draft.orderType) ? draft.delivery ?? {} : null,
      offer_id: draft.offerId ?? null,
      coupon_code: draft.couponCode?.trim() || null,
    };
  }, [draft]);

  // Offers that fit this draft (server decides eligibility and the discount).
  const [offers, setOffers] = useState<LaundryAny[]>([]);
  const [staff, setStaff] = useState<LaundryAny[]>([]);
  useEffect(() => {
    laundryApi.staff().then((d: LaundryAny) => setStaff(d || [])).catch(() => setStaff([]));
  }, []);
  useEffect(() => {
    if (!body || !body.lines.length) {
      setOffers([]);
      return;
    }
    const timer = window.setTimeout(() => {
      laundryApi.eligibleOffers({ ...body, offer_id: null, payment: { method: "CASH", amount: 0 } })
        .then((data: LaundryAny) => setOffers(data || []))
        .catch(() => setOffers([]));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [JSON.stringify(body?.lines), JSON.stringify(body?.addons), body?.is_express, body?.customer?.customer_id, body?.coupon_code]); // eslint-disable-line react-hooks/exhaustive-deps

  // Server preview is the price authority (debounced).
  useEffect(() => {
    if (!body || !body.lines.length) {
      setPreview(null);
      setPreviewError("");
      return;
    }
    const timer = window.setTimeout(() => {
      laundryApi.preview({ ...body, payment: { method: "CASH", amount: 0 } })
        .then((data: LaundryAny) => {
          setPreview(data);
          setPreviewError("");
        })
        .catch((error) => {
          setPreview(null);
          setPreviewError(apiErrorMessage(error, "Could not price this order."));
        });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [JSON.stringify(body?.lines), JSON.stringify(body?.addons), body?.is_express, body?.discount_amount, body?.customer?.customer_id, body?.offer_id, body?.coupon_code]); // eslint-disable-line react-hooks/exhaustive-deps

  const phone = draft && !draft.customerId ? normalizeMobile(draft.mobile, draft.country) : null;
  const total = Number(preview?.grand_total || 0);
  const canConfirm = !!draft && !!preview && !saving && draft.lines.length > 0 &&
    (draft.customerId !== null || (draft.name.trim().length >= 2 && !!phone?.ok)) &&
    Number(draft.payAmount) >= 0 && Number(draft.payAmount) <= total + 0.0001 &&
    (!hasPickup(draft.orderType) || (!!draft.pickup?.address?.trim() && !!draft.pickup?.date)) &&
    (draft.orderType !== "delivery" || !!draft.delivery?.address?.trim());

  const addGarment = (garment: LaundryAny) => {
    if (!draft) return;
    const serviceId = nextService === "default" ? garment.default_service_id : nextService;
    if (!serviceId || !services.has(serviceId)) {
      toast.error("Choose a service for this garment.");
      return;
    }
    const lines = [...draft.lines];
    const index = lines.findIndex((l) => l.garment_type_id === garment.id && l.service_id === serviceId);
    if (index >= 0) lines[index] = { ...lines[index], qty: Number(lines[index].qty) + 1 };
    else lines.push({ client_ref: `l${Date.now().toString(36)}${lines.length}`, garment_type_id: garment.id, service_id: serviceId, qty: 1 });
    update({ lines });
  };

  const addPerKg = (service: LaundryAny) => {
    if (!draft) return;
    update({ lines: [...draft.lines, { client_ref: `k${Date.now().toString(36)}`, garment_type_id: null, service_id: service.id, qty: 1, piece_count: 1 }] });
  };

  const setLine = (ref: string, patch: Partial<LaundryLineDraft>) =>
    draft && update({ lines: draft.lines.map((l) => (l.client_ref === ref ? { ...l, ...patch } : l)) });

  const recover = async (): Promise<LaundryAny> => {
    try {
      return await laundryApi.orderByKey(draft!.key);
    } catch {
      return null;
    }
  };

  const confirm = async () => {
    if (!draft || !body || !canConfirm || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const result = await laundryApi.confirm({ ...body, client_total: total });
      setSaved(result);
      sessionStorage.removeItem(DRAFT_KEY);
      setDraft(emptyDraft(draft.country));
      setAdvanceMode(false);
      setLookup(null);
      setPreview(null);
      toast.success(`Saved ${result.order.order_no}${tokenSuffix(result.order)}`);
    } catch (error: LaundryAny) {
      const status = error?.response?.status;
      if (!status) {
        const recovered = await recover();
        if (recovered) {
          setSaved(recovered);
          sessionStorage.removeItem(DRAFT_KEY);
          setDraft(emptyDraft(draft.country));
          toast.success(`Saved ${recovered.order.order_no}`);
          return;
        }
      }
      toast.error(apiErrorMessage(error, "The order was not saved."));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "F9" || (event.ctrlKey && event.key === "Enter")) {
        event.preventDefault();
        void confirm();
      }
      if (event.key === "F2") {
        event.preventDefault();
        mobileRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const doPrint = async (kind: "receipt" | "tags", channel: PrintChannel) => {
    if (!saved) return;
    const order = saved.order;
    const payload = saved.print;
    const ok = kind === "receipt" ? await printLaundryReceipt(payload, channel) : await printLaundryTags(payload, channel);
    await laundryApi.printEvent(order.id, { kind, result: ok ? (channel === "qz" ? "printed" : "browser") : "failed" });
    if (!ok) toast.error("Printing failed. Use Browser print, or reprint later from the order.");
  };

  // Customer token / order slip: printed for every new order, also when nothing is paid yet.
  const printSlip = async (channel: PrintChannel) => {
    if (!saved) return;
    const ok = await printTokenSlip(saved.print, channel);
    const kind = saved.order.token_mode === "single" ? "tags" : "slip";
    await laundryApi.printEvent(saved.order.id, { kind, result: ok ? (channel === "qz" ? "printed" : "browser") : "failed" });
    if (!ok) toast.error("Printing failed. Use Browser print, or reprint later from the order.");
  };

  // Receipt of the advance taken at intake; there is none for Pay Later.
  const intakePayment = (saved?.order?.payments || []).find((p: LaundryAny) => p.kind === "advance" && isPrintablePayment(p));
  const printIntakeReceipt = async (channel: PrintChannel) => {
    if (!saved || !intakePayment) return;
    const ok = await printPaymentReceipt(saved.print, intakePayment, channel);
    await laundryApi.printEvent(saved.order.id, { kind: "slip", result: ok ? (channel === "qz" ? "printed" : "browser") : "failed" });
    if (!ok) toast.error("Printing failed. Reprint it from the order's Payments list.");
  };

  if (bootError) {
    return <LaundryShell title="New Order"><div className="text-sm text-red-600">{bootError}</div></LaundryShell>;
  }
  if (!boot || !draft) {
    return <LaundryShell title="New Order"><div className="text-sm text-slate-500">Loading…</div></LaundryShell>;
  }
  if (!boot.settings?.seeded) {
    return (
      <LaundryShell title="New Order">
        <div className={cardCls}>
          Laundry is not set up yet. Open <b>Settings → Laundry Settings</b> and run <b>Set up defaults</b>, then enter prices in
          <b> Laundry Masters → Price List</b>.
        </div>
      </LaundryShell>
    );
  }

  const groups = Array.from(new Set((boot.garments || []).map((g: LaundryAny) => g.group_code))) as string[];
  const perKgServices = (boot.services || []).filter((s: LaundryAny) => s.pricing_basis === "per_kg");
  const unitServices = (boot.services || []).filter((s: LaundryAny) => s.pricing_basis === "per_unit");
  const previewLine = (ref: string) => (preview?.lines || []).find((l: LaundryAny) => l.client_ref === ref);
  const modes = boot.payment?.modes || [];
  const needsBank = modes.find((m: LaundryAny) => m.code === draft.payMethod)?.needs_bank;
  const canDiscount = (boot.permissions || []).includes("LAUNDRY_DISCOUNT");
  const canOverride = (boot.permissions || []).includes("LAUNDRY_PRICE_OVERRIDE");

  return (
    <LaundryShell
      title="New Order"
      subtitle={`${boot.settings?.token_mode === "none" ? "" : `Token today: ${String(boot.tokens_today ?? 0).padStart(boot.settings?.token_digits || 3, "0")} · `}F2 lookup · F9 confirm`}
      actions={<button type="button" className={btnSecondary} onClick={() => { setDraft(emptyDraft(draft.country)); setSaved(null); setLookup(null); }}>Clear</button>}
    >
      {saved ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm">
          <span className="font-semibold text-green-800">Saved: {saved.order.order_no}{tokenSuffix(saved.order)}</span>
          <span className="text-green-800">Balance {money(saved.order.invoice?.balance)}</span>
          <span className="text-green-800">{intakePayment ? `Paid ${money(intakePayment.amount)}` : "Pay later"}</span>
          <button type="button" className={btnPrimary} onClick={() => void printSlip("browser")}>
            <Printer size={14} /> {saved.order.token_display ? "Print token" : "Print order slip"}
          </button>
          {intakePayment ? (
            <button type="button" className={btnSecondary} onClick={() => void printIntakeReceipt("browser")}><Printer size={14} /> Payment receipt</button>
          ) : null}
          {saved.order.token_mode === "category" || saved.order.token_mode === "piece" ? (
            <button type="button" className={btnSecondary} onClick={() => doPrint("tags", "browser")}><Printer size={14} /> {slipWord(saved.order)}</button>
          ) : null}
          <button type="button" className={btnSecondary}
            onClick={async () => { await printSlip("qz"); if (intakePayment) await printIntakeReceipt("qz"); }}>Print with QZ Tray</button>
          <button type="button" className={btnSecondary} onClick={() => navigate(`/laundry/orders/${saved.order.id}`)}>Open order</button>
          <button type="button" className="ml-auto text-green-800" aria-label="Close" onClick={() => setSaved(null)}><X size={16} /></button>
        </div>
      ) : null}

      <div className={`${cardCls} mb-3`}>
        <StepTitle n={1} title="Customer" hint="Type the mobile number. A saved customer appears below; tap to choose." />
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-44">
            <label className="mb-1 block text-xs font-medium text-slate-600">Country code</label>
            <select className={selectCls} value={draft.country} onChange={(e) => update({ country: e.target.value })} disabled={!!draft.customerId}>
              {LAUNDRY_COUNTRY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="min-w-[220px] flex-1">
            <label className="mb-1 block text-xs font-medium text-slate-600">Mobile number <span className="text-red-500">*</span></label>
            <div className="relative">
              <Search size={14} className="absolute left-2 top-2.5 text-slate-400" />
              <input ref={mobileRef} autoFocus className={`${inputCls} pl-7`} value={draft.mobile} placeholder="Mobile number (F2)"
                disabled={!!draft.customerId} onChange={(e) => update({ mobile: e.target.value })} />
            </div>
          </div>
          {draft.customerId ? (
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <span className="font-semibold text-[#102c57]">{draft.customerLabel}</span>
              <button type="button" className={btnSecondary} onClick={() => update({ customerId: null, customerLabel: "", mobile: "", name: "" })}>Change</button>
            </div>
          ) : (
            <div className="min-w-[220px] flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">Name (new customer) <span className="text-red-500">*</span></label>
              <input className={inputCls} value={draft.name} placeholder="Customer name" onChange={(e) => update({ name: e.target.value })} />
            </div>
          )}
        </div>
        {!draft.customerId && draft.mobile && phone && !phone.ok ? <p className="mt-1 text-xs text-red-600">{phone.error}</p> : null}
        {!draft.customerId && draft.mobile && phone?.ok && draft.name.trim().length < 2 ? (
          <p className="mt-1 text-xs text-red-600">Customer name is required for a new customer.</p>
        ) : null}
        {!draft.customerId && (lookup?.customers || []).length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {lookup.customers.map((c: LaundryAny) => (
              <button key={c.id} type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:border-[#0146AD]"
                onClick={() => update({ customerId: c.id, customerLabel: `${c.name} · ${c.mobile || ""}`, mobile: c.mobile || draft.mobile })}>
                <div className="font-semibold text-[#102c57]">{c.name}</div>
                <div className="text-slate-500">{c.mobile} · {c.pending_orders} open order(s){Number(c.balance) > 0 ? ` · due ${money(c.balance)}` : ""}</div>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className={cardCls}>
          <StepTitle n={2} title="Clothes" hint="Choose a group, then tap each garment. Tap again to add one more." />
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {groups.map((g) => (
              <button key={g} type="button" onClick={() => setGroup(g)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${group === g ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 bg-white text-[#102c57]"}`}>
                {GROUP_LABELS[g] ?? g}
              </button>
            ))}
            <div className="ml-auto w-56">
              <label className="mb-0.5 block text-[11px] text-slate-500">Service for the next garment</label>
              <select className={selectCls} aria-label="Service for the next garment" value={String(nextService)} onChange={(e) => setNextService(e.target.value === "default" ? "default" : Number(e.target.value))}>
                <option value="default">Usual service of the garment</option>
                {unitServices.map((s: LaundryAny) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {(boot.garments || []).filter((g: LaundryAny) => g.group_code === group).map((g: LaundryAny) => {
              const serviceId = nextService === "default" ? g.default_service_id : nextService;
              const price = serviceId ? priceFor(serviceId, g.id) : null;
              return (
                <button key={g.id} type="button" onClick={() => addGarment(g)}
                  className="flex min-h-[72px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-center shadow-sm hover:border-[#0146AD] active:scale-[0.98]">
                  <span className="text-sm font-semibold text-[#102c57]">{g.name}</span>
                  <span className={`text-xs ${price === null ? "text-red-500" : "text-slate-500"}`}>{price === null ? "no price" : money(price)}</span>
                </button>
              );
            })}
          </div>
          {perKgServices.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {perKgServices.map((s: LaundryAny) => (
                <button key={s.id} type="button" className={btnSecondary} onClick={() => addPerKg(s)}><Plus size={14} /> {s.name}</button>
              ))}
            </div>
          ) : null}
        </div>

        <div className={`${cardCls} flex flex-col gap-2`}>
          <StepTitle n={3} title="Order and payment" />
          {draft.lines.length === 0 ? <p className="rounded-md bg-slate-50 p-3 text-center text-sm text-slate-500">No clothes added yet. Tap garments on the left.</p> : null}
          {draft.lines.map((line) => {
            const service = services.get(line.service_id);
            const garment = line.garment_type_id ? garments.get(line.garment_type_id) : null;
            const priced = previewLine(line.client_ref);
            const perKg = service?.pricing_basis === "per_kg";
            return (
              <div key={line.client_ref} className="rounded-lg border border-slate-200 p-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 text-sm font-semibold text-[#102c57]">{garment ? garment.name : service?.name}</div>
                  <span className="text-sm font-semibold">{priced ? money(priced.amount) : "-"}</span>
                  <button type="button" aria-label="Remove line" className="text-slate-400 hover:text-red-600"
                    onClick={() => update({ lines: draft.lines.filter((l) => l.client_ref !== line.client_ref) })}><Trash2 size={14} /></button>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {!perKg ? (
                    <>
                      <select className={`${narrow(selectCls)} h-8 w-40`} value={line.service_id}
                        onChange={(e) => setLine(line.client_ref, { service_id: Number(e.target.value) })}>
                        {unitServices.map((s: LaundryAny) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                      <button type="button" className={btnSecondary} aria-label="Less" onClick={() => line.qty > 1 && setLine(line.client_ref, { qty: Number(line.qty) - 1 })}><Minus size={12} /></button>
                      <input className={`${narrow(inputCls)} h-8 w-14 text-center`} value={line.qty} inputMode="numeric"
                        onChange={(e) => setLine(line.client_ref, { qty: Math.max(1, Math.min(200, Number(e.target.value.replace(/\D/g, "")) || 1)) })} />
                      <button type="button" className={btnSecondary} aria-label="More" onClick={() => setLine(line.client_ref, { qty: Number(line.qty) + 1 })}><Plus size={12} /></button>
                    </>
                  ) : (
                    <>
                      <input className={`${narrow(inputCls)} h-8 w-24`} value={line.qty} inputMode="decimal" aria-label="Weight in kg"
                        onChange={(e) => setLine(line.client_ref, { qty: Number(e.target.value) || 0 })} /> <span className="text-xs">kg</span>
                      <input className={`${narrow(inputCls)} h-8 w-16`} value={line.piece_count ?? 1} inputMode="numeric" aria-label="Bags"
                        onChange={(e) => setLine(line.client_ref, { piece_count: Math.max(1, Number(e.target.value) || 1) })} /> <span className="text-xs">bags</span>
                    </>
                  )}
                  <span className="text-xs text-slate-500">{priced ? `${priced.piece_count} pcs × ${money(priced.rate)}` : ""}</span>
                  {!perKg ? (
                    <button type="button" className="ml-auto text-xs font-semibold text-[#0146AD]"
                      onClick={() => setDetailsFor(detailsFor === line.client_ref ? null : line.client_ref)}>
                      Notes{(line.pieces || []).length ? ` (${(line.pieces || []).length})` : ""}
                    </button>
                  ) : null}
                </div>
                {detailsFor === line.client_ref ? (
                  <PieceNotes line={line} pieceCount={priced?.piece_count ?? Number(line.qty)}
                    onChange={(pieces) => setLine(line.client_ref, { pieces })} />
                ) : null}
                {canOverride && detailsFor === line.client_ref ? (
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                    <span className="text-slate-500">Change rate:</span>
                    <input className={`${narrow(inputCls)} h-7 w-24`} inputMode="decimal" aria-label="Changed rate" value={line.rate ?? ""}
                      onChange={(e) => setLine(line.client_ref, { rate: e.target.value === "" ? null : Number(e.target.value) })} />
                    <input className={`${narrow(inputCls)} h-7 min-w-[160px] flex-1`} placeholder="Reason (required)" value={line.override_reason ?? ""}
                      onChange={(e) => setLine(line.client_ref, { override_reason: e.target.value })} />
                  </div>
                ) : null}
              </div>
            );
          })}
          {(boot.addons || []).length && draft.lines.length ? (
            <div className="flex flex-wrap items-center gap-1 text-xs">
              <span className="text-slate-500">Add-on:</span>
              {(boot.addons || []).map((a: LaundryAny) => {
                const active = (draft.addons ?? []).some((x) => x.addon_id === a.id);
                return (
                  <button key={a.id} type="button"
                    className={`rounded-full border px-2 py-0.5 ${active ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 text-[#102c57]"}`}
                    onClick={() => update({ addons: active ? (draft.addons ?? []).filter((x) => x.addon_id !== a.id)
                      : [...(draft.addons ?? []), { addon_id: a.id }] })}>
                    {a.name}{Number(a.rate) ? ` ${money(a.rate)}` : ""}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="border-t border-slate-200 pt-2">
            <div className="mb-1 text-xs font-medium text-slate-600">Order type</div>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" role="radiogroup" aria-label="Order type">
              {ORDER_TYPES.map(([key, label]) => {
                const active = (draft.orderType ?? "walk_in") === key;
                return (
                  <button key={key} type="button" role="radio" aria-checked={active}
                    className={`h-9 rounded-md border text-xs font-semibold ${active ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 bg-white text-[#102c57]"}`}
                    onClick={() => update({ orderType: key })}>{label}</button>
                );
              })}
            </div>
            {hasPickup(draft.orderType) ? (
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-2">
                <div className="col-span-2 text-xs font-semibold text-[#102c57]">Pickup</div>
                <input className={`${inputCls} col-span-2`} placeholder="Pickup address *" value={draft.pickup?.address ?? ""}
                  onChange={(e) => update({ pickup: { ...draft.pickup, address: e.target.value } })} />
                <input type="date" className={inputCls} aria-label="Pickup date" value={draft.pickup?.date ?? ""}
                  onChange={(e) => update({ pickup: { ...draft.pickup, date: e.target.value } })} />
                <input className={inputCls} placeholder="Time slot (e.g. 10-12)" value={draft.pickup?.slot ?? ""}
                  onChange={(e) => update({ pickup: { ...draft.pickup, slot: e.target.value } })} />
                <input className={inputCls} placeholder="Contact number" value={draft.pickup?.contact ?? ""}
                  onChange={(e) => update({ pickup: { ...draft.pickup, contact: e.target.value } })} />
                <select className={selectCls} aria-label="Pickup staff" value={draft.pickup?.staff_id ?? ""}
                  onChange={(e) => update({ pickup: { ...draft.pickup, staff_id: e.target.value ? Number(e.target.value) : null } })}>
                  <option value="">Staff (optional)</option>{staff.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <input className={`${inputCls} col-span-2`} placeholder="Pickup notes" value={draft.pickup?.notes ?? ""}
                  onChange={(e) => update({ pickup: { ...draft.pickup, notes: e.target.value } })} />
              </div>
            ) : null}
            {hasDelivery(draft.orderType) ? (
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-2">
                <div className="col-span-2 text-xs font-semibold text-[#102c57]">Delivery</div>
                <input className={`${inputCls} col-span-2`} placeholder={hasPickup(draft.orderType) ? "Delivery address (blank = pickup address)" : "Delivery address *"}
                  value={draft.delivery?.address ?? ""} onChange={(e) => update({ delivery: { ...draft.delivery, address: e.target.value } })} />
                <input type="date" className={inputCls} aria-label="Delivery date" value={draft.delivery?.date ?? ""}
                  onChange={(e) => update({ delivery: { ...draft.delivery, date: e.target.value } })} />
                <input className={inputCls} placeholder="Time slot" value={draft.delivery?.slot ?? ""}
                  onChange={(e) => update({ delivery: { ...draft.delivery, slot: e.target.value } })} />
                <select className={selectCls} aria-label="Delivery staff" value={draft.delivery?.staff_id ?? ""}
                  onChange={(e) => update({ delivery: { ...draft.delivery, staff_id: e.target.value ? Number(e.target.value) : null } })}>
                  <option value="">Staff (optional)</option>{staff.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <input className={inputCls} placeholder="Delivery notes" value={draft.delivery?.notes ?? ""}
                  onChange={(e) => update({ delivery: { ...draft.delivery, notes: e.target.value } })} />
              </div>
            ) : null}
          </div>
          {previewError ? <p className="text-xs text-red-600">{previewError}</p> : null}
          <div className="mt-1 space-y-1 border-t border-slate-200 pt-2 text-sm">
            <label className="flex items-center gap-2 font-medium text-[#102c57]">
              <input type="checkbox" checked={draft.isExpress} disabled={!boot.settings?.express_enabled}
                onChange={(e) => update({ isExpress: e.target.checked })} /> Express service (faster, extra charge)
            </label>
            <div className="flex justify-between text-xs text-slate-600">
              <span>{preview?.is_express ? "Express" : "Normal"} · ready by {draft.promisedAt
                ? draft.promisedAt.replace("T", " ")
                : preview ? new Date(Date.now() + Number(preview.max_tat_hours || 0) * 3600000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "-"}</span>
              {Number(preview?.express_extra) ? <span>Express charge {money(preview.express_extra)}</span> : null}
            </div>
            <div className="flex justify-between"><span>Total pieces</span><span className="font-semibold">{preview?.pieces_total ?? 0}</span></div>
            <div className="flex justify-between"><span>Sub-total</span><span>{money(preview?.sub_total)}</span></div>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2"><span>Offer</span>
                <select className={`${narrow(selectCls)} h-8 w-48`} aria-label="Offer" value={draft.offerId ?? ""}
                  onChange={(e) => update({ offerId: e.target.value ? Number(e.target.value) : null, discount: 0 })}>
                  <option value="">No offer</option>
                  {offers.map((o) => (
                    <option key={o.id} value={o.id} disabled={!o.eligible}>
                      {o.name}{o.eligible ? ` (-${money(o.discount)})` : ` - ${o.reason}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2"><span className="text-xs text-slate-500">Coupon code</span>
                <input className={`${narrow(inputCls)} h-8 w-48 uppercase`} value={draft.couponCode ?? ""} placeholder="Type code"
                  onChange={(e) => update({ couponCode: e.target.value.toUpperCase(), offerId: null })} /></div>
              {preview?.offer ? (
                <div className="flex justify-between text-green-700"><span>{preview.offer.name}</span><span>-{money(preview.offer.discount)}</span></div>
              ) : null}
            </div>
            {canDiscount && !draft.offerId && !draft.couponCode ? (
              <div className="flex items-center justify-between gap-2"><span>Discount</span>
                <input className={`${narrow(inputCls)} h-8 w-28 text-right`} value={draft.discount} inputMode="decimal"
                  onChange={(e) => update({ discount: Number(e.target.value) || 0 })} /></div>
            ) : null}
            <div className="flex justify-between"><span>Tax ({preview?.tax_mode === "exclusive" ? "excl" : "incl"})</span><span>{money(preview?.tax_amount)}</span></div>
            <div className="flex justify-between text-base font-bold text-[#102c57]"><span>Total</span><span>{money(total)}</span></div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Delivery date (optional, else the usual time)</label>
            <input type="datetime-local" className={inputCls} value={draft.promisedAt} onChange={(e) => update({ promisedAt: e.target.value })} />
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-slate-600">Payment</div>
            <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Payment">
              {([["later", "Pay later"], ["full", "Pay full"], ["part", "Advance"]] as const).map(([key, label]) => {
                const choice = Number(draft.payAmount || 0) <= 0 ? "later" : Number(draft.payAmount) >= total && total > 0 ? "full" : "part";
                const active = choice === key || (key === "part" && advanceMode && choice !== "full" && choice !== "later");
                return (
                  <button key={key} type="button" role="radio" aria-checked={active}
                    className={`h-9 rounded-md border text-sm font-semibold ${active ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 bg-white text-[#102c57]"}`}
                    onClick={() => {
                      setAdvanceMode(key === "part");
                      update({ payAmount: key === "later" ? 0 : key === "full" ? total : Math.min(Number(draft.payAmount || 0), total) });
                    }}>
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          {Number(draft.payAmount || 0) > 0 || advanceMode ? (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Amount received now</label>
              <input className={inputCls} value={draft.payAmount} inputMode="decimal" aria-label="Amount paid now"
                onChange={(e) => update({ payAmount: Number(e.target.value) || 0 })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Paid by</label>
              <select className={selectCls} value={draft.payMethod} onChange={(e) => update({ payMethod: e.target.value, bankId: null })}>
                {modes.map((m: LaundryAny) => <option key={m.code} value={m.code}>{m.label}</option>)}
              </select>
            </div>
            {needsBank ? (
              <select className={`${selectCls} col-span-2`} value={draft.bankId ?? ""} onChange={(e) => update({ bankId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Choose bank account</option>
                {(boot.payment?.banks || []).map((b: LaundryAny) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            ) : null}
          </div>
          ) : null}
          <div className="flex justify-between text-sm font-semibold"><span>Balance to collect later</span><span>{money(Math.max(total - Number(draft.payAmount || 0), 0))}</span></div>
          <button type="button" className={`${btnPrimary} h-11 text-base`} disabled={!canConfirm || (needsBank && Number(draft.payAmount || 0) > 0 && !draft.bankId)} onClick={() => void confirm()}>
            {saving ? "Saving…" : "Save order (F9)"}
          </button>
          <p className="text-center text-[11px] text-slate-500">After saving, print the customer token.</p>
        </div>
      </div>
    </LaundryShell>
  );
}

type PieceNote = NonNullable<LaundryLineDraft["pieces"]>[number];

// Pre-existing condition notes per piece (spec section 9.4): printed on the receipt under
// "Noted at receipt (pre-existing)" and on the tag.
function PieceNotes({ line, pieceCount, onChange }: { line: LaundryLineDraft; pieceCount: number; onChange: (p: PieceNote[]) => void }) {
  const pieces = line.pieces || [];
  const setPiece = (seq: number, patch: Partial<PieceNote>) => {
    const current = pieces.find((p) => p.seq === seq) ?? { seq };
    const next = { ...current, ...patch };
    const empty = !next.colour && !next.brand && !(next.conditions || []).length;
    onChange(empty ? pieces.filter((p) => p.seq !== seq) : [...pieces.filter((p) => p.seq !== seq), next].sort((a, b) => a.seq - b.seq));
  };
  return (
    <div className="mt-2 space-y-1 rounded-md bg-slate-50 p-2">
      {Array.from({ length: Math.min(pieceCount, 30) }, (_, i) => i + 1).map((seq) => {
        const piece = pieces.find((p) => p.seq === seq);
        const condition = piece?.conditions?.[0];
        return (
          <div key={seq} className="flex flex-wrap items-center gap-1 text-xs">
            <span className="w-8 font-semibold text-[#102c57]">#{String(seq).padStart(2, "0")}</span>
            <input className={`${narrow(inputCls)} h-7 w-20`} placeholder="Colour" value={piece?.colour ?? ""}
              onChange={(e) => setPiece(seq, { colour: e.target.value })} />
            <select className={`${narrow(selectCls)} h-7 w-32`} value={condition?.type ?? ""} aria-label={`Condition piece ${seq}`}
              onChange={(e) => setPiece(seq, { conditions: e.target.value ? [{ type: e.target.value, location: condition?.location || undefined }] : [] })}>
              <option value="">No issue</option>
              {CONDITION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            {condition ? (
              <select className={`${narrow(selectCls)} h-7 w-24`} value={condition.location ?? ""} aria-label={`Location piece ${seq}`}
                onChange={(e) => setPiece(seq, { conditions: [{ type: condition.type, location: e.target.value || undefined }] })}>
                {CONDITION_PLACES.map((l) => <option key={l} value={l}>{l || "where?"}</option>)}
              </select>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function StepTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#102c57]">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0146AD] text-[11px] text-white">{n}</span>
        {title}
      </div>
      {hint ? <p className="ml-7 text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}

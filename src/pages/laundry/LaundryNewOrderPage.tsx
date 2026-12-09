// Laundry > New Order (spec v5 section 9): mobile lookup, quick customer,
// garment tiles, services, per-kg lines, pay now, confirm & print.
// Prices and totals come from the server (preview); the draft survives a
// refresh (sessionStorage) and its request key makes a retry safe.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Baby, Footprints, Gem, House, LayoutGrid, Minus, Package, Pencil, Plus, Shirt, User, UserRound, Search, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { type LaundryOrderType, type LaundryTrip, laundryApi, newRequestKey, type LaundryAny, type LaundryLineDraft, type LaundryOrderBody } from "../../services/laundry/laundryService";
import { dialCodeFor, isoForCountry, normalizeMobile } from "../../utils/laundryPhone";
import { LaundryShell, btnPrimary, btnSecondary, cardCls } from "./LaundryCommon";
import LaundryPaymentBox from "./LaundryPaymentBox";
import { serviceTones } from "./laundryServiceColors";
import { GarmentIcon } from "./LaundryGarmentIcon";
import { garmentIconKey } from "./laundryGarmentIcons";
import { playErrorSound, playSuccessSound, playTapSound, posSoundOn, setPosSound } from "../../utils/clickSound";
import { RefundCreditDialog } from "./LaundryRefundDialogs";
import { money, narrow, tokenSuffix, CONDITION_PLACES, CONDITION_TYPES } from "./laundryFormat";
import { printOrderReceipt, printTokenSlip, type PrintChannel } from "../../utils/laundryPrint";
import { connectQzQuietly, qzConnected } from "../../utils/PrintService";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";

import Select from "../../components/common/Select";
import DecimalInput from "../../components/common/DecimalInput";
import { roundNearest, settledWithin } from "../../utils/money";
const DRAFT_KEY = "laundry-new-order-draft";
const GROUP_ICONS: Record<string, typeof Shirt> = {
  all: LayoutGrid, men: User, women: UserRound, kids: Baby, household: House, footwear: Footprints, accessories: Gem, other: Package,
};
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
  newCustomer?: boolean;
  customerDue?: number;    // whole customer account (ERP ledger) when picked
  customerCredit?: number;
  useCredit?: boolean;
  lines: LaundryLineDraft[];
  promisedAt: string;
  discount: number;
  payMethod: string;
  payAmount: number;
  bankId: number | null;
  notes: string;
  addons?: { addon_id: number; line_ref?: string }[];
  extraCharges?: { name: string; amount: string }[];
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
const FEE_PICKUP = "Pickup fee";
const FEE_DELIVERY = "Delivery fee";
// Pickup / delivery fees are typed in the trip popup and billed as extra-charge lines. Empty or 0 adds nothing.
const withTripFees = (charges: { name: string; amount: string }[], type: string | undefined, pickupFee: string, deliveryFee: string) => {
  const rest = charges.filter((c) => c.name !== FEE_PICKUP && c.name !== FEE_DELIVERY);
  const fees: { name: string; amount: string }[] = [];
  if (hasPickup(type) && Number(pickupFee) > 0) fees.push({ name: FEE_PICKUP, amount: String(Number(pickupFee)) });
  if (hasDelivery(type) && Number(deliveryFee) > 0) fees.push({ name: FEE_DELIVERY, amount: String(Number(deliveryFee)) });
  return [...fees, ...rest].slice(0, 5);
};


const emptyDraft = (country: string): Draft => ({
  key: newRequestKey(), country, mobile: "", name: "", customerId: null, customerLabel: "", lines: [],
  promisedAt: "", discount: 0, payMethod: "CASH", payAmount: 0, bankId: null, notes: "",
});

function loadDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    const saved = raw ? (JSON.parse(raw) as Draft) : null;
    // A half-filled "new customer" from an older draft goes back to walk-in.
    if (saved?.newCustomer && !(saved.name?.trim().length >= 2 && saved.mobile?.trim())) return { ...saved, newCustomer: false, orderType: "walk_in" };
    return saved;
  } catch {
    return null;
  }
}

export default function LaundryNewOrderPage({ toolbar }: { toolbar?: ReactNode } = {}) {
  const navigate = useNavigate();
  // Advance chosen: show the amount field even before an amount is typed.
  const [boot, setBoot] = useState<LaundryAny>(null);
  const [bootError, setBootError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(loadDraft());
  const [group, setGroup] = useState("all");
  const [itemQuery, setItemQuery] = useState("");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<LaundryAny[]>([]);
  const [nextService, setNextService] = useState<number | "default">("default");
  const [payOpen, setPayOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [pm, setPm] = useState<{ amount: number; method: string; bankId: number | null }>({ amount: 0, method: "CASH", bankId: null });
  const [custModal, setCustModal] = useState(false);
  const [optsOpen, setOptsOpen] = useState(false);
  const [viewAll, setViewAll] = useState(false);
  // Counter sounds, remembered on this device.
  const [soundOn, setSoundOn] = useState(posSoundOn);
  const sound = (play: () => void) => { if (soundOn) play(); };
  // Pickup / delivery details are filled in a popup, not inside the cart.
  const [tripFor, setTripFor] = useState<LaundryOrderType | null>(null);
  const [tripEdit, setTripEdit] = useState<{ pickup: LaundryTrip; delivery: LaundryTrip }>({ pickup: {}, delivery: {} });
  const [tripFee, setTripFee] = useState({ pickup: "", delivery: "" });
  const [tripTried, setTripTried] = useState(false);
  const [pendingTrip, setPendingTrip] = useState<LaundryOrderType | null>(null);
  const [mName, setMName] = useState("");
  const [mMobile, setMMobile] = useState("");
  const [mMatches, setMMatches] = useState<LaundryAny[]>([]);
  const [preview, setPreview] = useState<LaundryAny>(null);
  const [previewError, setPreviewError] = useState("");
  const [saving, setSaving] = useState(false);
  const permissions = useAuthStore((s) => s.permissions);
  // Price pencil on each garment. The price list lets staff change their own branch's rates only.
  const canEditPrices = hasPermission(permissions, "LAUNDRY_MASTERS");
  const [detailsFor, setDetailsFor] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // Synchronous guard: a double click / Enter+F9 within one render sends exactly one request.
  const inFlight = useRef(false);

  useEffect(() => {
    laundryApi.bootstrap()
      .then((data: LaundryAny) => {
        setBoot(data);
        if (data?.settings?.tag_print_mode === "receipt_printer") void connectQzQuietly();
        setDraft((current) => current ?? emptyDraft(isoForCountry(data.company_country)));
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

  const body = useMemo((): LaundryOrderBody | null => {
    if (!draft) return null;
    return {
      idempotency_key: draft.key,
      customer: draft.customerId
        ? { customer_id: draft.customerId, country_code: draft.country, mobile: draft.mobile || undefined }
        : !draft.newCustomer
          ? { customer_id: null, walk_in: true, country_code: draft.country }
          : { customer_id: null, country_code: draft.country, mobile: draft.mobile, name: draft.name },
      promised_at: null,
      lines: draft.lines,
      addons: draft.addons ?? [],
      // Rows left completely empty are skipped; a half-filled row goes to the server, which says what is missing.
      extra_charges: (draft.extraCharges ?? []).filter((c) => c.name.trim() || c.amount.trim())
        .map((c) => ({ name: c.name.trim(), amount: Number(c.amount) || 0 })),
      discount_amount: Number(draft.discount || 0),
      payment: { method: draft.payMethod, amount: Number(draft.payAmount || 0), bank_id: draft.bankId, use_credit: 0 },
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
  }, [JSON.stringify(body?.lines), JSON.stringify(body?.addons), JSON.stringify(body?.extra_charges), body?.customer?.customer_id, body?.coupon_code]); // eslint-disable-line react-hooks/exhaustive-deps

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
  }, [JSON.stringify(body?.lines), JSON.stringify(body?.addons), JSON.stringify(body?.extra_charges), body?.discount_amount, body?.customer?.customer_id, body?.offer_id, body?.coupon_code]); // eslint-disable-line react-hooks/exhaustive-deps

  const phone = draft && !draft.customerId ? normalizeMobile(draft.mobile, draft.country) : null;
  const total = Number(preview?.grand_total || 0);
  // Customer credit applied to this order (whole account credit, at most the order total).
  const creditUsed = draft?.customerId && draft.useCredit
    ? roundNearest(Math.min(Number(draft.customerCredit || 0), total)) : 0;
  const isWalkIn = !!draft && !draft.customerId && !draft.newCustomer;
  const canConfirm = !!draft && !!preview && !saving && draft.lines.length > 0 &&
    (draft.customerId !== null || (isWalkIn
      ? (draft.orderType ?? "walk_in") === "walk_in"
      : draft.name.trim().length >= 2 && !!phone?.ok)) &&
    Number(draft.payAmount) >= 0 && Number(draft.payAmount) <= total + 0.0001 &&
    (!hasPickup(draft.orderType) || (!!draft.pickup?.address?.trim() && !!draft.pickup?.date)) &&
    (draft.orderType !== "delivery" || !!draft.delivery?.address?.trim());

  // Intake only gives a token. Payment is taken later from Orders (Bill), so nothing is paid here.
  useEffect(() => {
    if (draft && Number(draft.payAmount || 0) !== 0) update({ payAmount: 0 });
  }, [draft?.payAmount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Customer search box (mobile digits or name), debounced.
  useEffect(() => {
    const text = q.trim();
    const numeric = /^[\d+\s-]+$/.test(text);
    if (numeric ? text.replace(/\D/g, "").length < 4 : text.length < 3) {
      setFound([]);
      return;
    }
    const timer = window.setTimeout(() => {
      laundryApi.lookup(text, draft?.country || "IN").then((data: LaundryAny) => setFound(data?.customers || [])).catch(() => setFound([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [q, draft?.country]);

  // Simple "new customer" form: mobile + name. The customer is created with the order at checkout.
  const mPhone = normalizeMobile(mMobile, draft?.country);
  useEffect(() => {
    if (!custModal || !mPhone.ok) {
      setMMatches([]);
      return;
    }
    const timer = window.setTimeout(() => {
      laundryApi.lookup(mMobile, draft?.country || "IN").then((data: LaundryAny) => {
        const national = mPhone.ok ? mPhone.national : "";
        setMMatches((data?.customers || []).filter((c: LaundryAny) => String(c.mobile || "").replace(/\D/g, "").endsWith(national)));
      }).catch(() => setMMatches([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [custModal, mMobile, draft?.country]); // eslint-disable-line react-hooks/exhaustive-deps

  const openCustModal = () => {
    const text = q.trim();
    const numeric = /^[\d+\s-]+$/.test(text);
    setMMobile(numeric ? text : "");
    setMName(numeric ? "" : text);
    setQ("");
    setFound([]);
    setCustModal(true);
  };
  const closeCustModal = () => {
    setCustModal(false);
    // Pickup/delivery needs a customer: without one, go back to walk-in.
    setDraft((d) => (d && !d.customerId && !(d.newCustomer && d.name.trim().length >= 2) ? { ...d, newCustomer: false, orderType: "walk_in", extraCharges: withTripFees(d.extraCharges ?? [], "walk_in", "", "") } : d));
  };
  const saveNewCustomer = () => {
    if (!mPhone.ok || mName.trim().length < 2) return;
    update({ newCustomer: true, mobile: mMobile.trim(), name: mName.trim(), customerId: null, customerLabel: "" });
    setCustModal(false);
  };

  const openTrip = (type: LaundryOrderType) => {
    if (!draft) return;
    setTripEdit({ pickup: { contact: draft.mobile || "", ...(draft.pickup ?? {}) }, delivery: { ...(draft.delivery ?? {}) } });
    const feeOf = (name: string) => (draft.extraCharges ?? []).find((c) => c.name === name)?.amount ?? "";
    // A trip being added starts with this branch's default fee; one already on the order keeps what was typed.
    const usual = (value: unknown) => (Number(value) > 0 ? String(Number(value)) : "");
    setTripFee({
      pickup: hasPickup(draft.orderType) ? feeOf(FEE_PICKUP) : usual(boot?.settings?.pickup_fee),
      delivery: hasDelivery(draft.orderType) ? feeOf(FEE_DELIVERY) : usual(boot?.settings?.delivery_fee),
    });
    setTripTried(false);
    setTripFor(type);
  };
  const chooseOrderType = (type: LaundryOrderType) => {
    if (!draft) return;
    if (type === "walk_in") {
      update({ orderType: "walk_in", extraCharges: withTripFees(draft.extraCharges ?? [], "walk_in", "", "") });
      return;
    }
    if (!draft.customerId && !draft.newCustomer) {
      // A customer comes first; the pickup / delivery popup opens right after.
      setPendingTrip(type);
      setCustModal(true);
      return;
    }
    openTrip(type);
  };
  useEffect(() => {
    if (!pendingTrip || custModal) return;
    if (draft?.customerId || draft?.newCustomer) openTrip(pendingTrip);
    setPendingTrip(null);
  }, [pendingTrip, custModal, draft?.customerId, draft?.newCustomer]); // eslint-disable-line react-hooks/exhaustive-deps

  // Home-country numbers are shown without the country code (+91 is added automatically).
  const localMobile = (m: string | null | undefined) => {
    const text = String(m || "");
    const dial = dialCodeFor(draft?.country);
    return dial && text.startsWith(`+${dial}`) ? text.slice(dial.length + 1) : text;
  };

  const pickCustomer = (c: LaundryAny) => {
    update({ customerId: c.id, customerLabel: `${c.name} · ${localMobile(c.mobile)}`, mobile: c.mobile || "", newCustomer: false,
      customerDue: Number(c.account_due || 0), customerCredit: Number(c.account_credit || 0), useCredit: false });
    setQ("");
    setFound([]);
  };

  const addGarment = (garment: LaundryAny) => {
    if (!draft) return;
    const serviceId = nextService === "default" ? garment.default_service_id : nextService;
    if (!serviceId || !services.has(serviceId)) {
      sound(playErrorSound);
      toast.error("Choose a service for this garment.");
      return;
    }
    const lines = [...draft.lines];
    const index = lines.findIndex((l) => l.garment_type_id === garment.id && l.service_id === serviceId);
    if (index >= 0) lines[index] = { ...lines[index], qty: Number(lines[index].qty) + 1 };
    else lines.push({ client_ref: `l${Date.now().toString(36)}${lines.length}`, garment_type_id: garment.id, service_id: serviceId, qty: 1 });
    sound(playTapSound);
    update({ lines });
  };

  const addPerKg = (service: LaundryAny) => {
    if (!draft) return;
    sound(playTapSound);
    update({ lines: [...draft.lines, { client_ref: `k${Date.now().toString(36)}`, garment_type_id: null, service_id: service.id, qty: 1, piece_count: 1 }] });
  };

  const setLine = (ref: string, patch: Partial<LaundryLineDraft>) =>
    draft && update({ lines: draft.lines.map((l) => (l.client_ref === ref ? { ...l, ...patch } : l)) });

  // Every saved order prints straight away, like other POS orders: the customer receipt, then the bag copy
  // that goes with the garments. QZ Tray when it is connected, else the browser print dialog.
  // Reprints are in the Orders view.
  const printAfterSave = async (result: LaundryAny) => {
    const order = result?.order;
    const payload = result?.print;
    if (!order || !payload) return;
    const channel: PrintChannel = qzConnected() ? "qz" : "browser";
    const log = (kind: "tags" | "slip", ok: boolean) =>
      laundryApi.printEvent(order.id, { kind, result: ok ? (channel === "qz" ? "printed" : "browser") : "failed" }).catch(() => null);
    try {
      const receiptOk = await printOrderReceipt(payload, channel);
      await log("slip", receiptOk);
      const bagOk = await printTokenSlip(payload, channel);
      await log(order.token_mode === "single" ? "tags" : "slip", bagOk);
      if (!receiptOk || !bagOk) toast.error("Printing failed. Reprint from Orders.");
    } catch {
      toast.error("Printing failed. Reprint from Orders.");
    }
  };

  const recover = async (): Promise<LaundryAny> => {
    try {
      return await laundryApi.orderByKey(draft!.key);
    } catch {
      return null;
    }
  };

  const confirm = async (payNow?: { amount: number; method: string; bankId: number | null }) => {
    if (!draft || !body || !canConfirm || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const result = await laundryApi.confirm({
        ...body, client_total: total,
        payment: {
          method: payNow?.method ?? "CASH", amount: payNow?.amount ?? 0, bank_id: payNow?.bankId ?? null,
          use_credit: creditUsed,
        },
      });
      // Keep "Token today" in step with the order just saved (bootstrap only counted tokens at page load).
      setBoot((current: LaundryAny) => current ? { ...current, tokens_today: Math.max(Number(current.tokens_today || 0), Number(result?.order?.token_no || 0)) } : current);
      sessionStorage.removeItem(DRAFT_KEY);
      setDraft(emptyDraft(draft.country));
      setPreview(null);
      sound(playSuccessSound);
      toast.success(`Saved ${result.order.order_no}${tokenSuffix(result.order)}`);
      void printAfterSave(result);
    } catch (error: LaundryAny) {
      const status = error?.response?.status;
      if (!status) {
        const recovered = await recover();
        if (recovered) {
          sessionStorage.removeItem(DRAFT_KEY);
          setDraft(emptyDraft(draft.country));
          sound(playSuccessSound);
          toast.success(`Saved ${recovered.order.order_no}`);
          void printAfterSave(recovered);
          return;
        }
      }
      sound(playErrorSound);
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
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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
  const needle = itemQuery.trim().toLowerCase();
  const visibleGarments = (boot.garments || []).filter((g: LaundryAny) =>
    (group === "all" || g.group_code === group) && (!needle || String(g.name || "").toLowerCase().includes(needle)));
  const perKgServices = (boot.services || []).filter((s: LaundryAny) => s.pricing_basis === "per_kg");
  const unitServices = (boot.services || []).filter((s: LaundryAny) => s.pricing_basis === "per_unit");
  const previewLine = (ref: string) => (preview?.lines || []).find((l: LaundryAny) => l.client_ref === ref);
  const canDiscount = (boot.permissions || []).includes("LAUNDRY_DISCOUNT");
  const canOverride = (boot.permissions || []).includes("LAUNDRY_PRICE_OVERRIDE");

  const customerPanel = draft.customerId || draft.newCustomer ? (
    <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 truncate font-semibold text-[#102c57]">
        {draft.customerId ? draft.customerLabel : `${draft.name} · ${draft.mobile}`}
        {draft.newCustomer ? <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">New</span> : null}
      </span>
      <button type="button" className="text-xs font-semibold text-[#0146AD]"
        onClick={() => update({ customerId: null, customerLabel: "", mobile: "", name: "", newCustomer: false, orderType: "walk_in",
          extraCharges: withTripFees(draft.extraCharges ?? [], "walk_in", "", ""), customerDue: 0, customerCredit: 0, useCredit: false })}>Change</button>
    </div>
  ) : (
    <div className="relative">
      <Search size={14} className="absolute left-2.5 top-3 text-slate-400" />
      <input ref={searchRef} autoFocus className={`${inputCls} pl-8`} value={q} placeholder="Walk-in customer (tap to search)"
        aria-label="Customer search" onChange={(e) => setQ(e.target.value)} />
      {q.trim() ? (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {found.map((c: LaundryAny) => (
            <button key={c.id} type="button" className="block w-full px-3 py-2 text-left text-xs hover:bg-slate-50" onMouseDown={() => pickCustomer(c)}>
              <div className="font-semibold text-[#102c57]">{c.name}</div>
              <div className="text-slate-500">{localMobile(c.mobile)} · {c.pending_orders} open order(s){Number(c.balance) > 0 ? ` · due ${money(c.balance)}` : ""}</div>
            </button>
          ))}
          {!found.length ? <div className="px-3 py-2 text-xs text-slate-500">No customer found. Use + New customer.</div> : null}
        </div>
      ) : null}
    </div>
  );

  const account = draft.customerId && (Number(draft.customerDue) > settledWithin() || Number(draft.customerCredit) > settledWithin()) ? (
    <div className={`mt-1 flex items-center justify-between rounded border px-3 py-1.5 text-xs ${Number(draft.customerCredit) > settledWithin() ? "border-green-300 bg-green-50 text-green-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}>
      {Number(draft.customerCredit) > settledWithin() ? (
        <>
          <span className="flex items-center gap-2 font-semibold">Credit {money(draft.customerCredit)}
            {boot?.can_refund ? (
              <button type="button" className="rounded border border-green-400 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-green-800 hover:bg-green-100"
                onClick={() => setRefundOpen(true)}>Refund</button>
            ) : null}
          </span>
          <label className="flex items-center gap-1.5 font-semibold">
            <input type="checkbox" checked={!!draft.useCredit} disabled={!total} onChange={(e) => update({ useCredit: e.target.checked })} />
            Use on this order
          </label>
        </>
      ) : <span className="font-semibold">Owes {money(draft.customerDue)} from earlier</span>}
    </div>
  ) : null;

  const modes: LaundryAny[] = boot?.payment?.modes || [];
  // Taking money needs the Receipt permission, here as in Orders.
  const canCollect = hasPermission(permissions, "RECEIPT");
  const noToken = boot?.settings?.token_mode === "none";
  const payNeedsBank = modes.find((m: LaundryAny) => m.code === pm.method)?.needs_bank;
  const toPay = Math.max(total - creditUsed, 0);
  const payAmountNow = isWalkIn ? total : Math.min(Math.max(Number(pm.amount) || 0, 0), toPay);
  const payForm = payOpen ? (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="Take payment">
      <div className="w-full max-w-xl rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 text-xl font-bold text-[#102c57]">Take payment</div>
        <div className="mb-3">
          <LaundryPaymentBox total={total} paid={creditUsed} paidLabel="Customer credit" due={toPay}
            value={{ ...pm, amount: isWalkIn ? total : pm.amount }} onChange={setPm}
            modes={modes} banks={boot.payment?.banks || []} amountLocked={isWalkIn} dueLabel={creditUsed ? "To pay" : "Order total"} />
        </div>
        <div className="flex gap-2">
          <button type="button" className={`${btnSecondary} h-12 flex-1 text-base`} onClick={() => setPayOpen(false)}>Cancel</button>
          <button type="button" className={`${btnPrimary} h-12 flex-1 text-base`} disabled={saving || payAmountNow <= 0 || (payNeedsBank && !pm.bankId)}
            onClick={() => { setPayOpen(false); void confirm({ amount: payAmountNow, method: pm.method, bankId: pm.bankId }); }}>
            {noToken ? "Pay & Save" : "Pay & Give Token"}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const tp = tripEdit.pickup;
  const td = tripEdit.delivery;
  const setTp = (patch: Partial<LaundryTrip>) => setTripEdit((t) => ({ ...t, pickup: { ...t.pickup, ...patch } }));
  const setTd = (patch: Partial<LaundryTrip>) => setTripEdit((t) => ({ ...t, delivery: { ...t.delivery, ...patch } }));
  const tripPickupOk = !tripFor || !hasPickup(tripFor) || (!!tp.address?.trim() && !!tp.date);
  const tripDeliveryOk = !tripFor || tripFor !== "delivery" || !!td.address?.trim();
  const saveTrip = () => {
    setTripTried(true);
    if (!tripFor || !tripPickupOk || !tripDeliveryOk) return;
    update({
      orderType: tripFor,
      pickup: hasPickup(tripFor) ? tp : draft.pickup,
      delivery: hasDelivery(tripFor) ? td : draft.delivery,
      extraCharges: withTripFees(draft.extraCharges ?? [], tripFor, tripFee.pickup, tripFee.delivery),
    });
    setTripFor(null);
  };
  const fieldErr = (bad: boolean) => (tripTried && bad ? "border-red-400" : "");
  const label = (text: string) => <label className="mb-1 block text-xs font-medium text-slate-600">{text}</label>;
  const itemsForm = viewAll ? (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="All order items">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg bg-white p-4 shadow-xl">
        <div className="mb-2 flex items-start justify-between">
          <div>
            <div className="text-base font-bold text-[#102c57]">Order items ({draft?.lines.length ?? 0})</div>
            <div className="text-xs text-slate-500">{draft?.customerLabel || draft?.name || "Walk-in"}</div>
          </div>
          <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={() => setViewAll(false)}><X size={16} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-600">
              <tr><th className="hidden px-2 py-1 sm:table-cell">#</th><th className="px-2 py-1">Item</th><th className="hidden px-2 py-1 sm:table-cell">Service</th><th className="px-2 py-1 text-center">Qty</th><th className="hidden px-2 py-1 text-right sm:table-cell">Rate</th><th className="px-2 py-1 text-right">Amount</th><th className="w-8" /></tr>
            </thead>
            <tbody>
              {(draft?.lines ?? []).map((line, i) => {
                const service = services.get(line.service_id);
                const garment = line.garment_type_id ? garments.get(line.garment_type_id) : null;
                const priced = previewLine(line.client_ref);
                const perKg = service?.pricing_basis === "per_kg";
                return (
                  <tr key={line.client_ref} className="border-t border-slate-100">
                    <td className="hidden px-2 py-1.5 text-slate-500 sm:table-cell">{i + 1}</td>
                    <td className="px-2 py-1.5 font-semibold text-[#102c57]">{garment ? garment.name : service?.name}{garment ? <div className="text-xs font-normal text-slate-500 sm:hidden">{service?.name}</div> : null}</td>
                    <td className="hidden px-2 py-1.5 text-slate-600 sm:table-cell">{garment ? service?.name : perKg ? "per kg" : ""}</td>
                    <td className="px-2 py-1.5">
                      {perKg ? <span className="block text-center">{Number(line.qty)} kg</span> : (
                        <div className="flex items-center justify-center gap-1">
                          <button type="button" className={`${btnSecondary} h-7 w-7 px-0 text-[#102c57]`} aria-label="Less" onClick={() => { if (line.qty > 1) { sound(playTapSound); setLine(line.client_ref, { qty: Number(line.qty) - 1 }); } }}><Minus size={14} strokeWidth={3} /></button>
                          <span className="w-8 text-center">{Number(line.qty)}</span>
                          <button type="button" className={`${btnSecondary} h-7 w-7 px-0 text-[#102c57]`} aria-label="More" onClick={() => { sound(playTapSound); setLine(line.client_ref, { qty: Math.min(200, Number(line.qty) + 1) }); }}><Plus size={14} strokeWidth={3} /></button>
                        </div>
                      )}
                    </td>
                    <td className="hidden px-2 py-1.5 text-right text-slate-600 sm:table-cell">{priced ? money(priced.rate) : "-"}</td>
                    <td className="px-2 py-1.5 text-right font-semibold">{priced ? money(priced.amount) : "-"}</td>
                    <td className="px-1 py-1.5">
                      <button type="button" aria-label="Remove line" className="text-slate-400 hover:text-red-600"
                        onClick={() => draft && update({ lines: draft.lines.filter((l) => l.client_ref !== line.client_ref) })}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                );
              })}
              {(preview?.addons ?? []).map((a: LaundryAny, i: number) => (
                <tr key={`ad${i}`} className="border-t border-slate-100 text-slate-600">
                  <td className="hidden px-2 py-1.5 sm:table-cell" /><td className="px-2 py-1.5" colSpan={2}>+ {a.name}{Number(a.qty) > 1 ? ` x${Number(a.qty)}` : ""}</td><td className="hidden sm:table-cell" colSpan={2} />
                  <td className="px-2 py-1.5 text-right">{money(a.amount)}</td><td />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-sm">
          <span className="text-slate-600">{preview?.pieces_total ?? 0} pieces</span>
          <span className="text-lg font-bold text-[#102c57]">Total {money(total)}</span>
        </div>
        <button type="button" className={`${btnPrimary} mt-2 h-10 w-full`} onClick={() => setViewAll(false)}>Done</button>
      </div>
    </div>
  ) : null;
  const tripForm = tripFor ? (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="Pickup and delivery details">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-4 shadow-xl">
        <div className="mb-1 flex items-start justify-between">
          <div>
            <div className="text-base font-bold text-[#102c57]">{ORDER_TYPES.find(([k]) => k === tripFor)?.[1]}</div>
            <div className="text-xs text-slate-500">{draft.customerLabel || draft.name}{draft.mobile && !draft.customerLabel ? ` · ${draft.mobile}` : ""}</div>
          </div>
          <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={() => setTripFor(null)}><X size={16} /></button>
        </div>
        {hasPickup(tripFor) ? (
          <section className="mt-3">
            <div className="mb-2 border-b border-slate-200 pb-1 text-sm font-semibold text-[#102c57]">Pickup from customer</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">{label("Pickup address *")}
                <textarea rows={2} className={`${inputCls} h-auto py-2 ${fieldErr(!tp.address?.trim())}`} aria-label="Pickup address" value={tp.address ?? ""} onChange={(e) => setTp({ address: e.target.value })} /></div>
              <div>{label("Pickup date *")}
                <input type="date" className={`${inputCls} ${fieldErr(!tp.date)}`} aria-label="Pickup date" value={tp.date ?? ""} onChange={(e) => setTp({ date: e.target.value })} /></div>
              <div>{label("Time slot")}
                <input className={inputCls} placeholder="e.g. 10-12" value={tp.slot ?? ""} onChange={(e) => setTp({ slot: e.target.value })} /></div>
              <div>{label("Contact number")}
                <input className={inputCls} inputMode="tel" value={tp.contact ?? ""} onChange={(e) => setTp({ contact: e.target.value })} /></div>
              <div>{label("Pickup staff")}
                <Select className={selectCls} aria-label="Pickup staff" value={tp.staff_id ?? ""} onChange={(e) => setTp({ staff_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Assign later</option>{staff.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Select></div>
              <div>{label("Pickup fee")}
                <input className={inputCls} inputMode="decimal" aria-label="Pickup fee" placeholder="0" value={tripFee.pickup} onChange={(e) => setTripFee((f) => ({ ...f, pickup: e.target.value.replace(/[^0-9.]/g, "") }))} /></div>
              <div>{label("Notes")}
                <input className={inputCls} placeholder="Landmark, gate code…" value={tp.notes ?? ""} onChange={(e) => setTp({ notes: e.target.value })} /></div>
            </div>
          </section>
        ) : null}
        {hasDelivery(tripFor) ? (
          <section className="mt-4">
            <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1">
              <span className="text-sm font-semibold text-[#102c57]">Deliver to customer</span>
              {hasPickup(tripFor) ? (
                <button type="button" className="text-xs font-semibold text-[#0146AD] hover:underline" onClick={() => setTd({ address: tp.address ?? "" })}>Same as pickup</button>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">{label(hasPickup(tripFor) ? "Delivery address (blank = pickup address)" : "Delivery address *")}
                <textarea rows={2} className={`${inputCls} h-auto py-2 ${fieldErr(tripFor === "delivery" && !td.address?.trim())}`} aria-label="Delivery address" value={td.address ?? ""} onChange={(e) => setTd({ address: e.target.value })} /></div>
              <div>{label("Delivery date")}
                <input type="date" className={inputCls} aria-label="Delivery date" value={td.date ?? ""} onChange={(e) => setTd({ date: e.target.value })} /></div>
              <div>{label("Time slot")}
                <input className={inputCls} placeholder="e.g. 4-6" value={td.slot ?? ""} onChange={(e) => setTd({ slot: e.target.value })} /></div>
              <div>{label("Delivery staff")}
                <Select className={selectCls} aria-label="Delivery staff" value={td.staff_id ?? ""} onChange={(e) => setTd({ staff_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Assign later</option>{staff.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Select></div>
              <div>{label("Delivery fee")}
                <input className={inputCls} inputMode="decimal" aria-label="Delivery fee" placeholder="0" value={tripFee.delivery} onChange={(e) => setTripFee((f) => ({ ...f, delivery: e.target.value.replace(/[^0-9.]/g, "") }))} /></div>
              <div className="col-span-2">{label("Notes")}
                <input className={inputCls} value={td.notes ?? ""} onChange={(e) => setTd({ notes: e.target.value })} /></div>
            </div>
          </section>
        ) : null}
        {tripTried && (!tripPickupOk || !tripDeliveryOk) ? <p className="mt-3 text-xs text-red-600">Fill the fields marked *.</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" className={`${btnSecondary} flex-1`} onClick={() => setTripFor(null)}>Cancel</button>
          <button type="button" className={`${btnPrimary} flex-1`} onClick={saveTrip}>Save</button>
        </div>
      </div>
    </div>
  ) : null;

  const extraCharges = draft.extraCharges ?? [];
  const setCharge = (index: number, patch: Partial<{ name: string; amount: string }>) =>
    update({ extraCharges: extraCharges.map((c, k) => (k === index ? { ...c, ...patch } : c)) });
  const extraTotal = (preview?.addons ?? []).filter((a: LaundryAny) => a.is_extra).reduce((sum: number, a: LaundryAny) => sum + Number(a.amount || 0), 0);

  const optsForm = optsOpen ? (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="More options">
      <div className="w-full max-w-md rounded-lg bg-white p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-base font-bold text-[#102c57]">More options</div>
          <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={() => setOptsOpen(false)}><X size={16} /></button>
        </div>
        <div className="space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Offer</label>
            <Select className={selectCls} aria-label="Offer" value={draft.offerId ?? ""}
              onChange={(e) => update({ offerId: e.target.value ? Number(e.target.value) : null, discount: 0, couponCode: "" })}>
              <option value="">No offer</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id} disabled={!o.eligible}>{o.name}{o.eligible ? ` (-${money(o.discount)})` : ` - ${o.reason}`}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Coupon code</label>
            <input className={`${inputCls} uppercase`} value={draft.couponCode ?? ""} placeholder="Type code"
              onChange={(e) => update({ couponCode: e.target.value.toUpperCase(), offerId: null, discount: 0 })} />
          </div>
          {canDiscount ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Discount amount</label>
              <DecimalInput className={inputCls} aria-label="Discount amount" value={draft.discount} blankZero placeholder="0.00" disabled={!!draft.offerId || !!draft.couponCode}
                onValueChange={(next) => update({ discount: next ?? 0 })} />
              {draft.offerId || draft.couponCode ? <p className="mt-1 text-xs text-slate-500">Remove the offer or coupon to give a manual discount.</p> : null}
            </div>
          ) : null}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">Extra charges</span>
              {extraCharges.length < 5 ? (
                <button type="button" className="text-xs font-semibold text-[#0146AD] hover:underline"
                  onClick={() => update({ extraCharges: [...extraCharges, { name: "", amount: "" }] })}>+ Add charge</button>
              ) : null}
            </div>
            {extraCharges.length ? extraCharges.map((c, i) => (
              <div key={i} className="mb-1.5 flex items-center gap-2">
                <input className={inputCls} aria-label={`Extra charge ${i + 1} name`} placeholder="e.g. Urgent, special handling" maxLength={60}
                  value={c.name} onChange={(e) => setCharge(i, { name: e.target.value })} />
                <input className={`${inputCls} !w-28 shrink-0 text-right`} aria-label={`Extra charge ${i + 1} amount`} inputMode="decimal" placeholder="0.00"
                  value={c.amount} onChange={(e) => setCharge(i, { amount: e.target.value.replace(/[^0-9.]/g, "") })} />
                <button type="button" aria-label={`Remove extra charge ${i + 1}`} className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                  onClick={() => update({ extraCharges: extraCharges.filter((_, k) => k !== i) })}><X size={15} /></button>
              </div>
            )) : <p className="text-xs text-slate-500">A one-off charge on this order, billed with the services.</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="laundry-narration">Narration</label>
            <textarea id="laundry-narration" className={`${inputCls} !h-16 resize-none py-2`} maxLength={500} placeholder="Note for staff. Not printed for the customer."
              value={draft.notes ?? ""} onChange={(e) => update({ notes: e.target.value })} />
          </div>
          {previewError ? <p className="text-xs text-red-600">{previewError}</p> : null}
        </div>
        <button type="button" className={`${btnPrimary} mt-4 h-10 w-full`} onClick={() => setOptsOpen(false)}>Done</button>
      </div>
    </div>
  ) : null;

  const custForm = custModal ? (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-label="New customer">
      <div className="w-full max-w-md rounded-lg bg-white p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#102c57]">New customer</h3>
          <button type="button" aria-label="Close" className="text-slate-400 hover:text-slate-700" onClick={closeCustModal}><X size={16} /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Mobile number <span className="text-red-500">*</span></label>
            <input autoFocus className={inputCls} value={mMobile} inputMode="tel" aria-label="New customer mobile" placeholder={dialCodeFor(draft.country) === "91" ? "e.g. 9847012345 (no +91 needed)" : "Mobile number"}
              onChange={(e) => setMMobile(e.target.value)} />
            {mMobile && !mPhone.ok ? <p className="mt-1 text-xs text-red-600">{mPhone.error}</p> : null}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Name <span className="text-red-500">*</span></label>
            <input className={inputCls} value={mName} aria-label="New customer name" placeholder="Customer name"
              onChange={(e) => setMName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") saveNewCustomer(); }} />
          </div>
          {mMatches.length ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs">
              <div className="mb-1 font-semibold text-amber-800">This number is already saved:</div>
              {mMatches.map((c: LaundryAny) => (
                <button key={c.id} type="button" className="block w-full rounded px-2 py-1 text-left hover:bg-amber-100"
                  onClick={() => { pickCustomer(c); setCustModal(false); }}>
                  <span className="font-semibold text-[#102c57]">{c.name}</span> · {localMobile(c.mobile)} <span className="font-semibold text-[#0146AD]">Use this customer</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={closeCustModal}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={!mPhone.ok || mName.trim().length < 2} onClick={saveNewCustomer}>Add customer</button>
        </div>
      </div>
    </div>
  ) : null;

  const toneOf = serviceTones(boot.services || []);
  const activeTone = toneOf(nextService === "default" ? null : nextService);

  const content = (
    <div className="flex h-full min-h-0 flex-col">

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[minmax(0,1fr)]">
        <div className={`${cardCls} flex min-h-0 gap-3 overflow-hidden`}>
          <nav className="flex w-[88px] shrink-0 flex-col gap-1 overflow-y-auto" aria-label="Categories">
            {["all", ...groups].map((g) => {
              const Icon = GROUP_ICONS[g] ?? Package;
              const active = group === g;
              return (
                <button key={g} type="button" aria-pressed={active} onClick={() => setGroup(g)}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-semibold ${active ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-200 bg-white text-[#102c57] hover:border-[#0146AD]"}`}>
                  <Icon size={20} />
                  <span className="max-w-full truncate">{g === "all" ? "All" : GROUP_LABELS[g] ?? g}</span>
                </button>
              );
            })}
          </nav>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="mb-2 flex shrink-0 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="absolute left-2.5 top-3 text-slate-400" />
              <input className={`${inputCls} pl-8`} value={itemQuery} placeholder="Search items…" aria-label="Search items"
                onChange={(e) => setItemQuery(e.target.value)} />
            </div>
            <button type="button" className={`${btnSecondary} px-2.5`} aria-pressed={soundOn} aria-label="Sound" title={soundOn ? "Sound on" : "Sound off"}
              onClick={() => { setPosSound(!soundOn); setSoundOn(!soundOn); if (!soundOn) playTapSound(); }}>
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            {toolbar}
          </div>
          <div className="mb-2 flex shrink-0 flex-wrap gap-1.5" role="radiogroup" aria-label="Service for the next garment">
            {[{ id: "default" as const, name: "Usual service" }, ...unitServices].map((s: LaundryAny) => {
              const active = nextService === s.id;
              const tone = toneOf(s.id === "default" ? null : s.id);
              return (
                <button key={s.id} type="button" role="radio" aria-checked={active} onClick={() => { sound(playTapSound); setNextService(s.id); }}
                  style={tone.style}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? tone.chipOn : tone.chip}`}>{s.name}</button>
              );
            })}
          </div>
          <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 content-start gap-2 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4">
            {visibleGarments.map((g: LaundryAny) => {
              const serviceId = nextService === "default" ? g.default_service_id : nextService;
              const price = serviceId ? priceFor(serviceId, g.id) : null;
              const tone = toneOf(serviceId);
              return (
                <div key={g.id} className="group relative">
                  <button type="button" onClick={() => addGarment(g)} style={tone.style}
                    className={`flex min-h-[92px] w-full flex-col items-center justify-center rounded-xl border border-t-4 p-2 text-center shadow-sm transition hover:shadow-md active:scale-[0.97] ${tone.tile}`}>
                    <GarmentIcon name={garmentIconKey(g)} size={30} className={`mb-1 ${tone.icon}`} />
                    <span className="text-sm font-semibold text-[#102c57]">{g.name}</span>
                    <span className={`text-xs ${price === null ? "text-red-500" : "text-slate-600"}`}>{price === null ? "no price" : money(price)}</span>
                  </button>
                  {canEditPrices ? (
                    <button type="button" aria-label={`Edit prices for ${g.name}`} title="Edit prices"
                      className="absolute right-1.5 top-1.5 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0146AD]"
                      onClick={() => navigate(`/laundry/masters/price-list?garment=${g.id}`)}><Pencil size={13} /></button>
                  ) : null}
                </div>
              );
            })}
            {visibleGarments.length === 0 ? <p className="col-span-full py-6 text-center text-sm text-slate-500">No items found. Try another search or category.</p> : null}
          </div>
          {perKgServices.length ? (
            <div className="mt-2 flex shrink-0 flex-wrap gap-2">
              {perKgServices.map((s: LaundryAny) => (
                <button key={s.id} type="button" className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-semibold hover:shadow-md ${toneOf(s.id).chip}`} style={toneOf(s.id).style} onClick={() => addPerKg(s)}><Plus size={14} /> {s.name}</button>
              ))}
            </div>
          ) : null}
          </div>
        </div>

        <div id="current-order" className={`${cardCls} flex min-h-0 flex-col gap-2`}>
          <div className="flex shrink-0 items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#102c57]">
                Current Order
                {noToken ? null : (
                  <span className="rounded bg-[#102c57] px-2 py-0.5 text-sm font-bold text-white" title="Token number this order will get">
                    Token {String(Number(boot.tokens_today ?? 0) + 1).padStart(boot.settings?.token_digits || 3, "0")}
                  </span>
                )}
              </h2>
            </div>
            {draft.lines.length > 1 ? (
              <button type="button" className="rounded border border-[#0146AD] px-2 py-0.5 text-xs font-semibold text-[#0146AD] hover:bg-blue-50"
                onClick={() => setViewAll(true)}>View all ({draft.lines.length})</button>
            ) : null}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">Customer</span>
              {!draft.customerId && !draft.newCustomer ? (
                <button type="button" className="rounded border border-[#0146AD] px-2 py-0.5 text-xs font-semibold text-[#0146AD] hover:bg-blue-50"
                  onClick={() => openCustModal()}>+ New customer</button>
              ) : null}
            </div>
            {customerPanel}
            {account}
          </div>
          {draft.lines.length === 0 ? <p className="rounded-md bg-slate-50 p-3 text-center text-sm text-slate-500">No clothes added yet. Tap garments on the left.</p> : null}
          {draft.lines.map((line) => {
            const service = services.get(line.service_id);
            const garment = line.garment_type_id ? garments.get(line.garment_type_id) : null;
            const priced = previewLine(line.client_ref);
            const perKg = service?.pricing_basis === "per_kg";
            return (
              <div key={line.client_ref} style={toneOf(line.service_id).style} className={`rounded-lg border border-l-4 border-slate-200 p-2 ${toneOf(line.service_id).stripe}`}>
                <div className="flex items-center gap-2">
                  <div className="flex-1 text-sm font-semibold text-[#102c57]">{garment ? garment.name : service?.name}</div>
                  <span className="text-sm font-semibold">{priced ? money(priced.amount) : "-"}</span>
                  <button type="button" aria-label="Remove line" className="text-slate-400 hover:text-red-600"
                    onClick={() => update({ lines: draft.lines.filter((l) => l.client_ref !== line.client_ref) })}><Trash2 size={14} /></button>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {!perKg ? (
                    <>
                      <Select className={`${narrow(selectCls)} h-8 w-40`} value={line.service_id}
                        onChange={(e) => setLine(line.client_ref, { service_id: Number(e.target.value) })}>
                        {unitServices.map((s: LaundryAny) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </Select>
                      <button type="button" className={btnSecondary} aria-label="Less" onClick={() => { if (line.qty > 1) { sound(playTapSound); setLine(line.client_ref, { qty: Number(line.qty) - 1 }); } }}><Minus size={12} /></button>
                      <input className={`${narrow(inputCls)} h-8 w-14 text-center`} value={line.qty} inputMode="numeric"
                        onChange={(e) => setLine(line.client_ref, { qty: Math.max(1, Math.min(200, Number(e.target.value.replace(/\D/g, "")) || 1)) })} />
                      <button type="button" className={btnSecondary} aria-label="More" onClick={() => { sound(playTapSound); setLine(line.client_ref, { qty: Math.min(200, Number(line.qty) + 1) }); }}><Plus size={12} /></button>
                    </>
                  ) : (
                    <>
                      <DecimalInput className={`${narrow(inputCls)} h-8 w-24`} value={Number(line.qty)} decimals={3} aria-label="Weight in kg"
                        onValueChange={(next) => setLine(line.client_ref, { qty: next ?? 0 })} /> <span className="text-xs">kg</span>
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
                    <DecimalInput className={`${narrow(inputCls)} h-7 w-24`} aria-label="Changed rate" value={line.rate}
                      onValueChange={(next) => setLine(line.client_ref, { rate: next })} />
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
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4" role="radiogroup" aria-label="Order type">
              {ORDER_TYPES.map(([key, label]) => {
                const active = (draft.orderType ?? "walk_in") === key;
                return (
                  <button key={key} type="button" role="radio" aria-checked={active}
                    className={`h-9 rounded-md border text-xs font-semibold ${active ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 bg-white text-[#102c57]"}`}
                    onClick={() => chooseOrderType(key)}>{label}</button>
                );
              })}
            </div>
            {(draft.orderType ?? "walk_in") !== "walk_in" ? (
              <div className="mt-2 flex items-start justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700">
                <div className="min-w-0 space-y-0.5">
                  {hasPickup(draft.orderType) ? (
                    <div className="truncate"><span className="font-semibold text-[#102c57]">Pickup:</span> {draft.pickup?.address || <span className="text-red-600">address needed</span>}{draft.pickup?.date ? ` · ${draft.pickup.date}` : ""}{draft.pickup?.slot ? ` ${draft.pickup.slot}` : ""}</div>
                  ) : null}
                  {hasDelivery(draft.orderType) ? (
                    <div className="truncate"><span className="font-semibold text-[#102c57]">Delivery:</span> {draft.delivery?.address || (hasPickup(draft.orderType) ? "same as pickup" : <span className="text-red-600">address needed</span>)}{draft.delivery?.date ? ` · ${draft.delivery.date}` : ""}{draft.delivery?.slot ? ` ${draft.delivery.slot}` : ""}</div>
                  ) : null}
                </div>
                <button type="button" className="shrink-0 font-semibold text-[#0146AD] hover:underline" onClick={() => openTrip(draft.orderType as LaundryOrderType)}>Edit</button>
              </div>
            ) : null}
          </div>
          {previewError ? <p className="text-xs text-red-600">{previewError}</p> : null}
          </div>
          <button type="button" onClick={() => setOptsOpen(true)}
            className="flex shrink-0 items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-2 text-left text-sm hover:border-[#0146AD]">
            <span className="font-semibold text-[#0146AD]">More options</span>
            <span className="min-w-0 truncate text-xs text-slate-500">
              {[draft.offerId ? offers.find((o) => o.id === draft.offerId)?.name ?? "Offer" : "",
                draft.couponCode ? `Coupon ${draft.couponCode}` : "", Number(draft.discount) ? `Discount ${money(draft.discount)}` : "",
                extraTotal ? `Extra ${money(extraTotal)}` : "", (draft.notes ?? "").trim() ? "Note" : ""].filter(Boolean).join(" · ") || "Offer, discount, extra charge, note"}
            </span>
          </button>
          <div className="shrink-0 space-y-1 border-t border-slate-200 pt-2 text-sm">
            <div className="flex justify-between"><span>Total pieces</span><span className="font-semibold">{preview?.pieces_total ?? 0}</span></div>
            {extraTotal ? <div className="flex justify-between text-slate-600"><span>Extra charges</span><span>{money(extraTotal)}</span></div> : null}
            <div className="flex justify-between"><span>Sub-total</span><span>{money(preview?.sub_total)}</span></div>
            {preview?.offer ? (
              <div className="flex justify-between text-green-700"><span>{preview.offer.name}</span><span>-{money(preview.offer.discount)}</span></div>
            ) : null}
            {Number(preview?.tax_amount) > 0 ? <div className="flex justify-between"><span>Tax ({preview?.tax_mode === "exclusive" ? "excl" : "incl"})</span><span>{money(preview?.tax_amount)}</span></div> : null}
            <div className="flex justify-between text-lg font-bold text-[#102c57]"><span>Total</span><span>{money(total)}</span></div>
            {creditUsed ? (
              <div className="flex justify-between text-sm font-semibold text-green-700"><span>Customer credit used</span><span>-{money(creditUsed)}</span></div>
            ) : null}
            {draft.lines.length && preview ? (
              <div className="text-xs text-slate-500">
                Ready by {new Date(Date.now() + Number(preview.max_tat_hours || 0) * 3600000)
                  .toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </div>
            ) : null}
          </div>
          <div className={`grid shrink-0 gap-2 ${canCollect ? "grid-cols-[auto_1fr_1fr]" : "grid-cols-[auto_1fr]"}`}>
            <button type="button" className={`${btnSecondary} h-12 px-3 text-sm text-red-600 hover:border-red-400`} title="Clear this order"
              onClick={() => { setDraft(emptyDraft(draft.country)); setQ(""); }}>Clear</button>
            <button type="button" className={`${btnPrimary} h-12 text-base ${activeTone.solid}`} style={activeTone.style} disabled={!canConfirm} onClick={() => void confirm()}>
              {saving ? "Saving…" : noToken ? "Save Order (F9)" : "Give Token (F9)"}
            </button>
            {canCollect ? (
              <button type="button" className={`${btnSecondary} h-12 text-base font-semibold`}
                disabled={!canConfirm || toPay <= settledWithin()}
                onClick={() => { setPm({ amount: toPay, method: modes[0]?.code || "CASH", bankId: null }); setPayOpen(true); }}>
                {noToken ? "Pay & Save" : "Pay & Token"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {custForm}
      {draft.lines.length > 0 ? <div aria-hidden="true" className="h-16 shrink-0 lg:hidden" /> : null}
      {draft.lines.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-slate-200 bg-white px-3 py-2 shadow-[0_-2px_8px_rgba(0,0,0,0.08)] lg:hidden">
          <div className="text-sm leading-tight">
            <div className="font-semibold text-[#102c57]">{preview?.pieces_total ?? draft.lines.length} pieces</div>
            <div className="text-base font-bold text-[#102c57]">{money(total)}</div>
          </div>
          <button type="button" className={`${btnPrimary} h-10 px-4 text-sm`}
            onClick={() => document.getElementById("current-order")?.scrollIntoView({ behavior: "smooth", block: "start" })}>View order</button>
        </div>
      ) : null}
      {tripForm}
      {itemsForm}
      {optsForm}
      {payForm}
      {refundOpen && draft.customerId ? (
        <RefundCreditDialog customerId={draft.customerId} name={draft.customerLabel} credit={Number(draft.customerCredit || 0)}
          payment={boot?.payment} onClose={() => setRefundOpen(false)}
          onDone={(c: LaundryAny) => {
            setRefundOpen(false);
            const credit = Number(c?.account_credit || 0);
            update({ customerCredit: credit, customerDue: Number(c?.account_due || 0), useCredit: credit > settledWithin() ? draft.useCredit : false });
          }} />
      ) : null}
    </div>
  );

  return <LaundryShell title="New Order" hideHeader hideNav>{content}</LaundryShell>;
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
            <Select className={`${narrow(selectCls)} h-7 w-32`} value={condition?.type ?? ""} aria-label={`Condition piece ${seq}`}
              onChange={(e) => setPiece(seq, { conditions: e.target.value ? [{ type: e.target.value, location: condition?.location || undefined }] : [] })}>
              <option value="">No issue</option>
              {CONDITION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
            {condition ? (
              <Select className={`${narrow(selectCls)} h-7 w-24`} value={condition.location ?? ""} aria-label={`Location piece ${seq}`}
                onChange={(e) => setPiece(seq, { conditions: [{ type: condition.type, location: e.target.value || undefined }] })}>
                {CONDITION_PLACES.map((l) => <option key={l} value={l}>{l || "where?"}</option>)}
              </Select>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

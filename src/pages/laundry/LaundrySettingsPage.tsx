// Laundry Settings (spec v5 sections 7.3, 8.6, 11.10), one section at a time.
// Printer, paper width, QR and label size stay in the existing Print settings.
import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Clock, MessageSquare, Receipt, Tag, Truck, Wallet, Wrench } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import DecimalInput from "../../components/common/DecimalInput";
import { useAuthStore } from "../../store/authStore";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { LaundryShell, btnPrimary, btnSecondary, cardCls } from "./LaundryCommon";
import LaundryServiceTax from "./LaundryServiceTax";

import Select from "../../components/common/Select";

const SECTIONS = [
  { key: "orders", label: "Orders", icon: Clock, title: "Orders and delivery time", help: "Due dates and handover rules." },
  { key: "pricing", label: "Pricing", icon: Wallet, title: "Pricing", help: "How tax and small orders are charged." },
  { key: "trips", label: "Pickup & Delivery", icon: Truck, title: "Pickup and delivery", help: "Fees filled in when staff add a pickup or delivery on New Order. They can change them there." },
  { key: "tags", label: "Tokens & Tags", icon: Tag, title: "Tokens and tags", help: "What gets printed for the customer and the clothes." },
  { key: "receipt", label: "Receipt", icon: Receipt, title: "Receipt", help: "Privacy and terms on the order receipt." },
  { key: "message", label: "Ready Message", icon: MessageSquare, title: "Ready message", help: "Text sent to the customer when an order is ready." },
  { key: "setup", label: "Defaults", icon: Wrench, title: "Default services and garments", help: "Add back any standard item that is missing." },
] as const;

type SectionKey = (typeof SECTIONS)[number]["key"];

const PLACEHOLDERS: Record<string, string> = {
  "{name}": "Anil", "{token}": "007", "{order_no}": "LO-00007", "{pieces}": "5", "{balance}": "120.00", "{shop}": "your shop",
};

function Row({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{label}</p>
        {help ? <p className="text-xs text-slate-500">{help}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-[#0146AD]" : "bg-slate-300"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

export default function LaundrySettingsPage() {
  const [params, setParams] = useSearchParams();
  const [settings, setSettings] = useState<LaundryAny>(null);
  const [saved, setSaved] = useState("");
  const [serviceTax, setServiceTax] = useState("");
  const [busy, setBusy] = useState(false);
  const section = SECTIONS.find((s) => s.key === params.get("section")) ?? SECTIONS[0];
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  // A branch view changes that branch's counter options only. Staff always work on their own branch.
  const scope = settings?.scope;
  const branchId: number | null = scope?.branch_id ?? null;
  const inBranch = branchId !== null;

  const loaded = (value: LaundryAny) => { setSettings(value); setSaved(JSON.stringify(value)); };

  useEffect(() => {
    laundryApi.getSettings().then(loaded).catch((e) => toast.error(apiErrorMessage(e, "Could not load settings.")));
    laundryApi.serviceTax().then((t: LaundryAny) => setServiceTax(t.label)).catch(() => setServiceTax(""));
  }, []);

  const set = (patch: LaundryAny) => setSettings((s: LaundryAny) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    try {
      // An emptied fee box means no fee.
      const values = { ...settings, pickup_fee: settings.pickup_fee ?? 0, delivery_fee: settings.delivery_fee ?? 0 };
      const body = inBranch
        ? { branch_id: branchId, ...Object.fromEntries((scope.branch_fields as string[]).map((f) => [f, values[f]])) }
        : values;
      loaded(await laundryApi.saveSettings(body));
      toast.success("Laundry settings saved");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
    } finally {
      setBusy(false);
    }
  };
  const openBranch = async (next: number | null) => {
    if (JSON.stringify(settings) !== saved && !window.confirm("Discard unsaved changes?")) return;
    try {
      loaded(await laundryApi.getSettings(next));
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load settings."));
    }
  };
  const followCompany = async () => {
    if (!window.confirm(`Remove the own settings of ${scope.branch_name} and follow the company settings?`)) return;
    setBusy(true);
    try {
      loaded(await laundryApi.saveSettings({ branch_id: branchId, use_company: true }));
      toast.success("The branch follows the company settings");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
    } finally {
      setBusy(false);
    }
  };
  const seed = async () => {
    setBusy(true);
    try {
      // After setup the server ignores this and uses the services' current tax.
      const result = await laundryApi.seed(null);
      // Only the setup fields change on the server; keep edits not yet saved in other sections.
      set({ seeded: result.settings.seeded, seeded_at: result.settings.seeded_at, min_charge_product_id: result.settings.min_charge_product_id });
      toast.success("Missing defaults added. Check prices in Laundry Masters → Price List.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Setup failed."));
    } finally {
      setBusy(false);
    }
  };

  if (!settings) return <LaundryShell page="laundry_settings" tabs={null} title="Laundry Settings"><p className="text-sm text-slate-500">Loading…</p></LaundryShell>;
  const dirty = JSON.stringify(settings) !== saved;

  // Settings that apply to every branch are greyed out in a branch view.
  const shared = (node: ReactNode) => <fieldset disabled={inBranch} className="min-w-0 divide-y divide-slate-100 disabled:opacity-50">{node}</fieldset>;
  const toggle = (field: string, label: string, help?: string) => (
    <Row label={label} help={help}><Toggle label={label} checked={!!settings[field]} onChange={(on) => set({ [field]: on })} /></Row>
  );
  const num = (field: string, label: string, unit: string, help?: string) => (
    <Row label={label} help={help}>
      <span className="flex items-center gap-2">
        <DecimalInput className={`${inputCls} !w-28 text-right`} aria-label={label} decimals={3}
          value={settings[field] == null || settings[field] === "" ? null : Number(settings[field])}
          onValueChange={(next) => set({ [field]: next })} />
        <span className="w-10 text-xs text-slate-500">{unit}</span>
      </span>
    </Row>
  );
  const message = String(settings.ready_message_template ?? "");
  const messagePreview = Object.entries(PLACEHOLDERS).reduce((text, [key, value]) => text.split(key).join(value), message);

  const bodies: Record<SectionKey, ReactNode> = {
    orders: (
      <>
        {shared(num("default_tat_hours", "Default turnaround", "hours", "Sets the due date of a new order."))}
        {shared(toggle("handover_requires_full_payment", "Full payment required at handover"))}
        {shared(toggle("billing_before_handover", "Bill before handover or delivery", "The order is billed on the Billing page first."))}
        {shared(num("damage_cap_multiple", "Maximum damage compensation", "× order total", "1 = up to the order total. Higher lets a damaged garment be paid at its value. A manager can go above it with a reason."))}
      </>
    ),
    pricing: (
      <>
        {shared(<LaundryServiceTax />)}
        {shared(toggle("prices_include_tax", "Prices include tax", "Turn off to add tax on top of the price list."))}
        {shared(num("min_order_amount", "Minimum order amount", "", "0 = no minimum."))}
      </>
    ),
    trips: (
      <>
        {num("pickup_fee", "Default pickup fee", "", "0 = no fee filled in.")}
        {num("delivery_fee", "Default delivery fee", "", "0 = no fee filled in.")}
      </>
    ),
    tags: (
      <>
        {shared(<>
          <Row label="Token printing mode" help="Applies to new orders. Existing orders keep their tokens.">
            <div className="w-full sm:w-80">
              <Select className={selectCls} aria-label="Token printing mode" value={settings.token_mode ?? "single"}
                onChange={(e) => set({ token_mode: e.target.value })}>
                <option value="single">Single order token (one token for the whole order)</option>
                <option value="category">Category-wise tokens (one token per garment category)</option>
                <option value="none">No token printing (order number and receipt only)</option>
              </Select>
            </div>
          </Row>
          {num("token_digits", "Token digits on print", "digits", "3 prints token 7 as 007.")}
        </>)}
        <Row label="Tokens and tags print on">
          <div className="w-full sm:w-80">
            <Select className={selectCls} aria-label="Tokens and tags print on" value={settings.tag_print_mode} onChange={(e) => set({ tag_print_mode: e.target.value })}>
              <option value="receipt_printer">Receipt printer (tag strip)</option>
              <option value="label_printer">Label printer (browser, label size from Print settings)</option>
              <option value="browser">Browser print</option>
              <option value="none">Do not print tags</option>
            </Select>
          </div>
        </Row>
        {toggle("tag_barcode", "Barcode on tags", "Turn off if your printer cannot print a scannable barcode.")}
        {shared(toggle("hide_phone_on_tags", "No phone number on tags"))}
      </>
    ),
    receipt: (
      <>
        {shared(toggle("mask_mobile_on_receipt", "Mask mobile on receipt"))}
        <div className="space-y-1 py-3">
          <label className="block text-sm font-medium text-slate-800" htmlFor="laundry-terms">Receipt terms</label>
          <textarea id="laundry-terms" className={`${inputCls} !h-56 py-2`} value={settings.terms_text ?? ""} onChange={(e) => set({ terms_text: e.target.value })} />
          <p className="text-xs text-slate-500">Terms that try to exclude liability for negligence may not be valid under consumer law.</p>
        </div>
        {isAdmin ? (
          <Row label="Printer, paper width and layout" help="These are shared print settings.">
            <Link className={btnSecondary} to="/settings/print">Open Print settings</Link>
          </Row>
        ) : null}
      </>
    ),
    message: (
      <div className="space-y-3 py-3">
        <textarea className={`${inputCls} !h-28 py-2`} aria-label="Ready message" value={message} onChange={(e) => set({ ready_message_template: e.target.value })} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Add:</span>
          {Object.keys(PLACEHOLDERS).map((key) => (
            <button key={key} type="button" className="rounded-full border border-slate-300 px-2.5 py-1 text-xs text-[#102c57] hover:bg-blue-50"
              onClick={() => set({ ready_message_template: `${message}${message && !message.endsWith(" ") ? " " : ""}${key}` })}>{key}</button>
          ))}
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold text-slate-600">Preview with sample details</p>
          <p className="max-w-md whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-emerald-50 p-3 text-sm text-slate-800">{messagePreview || "No message."}</p>
        </div>
      </div>
    ),
    setup: (
      <div className="space-y-3 py-3">
        <p className="text-sm text-slate-600">Adds only the standard services, garments and add-ons that are missing. Existing items, their prices and their tax are not changed.</p>
        <p className="text-sm text-slate-600">
          Added items use your current tax{serviceTax ? <>: <span className="font-semibold">{serviceTax}</span></> : null}.{" "}
          <button type="button" className="font-semibold text-[#0146AD] hover:underline" onClick={() => setParams({ section: "pricing" }, { replace: true })}>Change it in Pricing</button>
        </p>
        <div>
          <button type="button" className={btnSecondary} disabled={busy || inBranch || !isAdmin} onClick={() => void seed()}>Add missing defaults</button>
          {isAdmin && !inBranch ? null : <p className="mt-1 text-xs text-slate-500">Only the company admin adds defaults, for all branches.</p>}
        </div>
      </div>
    ),
  };

  return (
    <LaundryShell page="laundry_settings" tabs={null} title="Laundry Settings">
      {scope ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          {isAdmin && (scope.branches.length > 1 || scope.branches.some((b: LaundryAny) => b.has_own)) ? (
            <div className="w-64">
              <Select className={selectCls} aria-label="Settings for" value={branchId ?? ""}
                onChange={(e) => void openBranch(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Company (all branches)</option>
                {scope.branches.map((b: LaundryAny) => <option key={b.id} value={b.id}>{b.name}{b.has_own ? " (own settings)" : ""}</option>)}
              </Select>
            </div>
          ) : null}
          {inBranch ? (
            <p className="min-w-0 flex-1 text-xs text-slate-600">
              <span className="font-semibold text-[#102c57]">{scope.branch_name}</span> only: pickup and delivery fees, receipt terms, ready message,
              tag printing and tag barcode. Greyed settings apply to every branch{isAdmin ? "; change them under Company" : "; only the admin changes them"}.
              {scope.own_fields.length ? " This branch has its own values." : " This branch follows the company values."}
            </p>
          ) : scope.branches.some((b: LaundryAny) => b.has_own) ? (
            <p className="text-xs text-slate-600">Own settings, which win over these: {scope.branches.filter((b: LaundryAny) => b.has_own).map((b: LaundryAny) => b.name).join(", ")}.</p>
          ) : null}
          {inBranch && scope.own_fields.length ? (
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => void followCompany()}>Use company values</button>
          ) : null}
        </div>
      ) : null}
      <div className="grid items-start gap-4 md:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto md:flex-col">
          {SECTIONS.map((s) => (
            <button key={s.key} type="button" aria-current={s.key === section.key ? "page" : undefined}
              onClick={() => setParams({ section: s.key }, { replace: true })}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${s.key === section.key ? "bg-[#0146AD] text-white" : "text-[#102c57] hover:bg-slate-100"}`}>
              <s.icon size={17} aria-hidden="true" />{s.label}
            </button>
          ))}
        </nav>
        <section className={`${cardCls} max-w-3xl !p-0`}>
          <header className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-[#102c57]">{section.title}</h2>
            <p className="text-xs text-slate-500">{section.help}</p>
          </header>
          <div className="divide-y divide-slate-100 px-5 py-1">{bodies[section.key]}</div>
          <footer className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
            <span className="text-xs text-amber-700" role="status">{dirty ? "Unsaved changes" : ""}</span>
            <button type="button" className={btnPrimary} disabled={busy || !dirty} onClick={() => void save()}>Save</button>
          </footer>
        </section>
      </div>
    </LaundryShell>
  );
}

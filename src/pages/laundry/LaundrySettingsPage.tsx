// Laundry Settings and one-time setup (spec v5 sections 7.3, 8.6, 11.10).
// Printer, paper width, QR and label size stay in the existing Print settings.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/api";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { LaundryShell, btnPrimary, cardCls } from "./LaundryCommon";

import Select from "../../components/common/Select";
export default function LaundrySettingsPage() {
  const [settings, setSettings] = useState<LaundryAny>(null);
  const [taxes, setTaxes] = useState<LaundryAny[]>([]);
  const [taxId, setTaxId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    laundryApi.getSettings().then(setSettings).catch((e) => toast.error(apiErrorMessage(e, "Could not load settings.")));
    api.get("/tax").then((r) => setTaxes(r.data?.data || r.data || [])).catch(() => setTaxes([]));
  }, []);

  const set = (patch: LaundryAny) => setSettings((s: LaundryAny) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    try {
      setSettings(await laundryApi.saveSettings(settings));
      toast.success("Laundry settings saved");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
    } finally {
      setBusy(false);
    }
  };
  const seed = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.seed(taxId ? Number(taxId) : null);
      setSettings(result.settings);
      toast.success("Defaults ready. Now enter prices in Laundry Masters → Price List.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Setup failed."));
    } finally {
      setBusy(false);
    }
  };

  if (!settings) return <LaundryShell page="laundry_settings" tabs={null} title="Laundry Settings"><p className="text-sm text-slate-500">Loading…</p></LaundryShell>;
  const check = (field: string, label: string) => (
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings[field]} onChange={(e) => set({ [field]: e.target.checked })} /> {label}</label>
  );
  const num = (field: string, label: string) => (
    <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">{label}</span>
      <input className={inputCls} inputMode="decimal" value={settings[field] ?? ""} onChange={(e) => set({ [field]: e.target.value === "" ? null : Number(e.target.value) })} /></label>
  );

  return (
    <LaundryShell page="laundry_settings" tabs={null} title="Laundry Settings"
      subtitle="Printer, paper width (58/80 mm), QR code and label size are set in Settings → Print."
      actions={<button type="button" className={btnPrimary} disabled={busy} onClick={() => void save()}>Save</button>}>
      <div className={`${cardCls} mb-3`}>
        <h2 className="mb-2 text-sm font-semibold text-[#102c57]">Set up defaults {settings.seeded ? "(done)" : ""}</h2>
        <p className="mb-2 text-xs text-slate-500">Creates the Laundry services, garments, add-ons and order numbering. Uses the tax you choose; no tax is created and no price is invented. Safe to run again.</p>
        <div className="flex flex-wrap gap-2">
          <Select className={`${selectCls} max-w-xs`} value={taxId} onChange={(e) => setTaxId(e.target.value)}>
            <option value="">No tax on services</option>
            {taxes.map((t: LaundryAny) => <option key={t.id} value={t.id}>{t.tax_name ?? t.name} ({t.sales_rate ?? t.rate}%)</option>)}
          </Select>
          <button type="button" className={btnPrimary} disabled={busy} onClick={() => void seed()}>Set up defaults</button>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={`${cardCls} space-y-2`}>
          {num("default_tat_hours", "Default turnaround (hours)")}
          {check("express_enabled", "Express service")}
          {num("express_uplift_pct", "Express extra charge (%)")}
          {num("express_tat_hours", "Express turnaround (hours)")}
          {check("prices_include_tax", "Prices include tax")}
          {num("token_digits", "Token digits on print")}
          {num("min_order_amount", "Minimum order amount (0 = off)")}
          {check("handover_requires_full_payment", "Full payment required at handover")}
          {check("billing_before_handover", "Bill on the Billing page before handover or delivery")}
        </div>
        <div className={`${cardCls} space-y-2`}>
          {check("mask_mobile_on_receipt", "Mask mobile on receipt")}
          {check("hide_phone_on_tags", "No phone number on tags")}
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">Token printing mode</span>
            <Select className={selectCls} aria-label="Token printing mode" value={settings.token_mode ?? "single"}
              onChange={(e) => set({ token_mode: e.target.value })}>
              <option value="single">Single order token (one token for the whole order)</option>
              <option value="category">Category-wise tokens (one token per garment category)</option>
              <option value="none">No token printing (order number and receipt only)</option>
            </Select>
            <span className="mt-1 block text-[11px] text-slate-500">Applies to new orders. Existing orders keep their tokens.</span></label>
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">Tokens and tags print on (pending hardware check, Q1)</span>
            <Select className={selectCls} value={settings.tag_print_mode} onChange={(e) => set({ tag_print_mode: e.target.value })}>
              <option value="receipt_printer">Receipt printer (tag strip)</option>
              <option value="label_printer">Label printer (browser, label size from Print settings)</option>
              <option value="browser">Browser print</option>
              <option value="none">Do not print tags</option>
            </Select></label>
          {check("tag_barcode", "Print barcode on tags (turn off if your printer cannot print a scannable barcode)")}
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">Receipt terms</span>
            <textarea className={`${inputCls} h-40 py-2`} value={settings.terms_text ?? ""} onChange={(e) => set({ terms_text: e.target.value })} /></label>
          <p className="text-[11px] text-slate-500">Terms that try to exclude liability for negligence may not be valid under consumer law.</p>
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">Ready message ({"{name} {token} {order_no} {pieces} {balance} {shop}"})</span>
            <textarea className={`${inputCls} h-20 py-2`} value={settings.ready_message_template ?? ""} onChange={(e) => set({ ready_message_template: e.target.value })} /></label>
        </div>
      </div>
    </LaundryShell>
  );
}

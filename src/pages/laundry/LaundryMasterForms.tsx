// Laundry Masters: Services and Add-ons with create / edit / activate-deactivate.
// Each company configures its own list. A new service or add-on gets its own non-stock
// service product on the server (tax: chosen Tax Master entry, else the tax of the
// company's existing Laundry services), so no product picker is needed here.
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/api";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, btnPrimary, btnSecondary, tdCls, thCls } from "./LaundryCommon";

import Select from "../../components/common/Select";
function useTaxes() {
  const [taxes, setTaxes] = useState<LaundryAny[]>([]);
  useEffect(() => {
    api.get("/tax").then((r) => setTaxes(r.data?.data || r.data || [])).catch(() => setTaxes([]));
  }, []);
  return taxes;
}

function TaxSelect({ value, onChange, taxes }: { value: string; onChange: (v: string) => void; taxes: LaundryAny[] }) {
  return (
    <label className="text-xs text-slate-600">
      Tax
      <Select className={selectCls} aria-label="Tax" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Same tax as existing services</option>
        {taxes.map((t: LaundryAny) => (
          <option key={t.id} value={t.id}>{t.tax_name ?? t.name} ({t.sales_rate ?? t.rate}%)</option>
        ))}
      </Select>
    </label>
  );
}

const formCard = "mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3";

// ── Services ─────────────────────────────────────────────────────────────────

type ServiceForm = {
  id?: number;
  code: string;
  name: string;
  pricing_basis: string;
  tat_hours: string;
  min_kg: string;
  is_active: boolean;
  tax_id: string;
};

const NEW_SERVICE: ServiceForm = { code: "", name: "", pricing_basis: "per_unit", tat_hours: "48", min_kg: "", is_active: true, tax_id: "" };

function serviceFormProblem(f: ServiceForm): string {
  if (!f.code.trim() || !f.name.trim()) return "Service code and name are required.";
  const tat = Number(f.tat_hours);
  if (!Number.isInteger(tat) || tat < 1 || tat > 720) return "Turnaround must be a whole number from 1 to 720 hours.";
  if (f.pricing_basis === "per_kg" && f.min_kg !== "") {
    const kg = Number(f.min_kg);
    if (Number.isNaN(kg) || kg < 0 || kg > 500) return "Minimum kg must be from 0 to 500.";
  }
  return "";
}

export function LaundryServicesTab({ services, reload }: { services: LaundryAny[]; reload: () => void }) {
  const [form, setForm] = useState<ServiceForm | null>(null);
  const [saving, setSaving] = useState(false);
  const taxes = useTaxes();

  const save = async (body: LaundryAny, id?: number) => {
    setSaving(true);
    try {
      await laundryApi.saveService(body, id);
      toast.success(id ? "Service updated" : "Service created");
      setForm(null);
      reload();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the service."));
    } finally {
      setSaving(false);
    }
  };

  const submit = () => {
    if (!form) return;
    const problem = serviceFormProblem(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    void save({
      code: form.code.trim(),
      name: form.name.trim(),
      pricing_basis: form.pricing_basis,
      tat_hours: Number(form.tat_hours),
      min_kg: form.pricing_basis === "per_kg" && form.min_kg !== "" ? Number(form.min_kg) : null,
      is_active: form.is_active,
      ...(form.id ? {} : { tax_id: form.tax_id ? Number(form.tax_id) : null }),
    }, form.id);
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button type="button" className={btnPrimary} onClick={() => setForm({ ...NEW_SERVICE })}>Create Service</button>
      </div>
      {form ? (
        <div className={formCard}>
          <div className="mb-2 text-sm font-semibold text-[#102c57]">{form.id ? "Edit service" : "New service"}</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-slate-600">Code *
              <input className={inputCls} aria-label="Service code" maxLength={16} value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })} /></label>
            <label className="text-xs text-slate-600">Name *
              <input className={inputCls} aria-label="Service name" maxLength={70} value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="text-xs text-slate-600">Pricing
              <Select className={selectCls} aria-label="Pricing" value={form.pricing_basis}
                onChange={(e) => setForm({ ...form, pricing_basis: e.target.value })}>
                <option value="per_unit">Per piece</option>
                <option value="per_kg">Per kg</option>
              </Select></label>
            <label className="text-xs text-slate-600">Turnaround (hours) *
              <input className={inputCls} aria-label="Turnaround hours" inputMode="numeric" value={form.tat_hours}
                onChange={(e) => setForm({ ...form, tat_hours: e.target.value })} /></label>
            {form.pricing_basis === "per_kg" ? (
              <label className="text-xs text-slate-600">Minimum kg
                <input className={inputCls} aria-label="Minimum kg" inputMode="decimal" value={form.min_kg}
                  onChange={(e) => setForm({ ...form, min_kg: e.target.value })} /></label>
            ) : null}
            {!form.id ? <TaxSelect value={form.tax_id} taxes={taxes} onChange={(v) => setForm({ ...form, tax_id: v })} /> : null}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active
            </label>
          </div>
          {form.id ? <p className="mt-1 text-[11px] text-slate-500">The pricing type cannot change once the service has prices or orders.</p> : null}
          <div className="mt-2 flex gap-2">
            <button type="button" className={btnPrimary} disabled={saving} onClick={submit}>{saving ? "Saving…" : "Save"}</button>
            <button type="button" className={btnSecondary} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </div>
      ) : null}
      {services.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr>{["Code", "Name", "Pricing", "Turnaround (h)", "Min kg", "Active", ""].map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td className={tdCls}>{s.code}</td>
                  <td className={tdCls}>{s.name}</td>
                  <td className={tdCls}>{s.pricing_basis === "per_kg" ? "Per kg" : "Per piece"}</td>
                  <td className={tdCls}>{s.tat_hours ?? "-"}</td>
                  <td className={tdCls}>{s.pricing_basis === "per_kg" ? (s.min_kg ?? "-") : "-"}</td>
                  <td className={tdCls}>
                    <input type="checkbox" checked={s.is_active} aria-label={`Active ${s.name}`} disabled={saving}
                      onChange={(e) => void save({ is_active: e.target.checked }, s.id)} />
                  </td>
                  <td className={tdCls}>
                    <button type="button" className="text-xs font-semibold text-[#0146AD]"
                      onClick={() => setForm({
                        id: s.id, code: s.code, name: s.name, pricing_basis: s.pricing_basis,
                        tat_hours: String(s.tat_hours ?? 48), min_kg: s.min_kg == null ? "" : String(s.min_kg),
                        is_active: s.is_active, tax_id: "",
                      })}>Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>No services yet. Create one, or run Set up defaults in Laundry Settings.</Empty>}
    </>
  );
}

// ── Add-ons ──────────────────────────────────────────────────────────────────

type AddonForm = { id?: number; name: string; charge_basis: string; rate: string; is_active: boolean; tax_id: string };

const ADDON_BASIS_LABEL: Record<string, string> = { per_piece: "Per piece", per_order: "Per order", per_line: "Per line" };

function addonFormProblem(f: AddonForm): string {
  if (!f.name.trim()) return "Add-on name is required.";
  const rate = Number(f.rate);
  if (f.rate.trim() === "" || Number.isNaN(rate) || rate < 0) return "Rate must be 0 or more.";
  return "";
}

export function LaundryAddonsTab() {
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [form, setForm] = useState<AddonForm | null>(null);
  const [saving, setSaving] = useState(false);
  const taxes = useTaxes();
  const load = useCallback(() => {
    laundryApi.addons().then(setRows).catch(() => setRows([]));
  }, []);
  useEffect(load, [load]);

  const save = async (body: LaundryAny, id?: number) => {
    setSaving(true);
    try {
      await laundryApi.saveAddon(body, id);
      toast.success(id ? "Add-on updated" : "Add-on created");
      setForm(null);
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the add-on."));
    } finally {
      setSaving(false);
    }
  };

  const submit = () => {
    if (!form) return;
    const problem = addonFormProblem(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    void save({
      name: form.name.trim(), charge_basis: form.charge_basis, rate: Number(form.rate), is_active: form.is_active,
      ...(form.id ? {} : { tax_id: form.tax_id ? Number(form.tax_id) : null }),
    }, form.id);
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button type="button" className={btnPrimary}
          onClick={() => setForm({ name: "", charge_basis: "per_piece", rate: "0", is_active: true, tax_id: "" })}>Create Add-on</button>
      </div>
      {form ? (
        <div className={formCard}>
          <div className="mb-2 text-sm font-semibold text-[#102c57]">{form.id ? "Edit add-on" : "New add-on"}</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-slate-600">Name *
              <input className={inputCls} aria-label="Add-on name" maxLength={80} value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="text-xs text-slate-600">Charge
              <Select className={selectCls} aria-label="Charge" value={form.charge_basis}
                onChange={(e) => setForm({ ...form, charge_basis: e.target.value })}>
                <option value="per_piece">Per piece</option>
                <option value="per_order">Per order</option>
                {form.charge_basis === "per_line" ? <option value="per_line">Per line</option> : null}
              </Select></label>
            <label className="text-xs text-slate-600">Rate *
              <input className={inputCls} aria-label="Add-on rate" inputMode="decimal" value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })} /></label>
            {!form.id ? <TaxSelect value={form.tax_id} taxes={taxes} onChange={(v) => setForm({ ...form, tax_id: v })} /> : null}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active
            </label>
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" className={btnPrimary} disabled={saving} onClick={submit}>{saving ? "Saving…" : "Save"}</button>
            <button type="button" className={btnSecondary} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </div>
      ) : null}
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px]">
            <thead>
              <tr>{["Name", "Charge", "Rate", "Active", ""].map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className={tdCls}>{a.name}</td>
                  <td className={tdCls}>{ADDON_BASIS_LABEL[a.charge_basis] ?? a.charge_basis}</td>
                  <td className={tdCls}>{Number(a.rate).toFixed(2)}</td>
                  <td className={tdCls}>
                    <input type="checkbox" checked={a.is_active} aria-label={`Active ${a.name}`} disabled={saving}
                      onChange={(e) => void save({ is_active: e.target.checked }, a.id)} />
                  </td>
                  <td className={tdCls}>
                    <button type="button" className="text-xs font-semibold text-[#0146AD]"
                      onClick={() => setForm({ id: a.id, name: a.name, charge_basis: a.charge_basis, rate: String(a.rate), is_active: a.is_active, tax_id: "" })}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>No add-ons yet. Create one, or run Set up defaults in Laundry Settings.</Empty>}
    </>
  );
}

// Laundry Masters: Garments, Services, Price List, Add-ons (spec v5 sections 7.4-7.7).
// No hard delete: masters are deactivated. Prices are entered by the admin (none are invented).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, btnPrimary, btnSecondary, tdCls, thCls } from "./LaundryCommon";

const GROUPS = ["men", "women", "kids", "household", "footwear", "accessories", "other"];
type Tab = "garments" | "services" | "price-list" | "addons";

function GarmentsTab({ services }: { services: LaundryAny[] }) {
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [form, setForm] = useState<LaundryAny>({ name: "", short_code: "", group_code: "men", unit: "piece", tags_per_unit: 1, default_service_id: "" });
  const load = useCallback(() => { laundryApi.garments().then(setRows).catch(() => setRows([])); }, []);
  useEffect(load, [load]);
  const save = async (body: LaundryAny, id?: number) => {
    try {
      await laundryApi.saveGarment(body, id);
      toast.success("Saved");
      load();
      if (!id) setForm({ ...form, name: "", short_code: "" });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
    }
  };
  return (
    <>
      <div className="mb-3 grid gap-2 md:grid-cols-7">
        <input className={inputCls} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className={inputCls} placeholder="Tag code (e.g. SHT)" value={form.short_code} maxLength={8} onChange={(e) => setForm({ ...form, short_code: e.target.value })} />
        <select className={selectCls} value={form.group_code} onChange={(e) => setForm({ ...form, group_code: e.target.value })}>
          {GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select className={selectCls} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
          <option value="piece">piece</option><option value="pair">pair</option><option value="set">set</option>
        </select>
        <input className={inputCls} type="number" min={1} max={10} value={form.tags_per_unit} onChange={(e) => setForm({ ...form, tags_per_unit: Number(e.target.value) || 1 })} />
        <select className={selectCls} value={form.default_service_id} onChange={(e) => setForm({ ...form, default_service_id: e.target.value })}>
          <option value="">Default service</option>
          {services.filter((s) => s.pricing_basis === "per_unit").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button type="button" className={btnPrimary} onClick={() => void save({ ...form, default_service_id: form.default_service_id ? Number(form.default_service_id) : null })}>Add garment</button>
      </div>
      {rows.length ? (
        <table className="w-full">
          <thead><tr>{["Name", "Tag code", "Group", "Unit", "Tags / unit", "Default service", "Active"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((g) => (
            <tr key={g.id}>
              <td className={tdCls}>{g.name}</td><td className={tdCls}>{g.short_code}</td><td className={tdCls}>{g.group_code}</td>
              <td className={tdCls}>{g.unit}</td><td className={tdCls}>{g.tags_per_unit}</td>
              <td className={tdCls}>{services.find((s) => s.id === g.default_service_id)?.name ?? "-"}</td>
              <td className={tdCls}><input type="checkbox" checked={g.is_active} aria-label={`Active ${g.name}`} onChange={(e) => void save({ is_active: e.target.checked }, g.id)} /></td>
            </tr>
          ))}</tbody>
        </table>
      ) : <Empty>No garments yet. Run Set up defaults in Laundry Settings.</Empty>}
    </>
  );
}

function ServicesTab({ services, reload }: { services: LaundryAny[]; reload: () => void }) {
  const save = async (body: LaundryAny, id: number) => {
    try {
      await laundryApi.saveService(body, id);
      toast.success("Saved");
      reload();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
    }
  };
  return services.length ? (
    <table className="w-full">
      <thead><tr>{["Code", "Name", "Pricing", "Turnaround (h)", "Min kg", "Active"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
      <tbody>{services.map((s) => (
        <tr key={s.id}>
          <td className={tdCls}>{s.code}</td><td className={tdCls}>{s.name}</td><td className={tdCls}>{s.pricing_basis === "per_kg" ? "per kg" : "per piece"}</td>
          <td className={tdCls}><input className={`${inputCls} w-24`} defaultValue={s.tat_hours ?? ""} onBlur={(e) => e.target.value && Number(e.target.value) !== s.tat_hours && void save({ tat_hours: Number(e.target.value) }, s.id)} /></td>
          <td className={tdCls}>{s.pricing_basis === "per_kg" ? <input className={`${inputCls} w-24`} defaultValue={s.min_kg ?? ""} onBlur={(e) => e.target.value !== String(s.min_kg ?? "") && void save({ min_kg: Number(e.target.value) || 0 }, s.id)} /> : "-"}</td>
          <td className={tdCls}><input type="checkbox" checked={s.is_active} aria-label={`Active ${s.name}`} onChange={(e) => void save({ is_active: e.target.checked }, s.id)} /></td>
        </tr>
      ))}</tbody>
    </table>
  ) : <Empty>No services yet. Run Set up defaults in Laundry Settings.</Empty>;
}

function PriceListTab({ services }: { services: LaundryAny[] }) {
  const [garments, setGarments] = useState<LaundryAny[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const key = (serviceId: number, garmentId: number | null) => `${serviceId}:${garmentId ?? 0}`;
  useEffect(() => {
    Promise.all([laundryApi.garments(), laundryApi.prices()]).then(([g, p]) => {
      setGarments((g || []).filter((x: LaundryAny) => x.is_active));
      const next: Record<string, string> = {};
      for (const row of p || []) if (!row.branch_id) next[key(row.service_id, row.garment_type_id)] = String(row.rate);
      setValues(next);
    }).catch(() => undefined);
  }, []);
  const unit = useMemo(() => services.filter((s) => s.pricing_basis === "per_unit" && s.is_active), [services]);
  const perKg = useMemo(() => services.filter((s) => s.pricing_basis === "per_kg" && s.is_active), [services]);
  const save = async () => {
    const rows = Object.entries(values).filter(([, v]) => v !== "" && !Number.isNaN(Number(v))).map(([k, v]) => {
      const [serviceId, garmentId] = k.split(":").map(Number);
      return { service_id: serviceId, garment_type_id: garmentId || null, branch_id: null, rate: Number(v) };
    });
    setSaving(true);
    try {
      await laundryApi.savePrices(rows);
      toast.success(`${rows.length} prices saved`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save prices."));
    } finally {
      setSaving(false);
    }
  };
  const cell = (serviceId: number, garmentId: number | null) => (
    <input className={`${inputCls} h-8 w-24 text-right`} inputMode="decimal" value={values[key(serviceId, garmentId)] ?? ""}
      aria-label="Rate" onChange={(e) => setValues({ ...values, [key(serviceId, garmentId)]: e.target.value })} />
  );
  return (
    <>
      <div className="mb-2 flex items-center gap-2">
        <p className="text-xs text-slate-500">Rates for all branches (tax as set in Laundry Settings). Empty cell = not offered.</p>
        <button type="button" className={`${btnPrimary} ml-auto`} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save prices"}</button>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[640px]">
          <thead><tr><th className={thCls}>Garment</th>{unit.map((s) => <th key={s.id} className={thCls}>{s.name}</th>)}</tr></thead>
          <tbody>{garments.map((g) => (
            <tr key={g.id}><td className={tdCls}>{g.name}</td>{unit.map((s) => <td key={s.id} className={tdCls}>{cell(s.id, g.id)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      {perKg.length ? (
        <div className="mt-3 flex flex-wrap gap-3">
          {perKg.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm">{s.name} (per kg) {cell(s.id, null)}</label>)}
        </div>
      ) : null}
    </>
  );
}

function AddonsTab() {
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const load = useCallback(() => { laundryApi.addons().then(setRows).catch(() => setRows([])); }, []);
  useEffect(load, [load]);
  const save = async (body: LaundryAny, id: number) => {
    try {
      await laundryApi.saveAddon(body, id);
      toast.success("Saved");
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save."));
    }
  };
  return rows.length ? (
    <table className="w-full">
      <thead><tr>{["Name", "Charge", "Rate", "Active"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((a) => (
        <tr key={a.id}>
          <td className={tdCls}>{a.name}</td><td className={tdCls}>{a.charge_basis.replace("_", " ")}</td>
          <td className={tdCls}><input className={`${inputCls} w-24`} defaultValue={a.rate} onBlur={(e) => Number(e.target.value) !== a.rate && void save({ rate: Number(e.target.value) || 0 }, a.id)} /></td>
          <td className={tdCls}><input type="checkbox" checked={a.is_active} aria-label={`Active ${a.name}`} onChange={(e) => void save({ is_active: e.target.checked }, a.id)} /></td>
        </tr>
      ))}</tbody>
    </table>
  ) : <Empty>No add-ons yet. Run Set up defaults in Laundry Settings.</Empty>;
}

export default function LaundryMastersPage() {
  const { tab = "garments" } = useParams();
  const [services, setServices] = useState<LaundryAny[]>([]);
  const reload = useCallback(() => { laundryApi.services().then(setServices).catch(() => setServices([])); }, []);
  useEffect(reload, [reload]);
  const titles: Record<Tab, string> = { garments: "Garments", services: "Services", "price-list": "Price List", addons: "Add-ons" };
  const current = (tab as Tab) in titles ? (tab as Tab) : "garments";
  return (
    <LaundryShell page="laundry_masters" tabs="laundryMasters" title={titles[current]}
      actions={<button type="button" className={btnSecondary} onClick={reload}>Refresh</button>}>
      {current === "garments" ? <GarmentsTab services={services} /> : null}
      {current === "services" ? <ServicesTab services={services} reload={reload} /> : null}
      {current === "price-list" ? <PriceListTab services={services} /> : null}
      {current === "addons" ? <AddonsTab /> : null}
    </LaundryShell>
  );
}

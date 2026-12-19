// Laundry Masters: Garments, Services and Add-ons. A clean list with search and status, and a
// side-panel form to create or edit. No hard delete: masters are made inactive, so old orders
// keep them. A new service or add-on gets its own non-stock service product on the server with
// the shop tax (Laundry Settings > Pricing), so no product or tax picker is needed here.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, tdCls, thCls } from "./LaundryCommon";
import { ActiveField, Choice, EditButton, Field, FormSection, MasterDrawer, MasterToolbar, StatusPill, TaxNote } from "./LaundryMasterUi";
import { groupLabel, hoursLabel, matches, money } from "./laundryFormat";
import { GarmentIcon } from "./LaundryGarmentIcon";
import { GARMENT_ICON_KEYS, garmentIconKey } from "./laundryGarmentIcons";
import { SERVICE_SWATCHES, colorHex, serviceTones } from "./laundryServiceColors";

const GROUPS = ["men", "women", "kids", "household", "footwear", "accessories", "other"];

function useSaver<T>(save: (body: LaundryAny, id?: number) => Promise<T>, noun: string, after: () => void) {
  const [saving, setSaving] = useState(false);
  const run = async (body: LaundryAny, id?: number, done?: () => void) => {
    setSaving(true);
    try {
      await save(body, id);
      toast.success(id ? `${noun} updated` : `${noun} created`);
      done?.();
      after();
    } catch (error) {
      toast.error(apiErrorMessage(error, `Could not save the ${noun.toLowerCase()}.`));
    } finally {
      setSaving(false);
    }
  };
  return { saving, run };
}

// ── Garments ─────────────────────────────────────────────────────────────────

type GarmentForm = {
  id?: number;
  name: string;
  local_name: string;
  short_code: string;
  group_code: string;
  unit: string;
  tags_per_unit: string;
  parts: string[];
  default_service_id: string;
  is_active: boolean;
  icon?: string;        // "" or missing = from the name
  savedIcon?: string;
};

const NEW_GARMENT: GarmentForm = {
  name: "", local_name: "", short_code: "", group_code: "men", unit: "piece", tags_per_unit: "1", parts: [],
  default_service_id: "", is_active: true,
};

const UNIT_OPTIONS = [
  { value: "piece", label: "Piece", help: "One item, e.g. shirt" },
  { value: "pair", label: "Pair", help: "Two that go together" },
  { value: "set", label: "Set", help: "Several parts, e.g. suit" },
];

function garmentProblem(f: GarmentForm): string {
  if (!f.name.trim()) return "Enter the garment name.";
  if (!f.short_code.trim()) return "Enter the tag code, e.g. SHT.";
  const tags = Number(f.tags_per_unit);
  if (!Number.isInteger(tags) || tags < 1 || tags > 10) return "Tags per item must be a whole number from 1 to 10.";
  return "";
}

export function LaundryGarmentsTab({ services }: { services: LaundryAny[] }) {
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [form, setForm] = useState<GarmentForm | null>(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const load = useCallback(() => { laundryApi.garments().then((d: LaundryAny) => setRows(d || [])).catch(() => setRows([])); }, []);
  useEffect(load, [load]);
  const { saving, run } = useSaver(laundryApi.saveGarment, "Garment", load);

  const shown = rows.filter((g) => (!group || g.group_code === group) && matches(query, g.name, g.local_name, g.short_code));
  const pieceServices = services.filter((s) => s.pricing_basis === "per_unit");
  const serviceName = (id: number | null) => services.find((s) => s.id === id)?.name ?? "-";
  const tags = Math.min(10, Math.max(1, Number(form?.tags_per_unit) || 1));

  const edit = (g: LaundryAny) => setForm({
    id: g.id, name: g.name, local_name: g.local_name ?? "", short_code: g.short_code, group_code: g.group_code || "other",
    unit: g.unit || "piece", tags_per_unit: String(g.tags_per_unit ?? 1), parts: g.parts ?? [],
    default_service_id: g.default_service_id ? String(g.default_service_id) : "", is_active: g.is_active,
    icon: g.icon ?? "", savedIcon: g.icon ?? "",
  });
  const set = (patch: Partial<GarmentForm>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const setUnit = (unit: string) => set({ unit, ...(unit === "set" && Number(form?.tags_per_unit) < 2 ? { tags_per_unit: "2" } : {}) });

  const submit = () => {
    if (!form) return;
    const problem = garmentProblem(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    const parts = form.parts.slice(0, tags).map((p) => p.trim()).filter(Boolean);
    void run({
      name: form.name.trim(), local_name: form.local_name.trim() || null, short_code: form.short_code.trim().toUpperCase(),
      group_code: form.group_code, unit: form.unit, tags_per_unit: tags, parts: tags > 1 && parts.length ? parts : null,
      default_service_id: form.default_service_id ? Number(form.default_service_id) : null, is_active: form.is_active,
      ...(form.icon || form.savedIcon ? { icon: form.icon || null } : {}),
    }, form.id, () => setForm(null));
  };

  return (
    <>
      <MasterToolbar query={query} onQuery={setQuery} placeholder="Search garments" shown={shown.length} total={rows.length}
        noun="garments" createLabel="Create Garment" onCreate={() => setForm({ ...NEW_GARMENT })}
        filters={(
          <div className="w-44">
            <Select className={selectCls} aria-label="Group" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">All groups</option>
              {GROUPS.map((g) => <option key={g} value={g}>{groupLabel(g)}</option>)}
            </Select>
          </div>
        )} />
      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[760px] [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:bg-slate-50 [&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:bg-white [&_td:last-child]:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]">
            <thead><tr>{["Garment", "Tag code", "Group", "Unit", "Usual service", "Status", ""].map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className={tdCls}>
                    <div className="flex items-center gap-2">
                      <GarmentIcon name={garmentIconKey(g)} size={22} className="shrink-0 text-[#0146AD]" />
                      <div>
                        <div className="font-semibold text-[#102c57]">{g.name}</div>
                        {g.local_name ? <div className="text-xs text-slate-500">{g.local_name}</div> : null}
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}><span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{g.short_code}</span></td>
                  <td className={tdCls}>{groupLabel(g.group_code)}</td>
                  <td className={tdCls}>
                    {groupLabel(g.unit)}
                    {Number(g.tags_per_unit) > 1 ? <div className="text-xs text-slate-500">{g.tags_per_unit} tags{g.parts?.length ? `: ${g.parts.join(", ")}` : ""}</div> : null}
                  </td>
                  <td className={tdCls}>{serviceName(g.default_service_id)}</td>
                  <td className={tdCls}><StatusPill active={g.is_active} /></td>
                  <td className={`${tdCls} text-right`}><EditButton label={`Edit ${g.name}`} onClick={() => edit(g)} /></td>
                </tr>
              ))}
              {shown.length === 0 ? <tr><td colSpan={7} className={`${tdCls} py-6 text-center text-slate-500`}>No garment matches.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : <Empty>No garments yet. Create one, or add the standard list in Laundry Settings › Defaults.</Empty>}

      <MasterDrawer open={!!form} title={form?.id ? "Edit Garment" : "Create Garment"} onClose={() => setForm(null)}
        onSubmit={submit} saving={saving} submitLabel={form?.id ? "Save" : "Create"}>
        {form ? (
          <>
            <FormSection title="Garment">
              <Field label="Name" required htmlFor="garment-name">
                <input id="garment-name" className={inputCls} maxLength={80} value={form.name} placeholder="e.g. Shirt"
                  onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="Local name" htmlFor="garment-local" help="Shown under the name, e.g. in Malayalam or Arabic.">
                <input id="garment-local" className={inputCls} maxLength={80} value={form.local_name}
                  onChange={(e) => set({ local_name: e.target.value })} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tag code" required htmlFor="garment-code" help="Printed on tags. Up to 8 letters.">
                  <input id="garment-code" className={`${inputCls} font-mono uppercase`} maxLength={8} value={form.short_code} placeholder="SHT"
                    onChange={(e) => set({ short_code: e.target.value.toUpperCase().replace(/\s/g, "") })} />
                </Field>
                <Field label="Group" help="New Order category tab.">
                  <Select className={selectCls} aria-label="Garment group" value={form.group_code} onChange={(e) => set({ group_code: e.target.value })}>
                    {GROUPS.map((g) => <option key={g} value={g}>{groupLabel(g)}</option>)}
                  </Select>
                </Field>
              </div>
            </FormSection>
            <FormSection title="Icon">
              <Field label="Icon on New Order" help="Auto picks one from the name.">
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Garment icon">
                  {["", ...GARMENT_ICON_KEYS].map((key) => {
                    const active = (form.icon ?? "") === key;
                    return (
                      <button key={key || "auto"} type="button" role="radio" aria-checked={active} aria-label={key || "Auto icon"} title={key || "Auto"}
                        className={`flex h-10 min-w-10 items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-semibold ${active ? "border-[#0146AD] bg-blue-50 text-[#0146AD] ring-1 ring-[#0146AD]" : "border-slate-200 text-slate-600 hover:border-[#0146AD]"}`}
                        onClick={() => set({ icon: key })}>
                        <GarmentIcon name={key || garmentIconKey({ name: form.name })} size={22} />
                        {key ? null : "Auto"}
                      </button>
                    );
                  })}
                </div>
              </Field>
            </FormSection>
            <FormSection title="Tags">
              <Choice label="Unit" value={form.unit} options={UNIT_OPTIONS} onChange={setUnit} columns={3} />
              <Field label="Tags per item" htmlFor="garment-tags" help="One tag for each part that goes to the wash separately.">
                <input id="garment-tags" className={`${inputCls} !w-28`} inputMode="numeric" value={form.tags_per_unit}
                  onChange={(e) => set({ tags_per_unit: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
              </Field>
              {tags > 1 ? (
                <Field label="Part names" help="Printed on each tag. Leave empty to print the garment name.">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Array.from({ length: tags }, (_, i) => (
                      <input key={i} className={inputCls} aria-label={`Part ${i + 1} name`} maxLength={30} placeholder={`Part ${i + 1}, e.g. ${i === 0 ? "Jacket" : "Trouser"}`}
                        value={form.parts[i] ?? ""}
                        onChange={(e) => set({ parts: Array.from({ length: tags }, (__, k) => (k === i ? e.target.value : form.parts[k] ?? "")) })} />
                    ))}
                  </div>
                </Field>
              ) : null}
            </FormSection>
            <FormSection title="Order">
              <Field label="Usual service" help="Used when staff tap this garment on New Order.">
                <Select className={selectCls} aria-label="Usual service" value={form.default_service_id}
                  onChange={(e) => set({ default_service_id: e.target.value })}>
                  <option value="">None (choose on New Order)</option>
                  {pieceServices.filter((s) => s.is_active || String(s.id) === form.default_service_id)
                    .map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
              <ActiveField checked={form.is_active} onChange={(on) => set({ is_active: on })}
                help="Inactive garments are hidden on New Order. Saved orders keep them." />
            </FormSection>
          </>
        ) : null}
      </MasterDrawer>
    </>
  );
}

// ── Services ─────────────────────────────────────────────────────────────────

type ServiceForm = {
  id?: number;
  code: string;
  name: string;
  local_name: string;
  pricing_basis: string;
  tat_hours: string;
  min_kg: string;
  is_active: boolean;
  color?: string;       // "" or missing = automatic
  savedColor?: string;
};

const NEW_SERVICE: ServiceForm = { code: "", name: "", local_name: "", pricing_basis: "per_unit", tat_hours: "48", min_kg: "", is_active: true };

function serviceProblem(f: ServiceForm): string {
  if (!f.name.trim()) return "Enter the service name.";
  if (!f.code.trim()) return "Enter the service code.";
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
  const [query, setQuery] = useState("");
  const { saving, run } = useSaver(laundryApi.saveService, "Service", reload);
  const shown = services.filter((s) => matches(query, s.name, s.local_name, s.code));
  const toneOf = serviceTones(services as { id: number; color?: string | null }[]);
  const set = (patch: Partial<ServiceForm>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const edit = (s: LaundryAny) => setForm({
    id: s.id, code: s.code, name: s.name, local_name: s.local_name ?? "", pricing_basis: s.pricing_basis,
    tat_hours: String(s.tat_hours ?? 48), min_kg: s.min_kg == null ? "" : String(s.min_kg), is_active: s.is_active,
    color: s.color ?? "", savedColor: s.color ?? "",
  });

  const submit = () => {
    if (!form) return;
    const problem = serviceProblem(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    void run({
      code: form.code.trim(), name: form.name.trim(), local_name: form.local_name.trim() || null,
      pricing_basis: form.pricing_basis, tat_hours: Number(form.tat_hours),
      min_kg: form.pricing_basis === "per_kg" && form.min_kg !== "" ? Number(form.min_kg) : null, is_active: form.is_active,
      ...(form.color || form.savedColor ? { color: form.color || null } : {}),
    }, form.id, () => setForm(null));
  };

  return (
    <>
      <MasterToolbar query={query} onQuery={setQuery} placeholder="Search services" shown={shown.length} total={services.length}
        noun="services" createLabel="Create Service" onCreate={() => setForm({ ...NEW_SERVICE })} />
      {services.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[680px] [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:bg-slate-50 [&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:bg-white [&_td:last-child]:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]">
            <thead><tr>{["Service", "Code", "Pricing", "Turnaround", "Status", ""].map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className={tdCls}>
                    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-sm font-semibold ${toneOf(s.id).chip}`} style={toneOf(s.id).style}>{s.name}</span>
                    {s.local_name ? <div className="text-xs text-slate-500">{s.local_name}</div> : null}
                  </td>
                  <td className={tdCls}><span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{s.code}</span></td>
                  <td className={tdCls}>
                    {s.pricing_basis === "per_kg" ? "Per kg" : "Per piece"}
                    {s.pricing_basis === "per_kg" && s.min_kg ? <div className="text-xs text-slate-500">min {Number(s.min_kg)} kg</div> : null}
                  </td>
                  <td className={tdCls}>{hoursLabel(s.tat_hours)}</td>
                  <td className={tdCls}><StatusPill active={s.is_active} /></td>
                  <td className={`${tdCls} text-right`}><EditButton label={`Edit ${s.name}`} onClick={() => edit(s)} /></td>
                </tr>
              ))}
              {shown.length === 0 ? <tr><td colSpan={6} className={`${tdCls} py-6 text-center text-slate-500`}>No service matches.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : <Empty>No services yet. Create one, or add the standard list in Laundry Settings › Defaults.</Empty>}

      <MasterDrawer open={!!form} title={form?.id ? "Edit Service" : "Create Service"} onClose={() => setForm(null)}
        onSubmit={submit} saving={saving} submitLabel={form?.id ? "Save" : "Create"}>
        {form ? (
          <>
            <FormSection title="Service">
              <Field label="Name" required htmlFor="service-name">
                <input id="service-name" className={inputCls} maxLength={70} value={form.name} placeholder="e.g. Wash & Iron"
                  onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="Local name" htmlFor="service-local">
                <input id="service-local" className={inputCls} maxLength={80} value={form.local_name}
                  onChange={(e) => set({ local_name: e.target.value })} />
              </Field>
              <Field label="Code" required htmlFor="service-code" help="Short code, e.g. WI.">
                <input id="service-code" className={`${inputCls} !w-40 font-mono uppercase`} maxLength={16} value={form.code}
                  onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, "") })} />
              </Field>
            </FormSection>
            <FormSection title="Colour">
              <Field label="Colour on New Order" help="Tiles and order lines of this service use it.">
                <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Service colour">
                  <button type="button" role="radio" aria-checked={!form.color} onClick={() => set({ color: "" })}
                    className={`h-8 rounded-full border px-3 text-xs font-semibold ${!form.color ? "border-[#0146AD] bg-blue-50 text-[#0146AD] ring-1 ring-[#0146AD]" : "border-slate-300 text-slate-600"}`}>Auto</button>
                  {Object.entries(SERVICE_SWATCHES).map(([c, hex]) => (
                    <button key={c} type="button" role="radio" aria-checked={form.color === c} aria-label={c} title={c} onClick={() => set({ color: c })}
                      style={{ backgroundColor: hex }}
                      className={`h-8 w-8 rounded-full ${form.color === c ? "ring-2 ring-[#102c57] ring-offset-2" : ""}`} />
                  ))}
                  <label className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-xs font-semibold text-slate-600 ${form.color?.startsWith("#") ? "border-[#0146AD] ring-1 ring-[#0146AD]" : "border-slate-300"}`}>
                    <input type="color" aria-label="Any colour" className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                      value={colorHex(form.color) ?? "#2563eb"} onChange={(e) => set({ color: e.target.value })} />
                    Any colour
                  </label>
                </div>
              </Field>
            </FormSection>
            <FormSection title="Pricing">
              <Choice label="Pricing" value={form.pricing_basis} onChange={(v) => set({ pricing_basis: v })} options={[
                { value: "per_unit", label: "Per piece", help: "A rate for each garment in the Price List" },
                { value: "per_kg", label: "Per kg", help: "Weighed; one rate per kg" },
              ]} />
              {form.id ? <p className="text-xs text-slate-500">The pricing type cannot change once the service has prices or orders.</p> : null}
              {form.pricing_basis === "per_kg" ? (
                <Field label="Minimum kg" htmlFor="service-minkg" help="A smaller load is billed at this weight. Empty = no minimum.">
                  <input id="service-minkg" className={`${inputCls} !w-28`} inputMode="decimal" value={form.min_kg}
                    onChange={(e) => set({ min_kg: e.target.value })} />
                </Field>
              ) : null}
              <TaxNote />
            </FormSection>
            <FormSection title="Order">
              <Field label="Turnaround (hours)" required htmlFor="service-tat" help="Sets the due date of a new order. 24 = next day.">
                <input id="service-tat" className={`${inputCls} !w-28`} inputMode="numeric" value={form.tat_hours}
                  onChange={(e) => set({ tat_hours: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
              </Field>
              <ActiveField checked={form.is_active} onChange={(on) => set({ is_active: on })}
                help="Inactive services are hidden on New Order. Saved orders keep them." />
            </FormSection>
          </>
        ) : null}
      </MasterDrawer>
    </>
  );
}

// ── Add-ons ──────────────────────────────────────────────────────────────────

type AddonForm = { id?: number; name: string; charge_basis: string; rate: string; is_active: boolean };

const ADDON_BASIS_LABEL: Record<string, string> = { per_piece: "Per piece", per_order: "Per order", per_line: "Per line" };

function addonProblem(f: AddonForm): string {
  if (!f.name.trim()) return "Enter the add-on name.";
  const rate = Number(f.rate);
  if (f.rate.trim() === "" || Number.isNaN(rate) || rate < 0) return "Rate must be 0 or more.";
  return "";
}

export function LaundryAddonsTab() {
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [form, setForm] = useState<AddonForm | null>(null);
  const [query, setQuery] = useState("");
  const load = useCallback(() => { laundryApi.addons().then((d: LaundryAny) => setRows(d || [])).catch(() => setRows([])); }, []);
  useEffect(load, [load]);
  const { saving, run } = useSaver(laundryApi.saveAddon, "Add-on", load);
  const shown = useMemo(() => rows.filter((a) => matches(query, a.name)), [rows, query]);
  const set = (patch: Partial<AddonForm>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const submit = () => {
    if (!form) return;
    const problem = addonProblem(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    void run({ name: form.name.trim(), charge_basis: form.charge_basis, rate: Number(form.rate), is_active: form.is_active },
      form.id, () => setForm(null));
  };

  return (
    <>
      <MasterToolbar query={query} onQuery={setQuery} placeholder="Search add-ons" shown={shown.length} total={rows.length}
        noun="add-ons" createLabel="Create Add-on"
        onCreate={() => setForm({ name: "", charge_basis: "per_piece", rate: "", is_active: true })} />
      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[560px] [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:bg-slate-50 [&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:bg-white [&_td:last-child]:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]">
            <thead><tr>{["Add-on", "Charged", "Rate", "Status", ""].map((h, i) => <th key={i} className={`${thCls} ${h === "Rate" ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className={`${tdCls} font-semibold text-[#102c57]`}>{a.name}</td>
                  <td className={tdCls}>{ADDON_BASIS_LABEL[a.charge_basis] ?? a.charge_basis}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{money(a.rate)}</td>
                  <td className={tdCls}><StatusPill active={a.is_active} /></td>
                  <td className={`${tdCls} text-right`}>
                    <EditButton label={`Edit ${a.name}`}
                      onClick={() => setForm({ id: a.id, name: a.name, charge_basis: a.charge_basis, rate: String(a.rate), is_active: a.is_active })} />
                  </td>
                </tr>
              ))}
              {shown.length === 0 ? <tr><td colSpan={5} className={`${tdCls} py-6 text-center text-slate-500`}>No add-on matches.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : <Empty>No add-ons yet. Create one, or add the standard list in Laundry Settings › Defaults.</Empty>}

      <MasterDrawer open={!!form} title={form?.id ? "Edit Add-on" : "Create Add-on"} onClose={() => setForm(null)}
        onSubmit={submit} saving={saving} submitLabel={form?.id ? "Save" : "Create"}>
        {form ? (
          <>
            <FormSection title="Add-on">
              <Field label="Name" required htmlFor="addon-name" help="Shown as a button under the order on New Order.">
                <input id="addon-name" className={inputCls} maxLength={80} value={form.name} placeholder="e.g. Starch"
                  onChange={(e) => set({ name: e.target.value })} />
              </Field>
            </FormSection>
            <FormSection title="Charge">
              <Choice label="Charged" value={form.charge_basis} onChange={(v) => set({ charge_basis: v })} options={[
                { value: "per_piece", label: "Per piece", help: "Rate × pieces in the order" },
                { value: "per_order", label: "Per order", help: "Rate once for the order" },
                ...(form.charge_basis === "per_line" ? [{ value: "per_line", label: "Per line", help: "Older setting" }] : []),
              ]} />
              <Field label="Rate" required htmlFor="addon-rate">
                <input id="addon-rate" className={`${inputCls} !w-36 text-right`} inputMode="decimal" value={form.rate} placeholder="0.00"
                  onChange={(e) => set({ rate: e.target.value.replace(/[^0-9.]/g, "") })} />
              </Field>
              <TaxNote />
            </FormSection>
            <ActiveField checked={form.is_active} onChange={(on) => set({ is_active: on })}
              help="Inactive add-ons are hidden on New Order. Saved orders keep them." />
          </>
        ) : null}
      </MasterDrawer>
    </>
  );
}

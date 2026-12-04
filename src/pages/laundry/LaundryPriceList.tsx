// Laundry Price List (spec v5 section 7.6): a rate per garment and per-piece service, and one rate per kg
// for each per-kg service. Rates are for all branches, or branch-only rates that win over them (branch
// row first, then the all-branch row). Each garment is edited in a side-panel form; an empty field means
// "not offered" (all branches) or "use the all-branch rate" (one branch). No hard delete: a cleared rate
// is switched off.
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, tdCls, thCls } from "./LaundryCommon";
import { EditButton, Field, FormSection, MasterDrawer, MasterToolbar, TaxNote } from "./LaundryMasterUi";
import { useCanEditMasters } from "./useCanEditMasters";
import { groupLabel, matches, money } from "./laundryFormat";

type Editing = { garment: LaundryAny | null; values: Record<number, string> };

export default function LaundryPriceList({ services }: { services: LaundryAny[] }) {
  const [params, setParams] = useSearchParams();
  const [garments, setGarments] = useState<LaundryAny[]>([]);
  const [prices, setPrices] = useState<LaundryAny[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string; own?: boolean }[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const isAdmin = useCanEditMasters();
  // Staff change the rates of their own branch only; the all-branch rates are the admin's.
  const ownBranch = isAdmin ? null : branches.find((b) => b.own)?.id ?? null;
  const canEdit = isAdmin || (ownBranch !== null && branchId === ownBranch);

  useEffect(() => {
    Promise.all([laundryApi.garments(), laundryApi.prices(), laundryApi.branches().catch(() => [])]).then(([g, p, b]) => {
      setGarments((g || []).filter((x: LaundryAny) => x.is_active));
      setPrices(p || []);
      setBranches(b || []);
      const own = isAdmin ? null : (b || []).find((x: LaundryAny) => x.own)?.id ?? null;
      if (own !== null) setBranchId(own);
    }).catch((error) => toast.error(apiErrorMessage(error, "Could not load the price list.")))
      .finally(() => setLoaded(true));
  }, [isAdmin]);

  const pieceServices = useMemo(() => services.filter((s) => s.pricing_basis === "per_unit" && s.is_active), [services]);
  const kgServices = useMemo(() => services.filter((s) => s.pricing_basis === "per_kg" && s.is_active), [services]);
  const branchName = branchId ? branches.find((b) => b.id === branchId)?.name ?? "Branch" : "All branches";

  const rateOf = (serviceId: number, garmentId: number | null, branch: number | null) => {
    const row = prices.find((p) => p.is_active && p.service_id === serviceId && (p.garment_type_id ?? null) === garmentId
      && (p.branch_id ?? null) === branch);
    return row ? Number(row.rate) : null;
  };

  const openEditor = (garment: LaundryAny | null) => {
    const list = garment ? pieceServices : kgServices;
    const values: Record<number, string> = {};
    for (const s of list) {
      const rate = rateOf(s.id, garment ? garment.id : null, branchId);
      values[s.id] = rate === null ? "" : String(rate);
    }
    setEditing({ garment, values });
  };

  // New Order's pencil opens one garment here: /laundry/masters/price-list?garment=<id>.
  const asked = Number(params.get("garment")) || null;
  useEffect(() => {
    if (!asked || !loaded) return;
    const garment = garments.find((g) => g.id === asked);
    if (garment && canEdit) openEditor(garment);
    setParams({}, { replace: true });
  }, [asked, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!editing) return;
    const garmentId = editing.garment ? editing.garment.id : null;
    const list = editing.garment ? pieceServices : kgServices;
    const rows: LaundryAny[] = [];
    for (const s of list) {
      const text = (editing.values[s.id] ?? "").trim();
      const before = rateOf(s.id, garmentId, branchId);
      if (text === "") {
        if (before !== null) rows.push({ service_id: s.id, garment_type_id: garmentId, branch_id: branchId, rate: before, is_active: false });
        continue;
      }
      const rate = Number(text);
      if (Number.isNaN(rate) || rate < 0) {
        toast.error(`${s.name}: enter a rate of 0 or more.`);
        return;
      }
      if (rate !== before) rows.push({ service_id: s.id, garment_type_id: garmentId, branch_id: branchId, rate });
    }
    if (!rows.length) {
      setEditing(null);
      return;
    }
    setSaving(true);
    try {
      setPrices((await laundryApi.savePrices(rows)) || []);
      toast.success(`Prices saved${editing.garment ? ` for ${editing.garment.name}` : ""}`);
      setEditing(null);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save prices."));
    } finally {
      setSaving(false);
    }
  };

  const shown = garments.filter((g) => matches(query, g.name, g.local_name, g.short_code));
  // Garments that show "no price" on New Order: no rate for their usual service here.
  const missing = garments.filter((g) => g.default_service_id
    && pieceServices.some((s) => s.id === g.default_service_id)
    && rateOf(g.default_service_id, g.id, branchId) === null && rateOf(g.default_service_id, g.id, null) === null);

  const cell = (serviceId: number, garmentId: number | null) => {
    const own = rateOf(serviceId, garmentId, branchId);
    if (own !== null) return <span className="tabular-nums text-slate-800">{money(own)}</span>;
    const inherited = branchId ? rateOf(serviceId, garmentId, null) : null;
    if (inherited !== null) return <span className="tabular-nums text-slate-400" title="All-branch rate">{money(inherited)}</span>;
    return <span className="text-slate-300" title="Not offered">—</span>;
  };

  const offered = isAdmin ? branches : branches.filter((b) => b.own);
  const ownRateBranches = branches.filter((b) => prices.some((p) => p.is_active && p.branch_id === b.id));
  const showBranchChoice = branches.length > 1 || ownBranch !== null || ownRateBranches.length > 0;

  const editingList = editing ? (editing.garment ? pieceServices : kgServices) : [];

  return (
    <>
      <MasterToolbar query={query} onQuery={setQuery} placeholder="Search garments" shown={shown.length} total={garments.length}
        noun="garments" filters={showBranchChoice ? (
          <div className="w-56">
            <Select className={selectCls} aria-label="Price list branch" value={branchId ?? ""}
              onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">{isAdmin ? "All branches" : "All branches (view only)"}</option>
              {offered.map((b) => <option key={b.id} value={b.id}>{b.name} {isAdmin ? "(own rates)" : "(your branch)"}</option>)}
            </Select>
          </div>
        ) : null} />
      <p className="mb-2 text-xs text-slate-500">
        {branchId
          ? `${branchName}: own rates in black. Grey = the all-branch rate applies. — = not offered.`
          : isAdmin ? `Rates for all branches. — = not offered. Press Edit to change a garment's rates.${ownRateBranches.length ? ` Own rates, which win over these: ${ownRateBranches.map((b) => b.name).join(", ")}.` : ""}`
            : `Rates for all branches. — = not offered. Only the admin changes these.${ownBranch !== null ? " Choose your branch to set its own rates." : ""}`}
      </p>
      {missing.length ? (
        <p className="mb-2 flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertTriangle size={14} aria-hidden="true" />
          No rate for the usual service of {missing.length} garment{missing.length === 1 ? "" : "s"}: {missing.slice(0, 5).map((g) => g.name).join(", ")}{missing.length > 5 ? "…" : ""}.
        </p>
      ) : null}

      {garments.length && pieceServices.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[640px] [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:bg-slate-50 [&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:bg-white [&_td:last-child]:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]">
            <thead>
              <tr>
                <th className={thCls}>Garment</th>
                {pieceServices.map((s) => <th key={s.id} className={`${thCls} text-right`}>{s.name}</th>)}
                <th className={thCls} />
              </tr>
            </thead>
            <tbody>
              {shown.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className={tdCls}>
                    <div className="font-semibold text-[#102c57]">{g.name}</div>
                    <div className="text-xs text-slate-500">{groupLabel(g.group_code)}</div>
                  </td>
                  {pieceServices.map((s) => <td key={s.id} className={`${tdCls} text-right`}>{cell(s.id, g.id)}</td>)}
                  <td className={`${tdCls} text-right`}><EditButton label={`Edit prices for ${g.name}`} onClick={() => openEditor(g)} allowed={canEdit} /></td>
                </tr>
              ))}
              {shown.length === 0 ? <tr><td colSpan={pieceServices.length + 2} className={`${tdCls} py-6 text-center text-slate-500`}>No garment matches.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : loaded ? <Empty>Add garments and per-piece services first (Garments and Services tabs).</Empty> : null}

      {kgServices.length ? (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[420px] [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:bg-slate-50 [&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:bg-white [&_td:last-child]:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]">
            <thead>
              <tr>
                <th className={thCls}>Per kg service</th>
                <th className={`${thCls} text-right`}>Rate per kg</th>
                <th className={`${thCls} text-right`}>
                  <EditButton label="Edit per kg rates" onClick={() => openEditor(null)} allowed={canEdit} />
                </th>
              </tr>
            </thead>
            <tbody>
              {kgServices.map((s) => (
                <tr key={s.id}>
                  <td className={tdCls}>
                    <div className="font-semibold text-[#102c57]">{s.name}</div>
                    {s.min_kg ? <div className="text-xs text-slate-500">min {Number(s.min_kg)} kg</div> : null}
                  </td>
                  <td className={`${tdCls} text-right`}>{cell(s.id, null)}</td>
                  <td className={tdCls} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <MasterDrawer open={!!editing} onClose={() => setEditing(null)} onSubmit={() => void save()} saving={saving}
        title={editing ? (editing.garment ? `Prices · ${editing.garment.name}` : "Per kg rates") : ""}>
        {editing ? (
          <>
            <p className="rounded-md bg-blue-50 px-3 py-2 text-xs text-[#102c57]">
              {branchId ? <><span className="font-semibold">{branchName}</span> only. Empty = the all-branch rate (grey) applies.</>
                : <><span className="font-semibold">All branches.</span> Empty = not offered for this {editing.garment ? "garment" : "service"}.</>}
            </p>
            <FormSection title={editing.garment ? "Rate per piece" : "Rate per kg"}>
              {editingList.map((s) => {
                const inherited = branchId ? rateOf(s.id, editing.garment ? editing.garment.id : null, null) : null;
                return (
                  <Field key={s.id} label={s.name} htmlFor={`rate-${s.id}`}
                    help={!editing.garment && s.min_kg ? `Minimum ${Number(s.min_kg)} kg is billed.` : undefined}>
                    <input id={`rate-${s.id}`} className={`${inputCls} !w-40 text-right tabular-nums`} inputMode="decimal"
                      placeholder={inherited !== null ? money(inherited) : "Not offered"} value={editing.values[s.id] ?? ""}
                      onChange={(e) => setEditing({ ...editing, values: { ...editing.values, [s.id]: e.target.value.replace(/[^0-9.]/g, "") } })} />
                  </Field>
                );
              })}
              {editingList.length === 0 ? <p className="text-sm text-slate-500">No active services of this kind.</p> : null}
            </FormSection>
            <TaxNote />
          </>
        ) : null}
      </MasterDrawer>
    </>
  );
}

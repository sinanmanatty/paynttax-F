import { useEffect, useState, type ReactNode } from "react";
import Select from "../../../components/common/Select";
import type { ChargeBasis, ChargeTreatment, PosChargeType, PosOrderMode } from "../../../services/billing/posOrderService";
import { getAllBranches } from "../../../services/creations/branchService";
import { searchLedgers } from "../../../services/creations/ledgerService";
import { getAllTaxes } from "../../../services/creations/taxService";
import { apiErrorMessage } from "../../../utils/apiError";
import { getResponseList } from "../../../utils/apiResponse";
import {
  CHARGE_MODES,
  emptyChargeTypeForm,
  formFromChargeType,
  taxText,
  withTreatment,
  type ChargeTypeForm,
  type TaxChoice,
} from "./chargeTypeForm";

type Option = { id: number; label: string };

const TREATMENTS: { value: ChargeTreatment; label: string; hint: string; noLedger: string }[] = [
  {
    value: "income",
    label: "Ours. We keep it (income)",
    hint: "Packaging, delivery, service charge. Counted as income.",
    noLedger: 'No ledger fits yet. In Ledger Master, create one under Indirect Income, for example "Packaging Income", then come back here.',
  },
  {
    value: "liability",
    label: "Someone else's. We pay it on (liability)",
    hint: "Municipality or tourism fee. Owed until you pay it, never counted as sales.",
    noLedger: 'No ledger fits yet. In Ledger Master, create one under Current Liabilities, for example "Municipality Fee Payable", then come back here.',
  },
];

const Hint = ({ children }: { children: ReactNode }) => <p className="mt-1 text-xs text-slate-500">{children}</p>;

/** The caption is a div: a <label> around a Select would open its list on a tap anywhere in the hint below it. */
const Field = ({ label, className, children }: { label: string; className?: string; children: ReactNode }) => (
  <div className={className}>
    <div className="label">{label}</div>
    {children}
  </div>
);

const Choices = <T extends string | boolean>({ name, value, options, onChange }: {
  name: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) => (
  <div className="flex flex-wrap gap-x-5 gap-y-2">
    {options.map(([option, label]) => (
      <label key={label} className="flex items-center gap-1.5">
        <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
        {label}
      </label>
    ))}
  </div>
);

type Props = {
  mode: "create" | "edit";
  initialData?: PosChargeType | null;
  setFormData: (form: ChargeTypeForm) => void;
};

/** The form of a charge type, in the drawer of the Charge Types page. The page checks and saves it. */
export default function ChargeTypeDrawerForm({ mode, initialData, setFormData }: Props) {
  const isNew = mode === "create";
  const saved = isNew ? null : initialData;
  const [form, setForm] = useState<ChargeTypeForm>(() => (saved ? formFromChargeType(saved) : emptyChargeTypeForm()));
  const [taxes, setTaxes] = useState<Option[] | null>(null);
  const [branches, setBranches] = useState<Option[]>([]);
  const [offered, setOffered] = useState<{ treatment: ChargeTreatment; ledgers: Option[] } | null>(null);
  const [loadError, setLoadError] = useState("");
  const set = (changed: Partial<ChargeTypeForm>) => setForm((f) => ({ ...f, ...changed }));

  useEffect(() => setFormData(form), [form, setFormData]);

  useEffect(() => {
    getAllTaxes({ status: "Active" })
      .then((res) => setTaxes(getResponseList<{ id: number; tax_name?: string; sales_rate?: number }>(res).map((x) => ({
        id: Number(x.id),
        label: taxText(x.tax_name ?? `Tax ${x.id}`, x.sales_rate),
      }))))
      .catch((e) => setLoadError(apiErrorMessage(e, "Could not load the taxes")));
    getAllBranches()
      .then((res) => setBranches(getResponseList<{ id: number; name: string }>(res).map((b) => ({ id: Number(b.id), label: String(b.name) }))))
      .catch(() => setBranches([])); // the charge is then for all branches, as the form says
  }, []);

  // The server lists the ledgers that fit the side picked. Read again when the owner comes back from Ledger Master.
  const { treatment } = form;
  const ledgers = offered && offered.treatment === treatment ? offered.ledgers : null;
  useEffect(() => {
    if (!treatment) return;
    let alive = true;
    const read = () =>
      searchLedgers("", `charge_${treatment}`)
        .then((res) => alive && setOffered({
          treatment,
          ledgers: getResponseList<{ id: number; ledger_name: string }>(res).map((x) => ({ id: Number(x.id), label: String(x.ledger_name) })),
        }))
        .catch((e) => alive && setLoadError(apiErrorMessage(e, "Could not load the ledgers")));
    void read();
    window.addEventListener("focus", read);
    return () => {
      alive = false;
      window.removeEventListener("focus", read);
    };
  }, [treatment]);

  const side = TREATMENTS.find((t) => t.value === treatment);
  const toggleMode = (m: PosOrderMode) => set({ modes: form.modes.includes(m) ? form.modes.filter((x) => x !== m) : [...form.modes, m] });
  const toggleBranch = (id: number) =>
    set({ branch_ids: form.branch_ids.includes(id) ? form.branch_ids.filter((x) => x !== id) : [...form.branch_ids, id] });

  return (
    <div className="space-y-4 pb-4 text-sm text-[#23395f]">
      {loadError && <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{loadError}</p>}

      <div className="flex gap-3">
        <Field label="Code" className="w-36 shrink-0">
          <input className="input disabled:bg-slate-50" aria-label="Code" value={form.code} disabled={!isNew} onChange={(e) => set({ code: e.target.value })} />
        </Field>
        <Field label="Name" className="min-w-0 flex-1">
          <input className="input" aria-label="Name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
      </div>

      <Field label="Kind">
        <Select className="input bg-white" aria-label="Kind" value={form.kind} disabled={!isNew} onChange={(e) => set({ kind: e.target.value as ChargeTypeForm["kind"] })}>
          <option value="packaging">Packaging</option>
          <option value="delivery">Delivery</option>
          <option value="other">Other</option>
        </Select>
      </Field>

      <Field label="How is it charged?">
        <Choices
          name="calculation"
          value={form.calculation}
          options={[["fixed", "Fixed amount"], ["percent", "Percentage of the food"]] as const}
          onChange={(calculation) => set({ calculation })}
        />
        {form.calculation === "fixed" ? (
          <Field label="Amount" className="mt-2">
            <input className="input" aria-label="Amount" inputMode="decimal" value={form.default_amount} onChange={(e) => set({ default_amount: e.target.value })} />
          </Field>
        ) : (
          <>
            <div className="mt-2 flex gap-3">
              <Field label="Percentage" className="w-36 shrink-0">
                <input className="input" aria-label="Percentage" inputMode="decimal" placeholder="10" value={form.percent} onChange={(e) => set({ percent: e.target.value })} />
              </Field>
              <Field label="Counted on" className="min-w-0 flex-1">
                <Select className="input bg-white" aria-label="Counted on" value={form.basis} onChange={(e) => set({ basis: e.target.value as ChargeBasis })}>
                  <option value="after_discount">Food after discount</option>
                  <option value="before_discount">Food before discount</option>
                </Select>
              </Field>
            </div>
            <Hint>Food and drinks without tax. Other charges are never counted in.</Hint>
          </>
        )}
      </Field>

      <Field label="Whose money is it?">
        <div className="space-y-2">
          {TREATMENTS.map((t) => (
            <label key={t.value} className={`flex items-start gap-2 rounded-md border px-3 py-2 ${treatment === t.value ? "border-[#0146AD] bg-blue-50/50" : "border-slate-300"}`}>
              <input type="radio" name="treatment" className="mt-0.5" checked={treatment === t.value} onChange={() => setForm(withTreatment(form, t.value))} />
              <span>
                {t.label}
                <span className="block text-xs text-slate-500">{t.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Field>

      <Field label="Tax">
        <Select className="input bg-white" aria-label="Tax" value={form.tax} onChange={(e) => set({ tax: e.target.value as TaxChoice })}>
          <option value="">Select tax</option>
          <option value="exempt">Exempt (no tax)</option>
          {form.tax.startsWith("tax:") && !taxes?.some((t) => `tax:${t.id}` === form.tax) && (
            <option value={form.tax}>{`${saved?.tax_label ?? "Current tax"}${taxes ? " (inactive)" : ""}`}</option>
          )}
          {(taxes ?? []).map((t) => <option key={t.id} value={`tax:${t.id}`}>{t.label}</option>)}
        </Select>
        {treatment === "liability" && <Hint>Some of these fees are taxed, others are not. Pick what your tax rules say; nothing is assumed.</Hint>}
      </Field>

      <Field label={treatment === "liability" ? "Ledger that shows what you owe" : "Income ledger"}>
        <Select className="input bg-white" aria-label="Ledger" value={form.revenue_ledger_id} disabled={!side} onChange={(e) => set({ revenue_ledger_id: e.target.value })}>
          <option value="">{side ? "Select ledger" : "Choose whose money it is first"}</option>
          {form.revenue_ledger_id && !ledgers?.some((l) => String(l.id) === form.revenue_ledger_id) && (
            <option value={form.revenue_ledger_id}>{`${saved?.ledger_name ?? "Current ledger"}${ledgers ? " (inactive or moved)" : ""}`}</option>
          )}
          {(ledgers ?? []).map((l) => <option key={l.id} value={String(l.id)}>{l.label}</option>)}
        </Select>
        {side && ledgers?.length === 0 && <p className="mt-1 text-xs text-amber-700">{side.noLedger}</p>}
      </Field>

      <Field label="Who adds it?">
        <Choices
          name="automatic"
          value={form.automatic}
          options={[[false, "Staff, at the till"], [true, "It is added by itself"]] as const}
          onChange={(automatic) => set({ automatic })}
        />
        <div className="mt-3" role="group" aria-label="Orders">
          <div className="label">{form.automatic ? "On every new order of" : "Suggest it on"}</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {CHARGE_MODES.map((m) => (
              <label key={m.value} className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.modes.includes(m.value)} onChange={() => toggleMode(m.value)} />
                {m.label}
              </label>
            ))}
          </div>
        </div>
        {form.automatic && branches.length > 1 && (
          <div className="mt-3" role="group" aria-label="Branches">
            <div className="label">In these branches (none ticked: all)</div>
            <div className="flex max-h-28 flex-wrap gap-x-5 gap-y-2 overflow-y-auto">
              {branches.map((b) => (
                <label key={b.id} className="flex items-center gap-1.5">
                  <input type="checkbox" checked={form.branch_ids.includes(b.id)} onChange={() => toggleBranch(b.id)} />
                  {b.label}
                </label>
              ))}
            </div>
          </div>
        )}
        {form.automatic && (
          <Hint>
            Staff can still take it off an order.
            {form.kind === "other" && treatment === "income"
              && " Some countries do not allow a service charge on every bill: check your local rules."}
          </Hint>
        )}
      </Field>

      <label className="flex items-center gap-1.5">
        <input type="checkbox" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
        Active
      </label>
    </div>
  );
}

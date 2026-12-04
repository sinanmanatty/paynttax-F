// Shared look of the Laundry Masters pages (Garments, Services, Price List, Add-ons, Offers):
// a list toolbar, status pills and the side-panel form (the ERP's RightDrawer, as Ledger creation uses).
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus, Search } from "lucide-react";
import RightDrawer from "../../components/common/RightDrawer";
import Switch from "../../components/common/Switch";
import { inputCls } from "../../components/Billing/billingStyles";
import { useCanEditMasters } from "./useCanEditMasters";
import { btnPrimary } from "./LaundryCommon";

export function MasterToolbar({ query, onQuery, placeholder, filters, shown, total, noun, createLabel, onCreate }: {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  filters?: ReactNode;
  shown: number;
  total: number;
  noun: string;
  createLabel?: string;
  onCreate?: () => void;
}) {
  const canEdit = useCanEditMasters();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-72">
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className={`${inputCls} pl-8`} type="search" aria-label={placeholder} placeholder={placeholder} value={query}
          onChange={(e) => onQuery(e.target.value)} />
      </div>
      {filters}
      <span className="text-xs text-slate-500">{shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`}</span>
      {onCreate && canEdit ? (
        <button type="button" className={`${btnPrimary} sm:ml-auto`} onClick={onCreate}>
          <Plus size={15} aria-hidden="true" />{createLabel}
        </button>
      ) : null}
    </div>
  );
}

export function StatusPill({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
      active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500"}`}>
      {active ? "Active" : "Inactive"}
    </span>
  );
}

// `allowed` is for pages where staff may edit their own branch's rows; otherwise only the admin edits.
export function EditButton({ label, onClick, allowed }: { label: string; onClick: () => void; allowed?: boolean }) {
  const isAdmin = useCanEditMasters();
  const canEdit = allowed ?? isAdmin;
  if (!canEdit) return null;
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#0146AD] hover:bg-blue-50">
      <Pencil size={13} aria-hidden="true" />Edit
    </button>
  );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="border-b border-slate-100 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {children}
    </section>
  );
}

export function Field({ label, required, help, htmlFor, children }: {
  label: string;
  required?: boolean;
  help?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">
        {label}{required ? <span className="text-red-500"> *</span> : null}
      </label>
      {children}
      {help ? <p className="mt-1 text-xs text-slate-500">{help}</p> : null}
    </div>
  );
}

export type ChoiceOption = { value: string; label: string; help?: string; disabled?: boolean };

// Radio cards: a few clearly different choices (pricing type, unit, charge basis).
export function Choice({ label, value, options, onChange, columns = 2 }: {
  label: string;
  value: string;
  options: ChoiceOption[];
  onChange: (value: string) => void;
  columns?: 2 | 3;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-2 ${columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} disabled={o.disabled} onClick={() => onChange(o.value)}
            className={`rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              on ? "border-[#0146AD] bg-blue-50 ring-1 ring-[#0146AD]" : "border-slate-300 bg-white hover:border-slate-400"}`}>
            <span className="block text-sm font-semibold text-[#102c57]">{o.label}</span>
            {o.help ? <span className="block text-xs text-slate-500">{o.help}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function ActiveField({ checked, onChange, help }: { checked: boolean; onChange: (on: boolean) => void; help: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 px-3 py-2.5">
      <div>
        <p className="text-sm font-medium text-slate-700">Active</p>
        <p className="text-xs text-slate-500">{help}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label="Active" />
    </div>
  );
}

// Tax is set for every laundry item in one place, so these forms never ask for it.
export function TaxNote() {
  return (
    <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
      Tax: the shop tax set in{" "}
      <Link to="/laundry/settings?section=pricing" className="font-semibold text-[#0146AD] hover:underline">Laundry Settings › Pricing</Link>.
    </p>
  );
}

export function MasterDrawer({ open, title, onClose, onSubmit, saving, disabled = false, submitLabel = "Save", wide = false, children }: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  saving: boolean;
  disabled?: boolean;
  submitLabel?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <RightDrawer open={open} title={title} onClose={() => { if (!saving) onClose(); }} onSubmit={onSubmit}
      submitLabel={saving ? "Saving…" : submitLabel} cancelLabel="Cancel" submitDisabled={saving || disabled}
      widthClassName={wide ? "w-full sm:w-[560px]" : "w-full sm:w-[470px]"} bodyClassName="space-y-5 p-5"
      submitClassName="bg-[#0146AD] font-semibold text-white hover:bg-[#013a8f]"
      cancelClassName="border border-slate-300 bg-white font-medium text-[#102c57] hover:bg-slate-50">
      {children}
    </RightDrawer>
  );
}

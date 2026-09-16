import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "../../../../i18n";
import { formatLabel } from "../DynamicSettingsPanel";

export function SectionTitle({
  icon,
  title,
}: {
  icon: ReactNode;
  title: string;
}) {
  const { t } = useLanguage();

  return (
    <div className="flex items-center gap-3 text-base font-bold text-[#0072bc]">
      {icon}
      <span>{t(title)}</span>
    </div>
  );
}

export function SubTitle({ title }: { title: string }) {
  const { t } = useLanguage();

  return <h4 className="mb-3 text-sm font-medium text-slate-600">{t(title)}</h4>;
}

export function DividerLine() {
  return <div className="my-7 border-t border-slate-200" />;
}

export function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  const { t } = useLanguage();

  return (
    <button
      type="button"
      onClick={onChange}
      className="flex items-center gap-4 text-[13px] font-medium text-slate-700"
    >
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-emerald-500" : "bg-gray-300"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </span>
      {t(label)}
    </button>
  );
}

export function UnitInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
        {t(label)}
      </span>

      <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3">
        <input
          type="number"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="w-full text-[13px] outline-none"
        />
        <span className="text-[13px] text-slate-500">px</span>
      </div>
    </label>
  );
}

export function ColorBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="block">
      {label && (
        <span className="mb-2 block text-xs font-medium text-slate-600">
          {t(label)}
        </span>
      )}

      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-10 rounded-lg border border-slate-300 bg-white p-1"
      />
    </label>
  );
}

export function RangeControl({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="block">
      <span className="mb-4 block text-xs font-semibold uppercase text-slate-500">
        {t(label)}
      </span>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-[#0072bc]"
      />

      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>{min}px</span>
        <span>{Math.round((min + max) / 2)}px</span>
        <span>{max}px</span>
      </div>
    </label>
  );
}

// Compact expandable group — replaces the old always-open "big card"
// language (title row + HelpCircle icon, everything permanently expanded)
// with a ~44px accordion header. Defaults open so nothing appears to have
// disappeared; every field/handler inside is unchanged, only the wrapper.
export function CardSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(true);

  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={`flex h-11 w-full items-center justify-between px-3.5 text-left ${
          open ? "border-b border-gray-100" : ""
        }`}
      >
        <h3 className="text-[13px] font-semibold text-slate-700">{t(title)}</h3>
        <ChevronDown
          size={15}
          className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && <div className="space-y-5 p-4">{children}</div>}
    </section>
  );
}

export function SelectInput({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
        {t(label)}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {t(formatLabel(option))}
          </option>
        ))}
      </select>
    </label>
  );
}

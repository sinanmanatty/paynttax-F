import type { ReactNode } from "react";
import { HelpCircle } from "lucide-react";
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
        className={`relative h-5 w-10 rounded-full border transition ${
          checked
            ? "border-sky-200 bg-sky-200"
            : "border-slate-300 bg-slate-100"
        }`}
      >
        <span
          className={`absolute top-[-3px] h-6 w-6 rounded-full shadow-md transition ${
            checked ? "left-[17px] bg-[#0072bc]" : "left-[-2px] bg-white"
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

export function CardSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-700">{t(title)}</h3>
        <HelpCircle size={18} className="text-slate-600" />
      </div>

      <div className="space-y-6">{children}</div>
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

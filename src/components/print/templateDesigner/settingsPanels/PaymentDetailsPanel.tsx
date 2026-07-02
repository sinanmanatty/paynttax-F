import {
  Banknote,
  Building2,
  Calculator,
  Calendar,
  ChevronDown,
  Eye,
  FileText,
} from "lucide-react";

import type {
  DesignerBankFieldKey,
  DesignerPaymentFieldSetting,
  DesignerSettings,
  DesignerTotalFieldKey,
} from "../designerTypes";
import { SwitchRow } from "./SettingsControls";

type Props = {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

const totalFields: {
  key: DesignerTotalFieldKey;
  title: string;
}[] = [
  { key: "subtotal", title: "Sub Total" },
  { key: "discount", title: "Discount" },
  { key: "totalBeforeVat", title: "Total Before VAT" },
  { key: "vatAmount", title: "VAT Amount" },
  { key: "additionalCharges", title: "Additional Charges" },
  { key: "roundOff", title: "Round Off" },
  { key: "netAmount", title: "Net Amount" },
];

const bankFields: {
  key: DesignerBankFieldKey;
  title: string;
}[] = [
  { key: "accountName", title: "ACCOUNT NAME" },
  { key: "bank", title: "BANK" },
  { key: "account", title: "ACCOUNT" },
  { key: "swiftCode", title: "SWIFT Code" },
  { key: "iban", title: "IBAN" },
  { key: "branch", title: "BRANCH" },
];

export default function PaymentDetailsPanel({
  settings,
  updateSetting,
}: Props) {
  const updateTotalField = (
    key: DesignerTotalFieldKey,
    patch: Partial<DesignerPaymentFieldSetting>,
  ) => {
    updateSetting("totalFieldSettings", {
      ...settings.totalFieldSettings,
      [key]: {
        ...settings.totalFieldSettings[key],
        ...patch,
      },
    });
  };

  const updateBankField = (
    key: DesignerBankFieldKey,
    patch: Partial<DesignerPaymentFieldSetting>,
  ) => {
    updateSetting("bankFieldSettings", {
      ...settings.bankFieldSettings,
      [key]: {
        ...settings.bankFieldSettings[key],
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-6">
      <Panel title="Show/Hide Elements" icon={<Eye size={18} />}>
        <ToggleLine
          icon={<Calculator size={18} />}
          label="Show Totals"
          checked={settings.showTotals}
          onChange={() => updateSetting("showTotals", !settings.showTotals)}
        />
        <ToggleLine
          icon={<Building2 size={18} />}
          label="Show Bank Details"
          checked={settings.showBankDetails}
          onChange={() =>
            updateSetting("showBankDetails", !settings.showBankDetails)
          }
        />
        <ToggleLine
          icon={<Banknote size={18} />}
          label="Terms and Condition"
          checked={settings.showTerms}
          onChange={() => updateSetting("showTerms", !settings.showTerms)}
        />
        <ToggleLine
          icon={<Calendar size={18} />}
          label="Show Paymode"
          checked={settings.showPaymode}
          onChange={() => updateSetting("showPaymode", !settings.showPaymode)}
        />
        <ToggleLine
          icon={<Calendar size={18} />}
          label="Show Narration"
          checked={settings.showNarration}
          onChange={() =>
            updateSetting("showNarration", !settings.showNarration)
          }
        />
        <ToggleLine
          icon={<Calendar size={18} />}
          label="Show Grand Total in Words"
          checked={settings.showGrandTotalInWords}
          onChange={() =>
            updateSetting(
              "showGrandTotalInWords",
              !settings.showGrandTotalInWords,
            )
          }
        />
      </Panel>

      <Panel title="Totals Styling" icon={<Calculator size={18} />}>
        {["Layout Settings", "Table Style", "Row Style", "Container Style", "Typography"].map(
          (label) => (
            <CollapsedRow key={label} label={label} />
          ),
        )}
      </Panel>

      <Panel title="Terms & Conditions Styling" icon={<FileText size={18} />}>
        {["Container Style", "Typography", "Title Style"].map((label) => (
          <CollapsedRow key={label} label={label} />
        ))}
      </Panel>

      <Panel title="Bank Details Styling" icon={<Building2 size={18} />}>
        {["Container Style", "Typography", "Layout", "Table Style"].map(
          (label) => (
            <CollapsedRow key={label} label={label} />
          ),
        )}
      </Panel>

      <Panel title="Totals Field Controls" icon={<Calculator size={18} />}>
        <div className="space-y-5 p-5">
          {totalFields.map((field) => (
            <PaymentFieldCard
              key={field.key}
              title={field.title}
              value={settings.totalFieldSettings[field.key]}
              onChange={(patch) => updateTotalField(field.key, patch)}
            />
          ))}
        </div>
      </Panel>

      <Panel title="Bank Details Field Controls" icon={<Building2 size={18} />}>
        <div className="space-y-5 p-5">
          {bankFields.map((field) => (
            <PaymentFieldCard
              key={field.key}
              title={field.title}
              value={settings.bankFieldSettings[field.key]}
              onChange={(patch) => updateBankField(field.key, patch)}
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5 text-slate-600">
        <span className="text-[#0072bc]">{icon}</span>
        <h3 className="text-base font-medium">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function ToggleLine({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 last:border-b-0">
      <span className="flex items-center gap-4 text-sm font-semibold text-slate-900">
        <span className="text-[#0072bc]">{icon}</span>
        {label}
      </span>
      <SwitchRow label="" checked={checked} onChange={onChange} />
    </div>
  );
}

function CollapsedRow({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="flex h-14 w-full items-center justify-between px-5 text-sm font-medium uppercase text-slate-600"
    >
      {label}
      <ChevronDown size={18} className="text-slate-700" />
    </button>
  );
}

function PaymentFieldCard({
  title,
  value,
  onChange,
}: {
  title: string;
  value: DesignerPaymentFieldSetting;
  onChange: (patch: Partial<DesignerPaymentFieldSetting>) => void;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex items-center justify-between">
        <h4 className="text-base font-medium text-slate-600">{title}</h4>
        <SwitchRow
          label=""
          checked={value.enabled}
          onChange={() => onChange({ enabled: !value.enabled })}
        />
      </div>

      <label className="relative block">
        <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
          Label Text
        </span>
        <input
          value={value.label}
          onChange={(event) => onChange({ label: event.target.value })}
          className="h-11 w-full rounded-lg border border-slate-300 px-4 text-sm outline-none"
        />
      </label>
    </section>
  );
}
import type {
  DesignerField,
  DesignerSectionConfig,
  DesignerSettings,
} from "./designerTypes";
import DocumentInfoPanel from "./settingsPanels/DocumentInfoPanel";
import LineItemsPanel from "./settingsPanels/LineItemsPanel";
import PaymentDetailsPanel from "./settingsPanels/PaymentDetailsPanel";
import { useLanguage } from "../../../i18n";

type Props = {
  config: DesignerSectionConfig;
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

export default function DynamicSettingsPanel(props: Props) {
  const { config, settings, updateSetting } = props;
  const { t } = useLanguage();

  if (config.key === "document") {
    return <DocumentInfoPanel {...props} />;
  }

  if (config.key === "lineItems") {
    return <LineItemsPanel settings={settings} updateSetting={updateSetting} />;
  }

  if (config.key === "payment") {
    return (
      <PaymentDetailsPanel settings={settings} updateSetting={updateSetting} />
    );
  }

  return (
    <div>
      <h2 className="text-base font-semibold text-slate-700">{t(config.title)}</h2>

      <div className="mt-5 space-y-5">
        {config.groups.map((group) => (
          <section key={group.title}>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
              {t(group.title)}
            </h3>

            <div className="space-y-4">
              {group.fields.map((field) => (
                <DynamicField
                  key={field.key}
                  field={field}
                  value={settings[field.key]}
                  onChange={(value) => updateSetting(field.key, value as never)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function DynamicField({
  field,
  value,
  onChange,
}: {
  field: DesignerField;
  value: DesignerSettings[keyof DesignerSettings];
  onChange: (value: DesignerSettings[keyof DesignerSettings]) => void;
}) {
  const { t, isRTL } = useLanguage();
  const displayValue =
    isRTL && typeof value === "string" ? t(value) : String(value);

  if (field.type === "toggle") {
    const checked = Boolean(value);

    return (
      <button
        type="button"
        onClick={() => onChange(!checked as never)}
        className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 transition hover:border-[#0072bc]"
      >
        <span className="text-[13px] font-semibold text-slate-700">
          {t(field.label)}
        </span>

        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            checked
              ? "bg-green-100 text-green-700"
              : "bg-gray-100 text-gray-500"
          }`}
        >
          {checked ? t("ON") : t("OFF")}
        </span>
      </button>
    );
  }

  if (field.type === "select") {
    return (
      <label className="block">
        <span className="mb-2 block text-xs font-semibold text-slate-600">
          {t(field.label)}
        </span>

        <select
          value={displayValue}
          onChange={(event) => onChange(event.target.value as never)}
          className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
        >
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {t(formatLabel(option))}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === "textarea") {
    return (
      <label className="block">
        <span className="mb-2 block text-xs font-semibold text-slate-600">
          {t(field.label)}
        </span>

        <textarea
          value={displayValue}
          placeholder={field.placeholder ? t(field.placeholder) : undefined}
          onChange={(event) => onChange(event.target.value as never)}
          className="min-h-22.5 w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-[13px] outline-none focus:border-[#0072bc]"
        />
      </label>
    );
  }

  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-slate-600">
        {t(field.label)}
      </span>

      <div className="flex items-center gap-3">
        <input
          type={field.type}
          value={String(value)}
          min={field.min}
          max={field.max}
          placeholder={field.placeholder ? t(field.placeholder) : undefined}
          onChange={(event) => {
            const nextValue =
              field.type === "number"
                ? Number(event.target.value)
                : event.target.value;

            onChange(nextValue as never);
          }}
          className={`h-11 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0072bc] ${
            field.type === "color" ? "w-16 p-1" : "w-full"
          }`}
        />

        {field.type === "color" && (
          <span className="text-xs font-semibold text-slate-500">
            {String(value)}
          </span>
        )}
      </div>
    </label>
  );
}

export function formatLabel(value: string) {
  return value
    .split("_")
    .join(" ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

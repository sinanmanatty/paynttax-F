import { useState } from "react";
import type { ReactNode } from "react";
import {
  Building2,
  ChevronDown,
  FileText,
  LayoutList,
  Palette,
  Table2,
  Type,
  User,
} from "lucide-react";

import { DynamicField } from "../DynamicSettingsPanel";
import type {
  DesignerDocumentFieldKey,
  DesignerDocumentFieldSetting,
  DesignerSectionConfig,
  DesignerSettings,
} from "../designerTypes";
import CompanyDetailsPanel from "./CompnayDetailsPanel";
import CustomerDetailsPanel from "./CustomerDetailsPanel";
import PresetPicker from "./PresetPicker";
import { useLanguage } from "../../../../i18n";
import {
  ColorBox,
  DividerLine,
  RangeControl,
  SelectInput,
  SwitchRow,
  UnitInput,
} from "./SettingsControls";

type Props = {
  config: DesignerSectionConfig;
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

type SettingsPanelProps = {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

export default function DocumentInfoPanel({
  config,
  settings,
  updateSetting,
}: Props) {
  const { t } = useLanguage();
  const [openGroup, setOpenGroup] = useState(config.groups[0]?.title || "");
  const [openDocumentSubGroup, setOpenDocumentSubGroup] = useState("field");

  const toggleDocumentSubGroup = (group: string) => {
    setOpenDocumentSubGroup((current) => (current === group ? "" : group));
  };

  return (
    <div className="space-y-4">
      {config.groups.map((group) => {
        const open = openGroup === group.title;

        return (
          <section
            key={group.title}
            className="overflow-hidden rounded-lg border border-gray-200 bg-white"
          >
            <button
              type="button"
              onClick={() => setOpenGroup(open ? "" : group.title)}
              className={`flex h-11 w-full items-center justify-between px-3 text-left text-slate-600 ${
                open ? "border-b border-gray-100" : ""
              }`}
            >
              <span className="flex items-center gap-2.5 text-[13px] font-medium">
                {getGroupIcon(group.title)}
                {t(group.title)}
              </span>

              <ChevronDown
                size={16}
                className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}
              />
            </button>

            {open && (
              <div className="p-4">
                {group.title === "Design Presets" ? (
                  <PresetPicker
                    value={settings.preset}
                    onChange={(value) => updateSetting("preset", value)}
                  />
                ) : group.title === "Company Details" ? (
                  <CompanyDetailsPanel
                    settings={settings}
                    updateSetting={updateSetting}
                  />
                ) : group.title === "Customer Details" ? (
                  <CustomerDetailsPanel
                    settings={settings}
                    updateSetting={updateSetting}
                  />
                ) : group.title === "Document Details" ? (
                  <div className="space-y-1">
                    <DocumentSubDropdown
                      title="Field Settings"
                      icon={<Type size={18} />}
                      open={openDocumentSubGroup === "field"}
                      onClick={() => toggleDocumentSubGroup("field")}
                    >
                      <FieldSettingsPanel
                        settings={settings}
                        updateSetting={updateSetting}
                      />
                    </DocumentSubDropdown>

                    <DocumentSubDropdown
                      title="Layout Settings"
                      icon={<Type size={18} />}
                      open={openDocumentSubGroup === "layout"}
                      onClick={() => toggleDocumentSubGroup("layout")}
                    >
                      <LayoutSettingsPanel
                        settings={settings}
                        updateSetting={updateSetting}
                      />
                    </DocumentSubDropdown>

                    <DocumentSubDropdown
                      title="Table Settings"
                      icon={<Table2 size={18} />}
                      open={openDocumentSubGroup === "table"}
                      onClick={() => toggleDocumentSubGroup("table")}
                    >
                      <TableSettingsPanel
                        settings={settings}
                        updateSetting={updateSetting}
                      />
                    </DocumentSubDropdown>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {group.fields.map((field) => (
                      <DynamicField
                        key={field.key}
                        field={field}
                        value={settings[field.key]}
                        onChange={(value) =>
                          updateSetting(field.key, value as never)
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

const documentFields: {
  key: DesignerDocumentFieldKey;
  title: string;
  toggleLabel: string;
}[] = [
  {
    key: "invoiceNumber",
    title: "Invoice Number",
    toggleLabel: "Show Invoice Number",
  },
  {
    key: "invoiceDate",
    title: "Invoice Date",
    toggleLabel: "Show Invoice Date",
  },
  {
    key: "dueDate",
    title: "Due Date",
    toggleLabel: "Show Due Date",
  },
  {
    key: "lpoNumber",
    title: "LPO Number",
    toggleLabel: "Show PO Number",
  },
  {
    key: "employeeName",
    title: "Employee Name",
    toggleLabel: "Show Employee Name",
  },
  {
    key: "employeeNumber",
    title: "Employee Number",
    toggleLabel: "Show Employee Number",
  },
  {
    key: "currency",
    title: "Currency",
    toggleLabel: "Show Currency",
  },
  {
    key: "contractNo",
    title: "Contract No",
    toggleLabel: "Show Contract No",
  },
];

function FieldSettingsPanel({ settings, updateSetting }: SettingsPanelProps) {
  const updateField = (
    key: DesignerDocumentFieldKey,
    patch: Partial<DesignerDocumentFieldSetting>,
  ) => {
    updateSetting("documentFieldSettings", {
      ...settings.documentFieldSettings,
      [key]: {
        ...settings.documentFieldSettings[key],
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-8">
      {documentFields.map((field) => (
        <DocumentFieldCard
          key={field.key}
          title={field.title}
          toggleLabel={field.toggleLabel}
          value={settings.documentFieldSettings[field.key]}
          onChange={(patch) => updateField(field.key, patch)}
        />
      ))}
    </div>
  );
}

function DocumentFieldCard({
  title,
  toggleLabel,
  value,
  onChange,
}: {
  title: string;
  toggleLabel: string;
  value: DesignerDocumentFieldSetting;
  onChange: (patch: Partial<DesignerDocumentFieldSetting>) => void;
}) {
  const { t, isRTL } = useLanguage();

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-md">
      <h3 className="mb-7 text-sm font-medium text-slate-600">{t(title)}</h3>

      <SwitchRow
        label={toggleLabel}
        checked={value.enabled}
        onChange={() => onChange({ enabled: !value.enabled })}
      />

      <label className="relative mt-6 block">
        <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
          {t("Label Text")}
        </span>

        <input
          value={isRTL ? t(value.label) : value.label}
          onChange={(event) => onChange({ label: event.target.value })}
          className="h-14 w-full rounded-lg border border-slate-300 px-4 text-[13px] outline-none"
        />
      </label>

      <p className="mt-2 text-xs font-semibold text-slate-400">
        {t("Customize the display text for this field")}
      </p>

      {value.enabled && (
        <div className="mt-7 rounded-xl border border-slate-200 bg-white px-5 py-7 shadow-md">
          <SwitchRow
            label="Show Field"
            checked={value.showField}
            onChange={() => onChange({ showField: !value.showField })}
          />

          <div className="mt-6">
            <UnitInput
              label="Font Size"
              value={value.fontSize}
              onChange={(fontSize) => onChange({ fontSize })}
            />
          </div>

          <div className="mt-5">
            <ColorBox
              label=""
              value={value.color}
              onChange={(color) => onChange({ color })}
            />
          </div>

          <div className="mt-6">
            <SelectInput
              label="Text Alignment"
              value={value.alignment}
              options={["left", "center", "right"]}
              onChange={(alignment) =>
                onChange({
                  alignment:
                    alignment as DesignerDocumentFieldSetting["alignment"],
                })
              }
            />
          </div>

          <div className="mt-7 flex gap-8">
            <SwitchRow
              label="Bold"
              checked={value.bold}
              onChange={() => onChange({ bold: !value.bold })}
            />

            <SwitchRow
              label="Italic"
              checked={value.italic}
              onChange={() => onChange({ italic: !value.italic })}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function LayoutSettingsPanel({ settings, updateSetting }: SettingsPanelProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-md">
        <h3 className="mb-6 text-sm font-medium text-slate-600">
          {t("Container Styles")}
        </h3>

        <ColorBox
          label="Background Color"
          value={settings.documentLayoutBackgroundColor}
          onChange={(value) =>
            updateSetting("documentLayoutBackgroundColor", value)
          }
        />

        <div className="mt-6">
          <SwitchRow
            label="Enable Border"
            checked={settings.documentLayoutBorderEnabled}
            onChange={() =>
              updateSetting(
                "documentLayoutBorderEnabled",
                !settings.documentLayoutBorderEnabled,
              )
            }
          />
        </div>

        <div className="mt-6 space-y-5">
          <UnitInput
            label="Border Radius"
            value={settings.documentLayoutBorderRadius}
            onChange={(value) =>
              updateSetting("documentLayoutBorderRadius", value)
            }
          />

          <UnitInput
            label="Padding"
            value={settings.documentLayoutPadding}
            onChange={(value) => updateSetting("documentLayoutPadding", value)}
          />

          <UnitInput
            label="Margin"
            value={settings.documentLayoutMargin}
            onChange={(value) => updateSetting("documentLayoutMargin", value)}
          />

          <SelectInput
            label="Box Shadow"
            value={settings.documentLayoutBoxShadow}
            options={["none", "sm", "md", "lg"]}
            onChange={(value) =>
              updateSetting(
                "documentLayoutBoxShadow",
                value as DesignerSettings["documentLayoutBoxShadow"],
              )
            }
          />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-md">
        <h3 className="mb-6 text-sm font-medium text-slate-600">
          {t("Layout Options")}
        </h3>

        <div className="space-y-5">
          <SelectInput
            label="Layout Type"
            value={settings.documentLayoutType}
            options={["grid", "stack"]}
            onChange={(value) =>
              updateSetting(
                "documentLayoutType",
                value as DesignerSettings["documentLayoutType"],
              )
            }
          />

          <SelectInput
            label="Label Position"
            value={settings.documentLayoutLabelPosition}
            options={["left", "top", "right"]}
            onChange={(value) =>
              updateSetting(
                "documentLayoutLabelPosition",
                value as DesignerSettings["documentLayoutLabelPosition"],
              )
            }
          />

          <UnitInput
            label="Label Width"
            value={settings.documentLayoutLabelWidth}
            onChange={(value) =>
              updateSetting("documentLayoutLabelWidth", value)
            }
          />

          <UnitInput
            label="Field Spacing"
            value={settings.documentLayoutFieldSpacing}
            onChange={(value) =>
              updateSetting("documentLayoutFieldSpacing", value)
            }
          />

          <UnitInput
            label="Row Spacing"
            value={settings.documentLayoutRowSpacing}
            onChange={(value) =>
              updateSetting("documentLayoutRowSpacing", value)
            }
          />
        </div>
      </section>
    </div>
  );
}

function TableSettingsPanel({ settings, updateSetting }: SettingsPanelProps) {
  const { t } = useLanguage();

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-md">
      <h3 className="mb-7 text-sm font-medium text-slate-600">
        {t("Table Container")}
      </h3>

      <ColorBox
        label="Background"
        value={settings.documentTableBackgroundColor}
        onChange={(value) =>
          updateSetting("documentTableBackgroundColor", value)
        }
      />

      <div className="mt-6 space-y-5">
        <UnitInput
          label="Width"
          value={settings.documentTableWidth}
          onChange={(value) => updateSetting("documentTableWidth", value)}
        />

        <UnitInput
          label="Height"
          value={settings.documentTableHeight}
          onChange={(value) => updateSetting("documentTableHeight", value)}
        />

        <UnitInput
          label="Padding"
          value={settings.documentTablePadding}
          onChange={(value) => updateSetting("documentTablePadding", value)}
        />

        <UnitInput
          label="Border Radius"
          value={settings.documentTableBorderRadius}
          onChange={(value) =>
            updateSetting("documentTableBorderRadius", value)
          }
        />
      </div>

      <DividerLine />

      <h3 className="mb-4 text-sm font-medium text-slate-600">
        {t("Border Settings")}
      </h3>

      <SwitchRow
        label="Enable Border"
        checked={settings.documentTableBorderEnabled}
        onChange={() =>
          updateSetting(
            "documentTableBorderEnabled",
            !settings.documentTableBorderEnabled,
          )
        }
      />

      <DividerLine />

      <h3 className="mb-4 text-sm font-medium text-slate-600">
        {t("Table Settings")}
      </h3>

      <SwitchRow
        label="Enable Table Layout"
        checked={settings.documentTableLayoutEnabled}
        onChange={() =>
          updateSetting(
            "documentTableLayoutEnabled",
            !settings.documentTableLayoutEnabled,
          )
        }
      />

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">
            {t("Spacing")}
          </h3>
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-400 text-xs font-bold text-slate-700">
            ?
          </span>
        </div>

        <RangeControl
          label="Padding"
          value={settings.documentTableSpacingPadding}
          min={0}
          max={32}
          onChange={(value) =>
            updateSetting("documentTableSpacingPadding", value)
          }
        />

        <div className="mt-7">
          <RangeControl
            label="Margin"
            value={settings.documentTableSpacingMargin}
            min={0}
            max={32}
            onChange={(value) =>
              updateSetting("documentTableSpacingMargin", value)
            }
          />
        </div>
      </div>

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">
            {t("Shadow")}
          </h3>
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-400 text-xs font-bold text-slate-700">
            ?
          </span>
        </div>

        <SwitchRow
          label="Enable Shadow"
          checked={settings.documentTableShadowEnabled}
          onChange={() =>
            updateSetting(
              "documentTableShadowEnabled",
              !settings.documentTableShadowEnabled,
            )
          }
        />
      </div>
    </section>
  );
}

function DocumentSubDropdown({
  title,
  icon,
  open,
  onClick,
  children,
}: {
  title: string;
  icon: ReactNode;
  open: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();

  return (
    <section className="border-t border-gray-100 first:border-t-0">
      <button
        type="button"
        onClick={onClick}
        className="flex h-11 w-full items-center justify-between bg-white px-1 text-left text-slate-600"
      >
        <span className="flex items-center gap-2.5 text-[13px] font-medium">
          {icon}
          {t(title)}
        </span>

        <ChevronDown
          size={15}
          className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && <div className="space-y-4 px-1 pb-4 pt-1">{children}</div>}
    </section>
  );
}

function getGroupIcon(title: string) {
  if (title === "Design Presets") return <Palette size={18} />;
  if (title === "Company Details") return <Building2 size={18} />;
  if (title === "Customer Details") return <User size={18} />;
  if (title === "Document Details") return <FileText size={18} />;
  if (title === "Title Section") return <Type size={18} />;

  return <LayoutList size={18} />;
}

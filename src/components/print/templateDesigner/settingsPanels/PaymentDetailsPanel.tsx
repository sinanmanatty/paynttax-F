import { useState } from "react";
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
  DesignerPaymentContainerStyle,
  DesignerPaymentFieldSetting,
  DesignerPaymentStyles,
  DesignerPaymentTableStyle,
  DesignerPaymentTypographyStyle,
  DesignerSettings,
  DesignerTotalFieldKey,
} from "../designerTypes";
import { normalizeDesignerSettings } from "../templateDesignerConfig";
import { SwitchRow } from "./SettingsControls";
import { useLanguage } from "../../../../i18n";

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

const swatchColors = [
  "#ffffff",
  "#f8fafc",
  "#e2e8f0",
  "#cbd5e1",
  "#94a3b8",
  "#64748b",
  "#334155",
  "#1e293b",
  "#0f172a",
];

export default function PaymentDetailsPanel({
  settings: rawSettings,
  updateSetting,
}: Props) {
  const settings = normalizeDesignerSettings(rawSettings);
  const [openStyleRow, setOpenStyleRow] = useState("totals-layout");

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

  const updatePaymentStyles = (nextStyles: DesignerPaymentStyles) => {
    updateSetting("paymentStyles", nextStyles);
  };

  const updateTotalsStyle = (
    patch: Partial<DesignerPaymentStyles["totals"]>,
  ) => {
    updatePaymentStyles({
      ...settings.paymentStyles,
      totals: {
        ...settings.paymentStyles.totals,
        ...patch,
      },
    });
  };

  const updateTermsStyle = (patch: Partial<DesignerPaymentStyles["terms"]>) => {
    updatePaymentStyles({
      ...settings.paymentStyles,
      terms: {
        ...settings.paymentStyles.terms,
        ...patch,
      },
    });
  };

  const updateBankStyle = (patch: Partial<DesignerPaymentStyles["bank"]>) => {
    updatePaymentStyles({
      ...settings.paymentStyles,
      bank: {
        ...settings.paymentStyles.bank,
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
          muted
          icon={<Building2 size={18} />}
          label="Show Previous Balance"
          checked={settings.showPreviousBalance}
          onChange={() =>
            updateSetting("showPreviousBalance", !settings.showPreviousBalance)
          }
        />
        <ToggleLine
          muted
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
        <StyleDropdown
          id="totals-layout"
          title="Layout Settings"
          open={openStyleRow === "totals-layout"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "totals-layout" ? "" : "totals-layout",
            )
          }
        >
          <SelectBox
            label="Layout Type"
            value={settings.paymentStyles.totals.layoutType}
            options={["table", "stack"]}
            onChange={(value) =>
              updateTotalsStyle({
                layoutType:
                  value as DesignerPaymentStyles["totals"]["layoutType"],
              })
            }
          />
          <div className="grid grid-cols-2 gap-5">
            <UnitBox
              label="Width"
              value={settings.paymentStyles.totals.width}
              onChange={(width) => updateTotalsStyle({ width })}
            />
            <SelectBox
              label="Alignment"
              value={settings.paymentStyles.totals.alignment}
              options={["left", "center", "right"]}
              onChange={(value) =>
                updateTotalsStyle({
                  alignment:
                    value as DesignerPaymentStyles["totals"]["alignment"],
                })
              }
            />
          </div>
        </StyleDropdown>

        <StyleDropdown
          id="totals-table-style"
          title="Table Style"
          open={openStyleRow === "totals-table-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "totals-table-style" ? "" : "totals-table-style",
            )
          }
        >
          <div className="grid grid-cols-2 gap-5">
            <SelectBox
              label="Enable Table Layout"
              value={settings.paymentStyles.totals.table.enabled ? "Yes" : "No"}
              options={["Yes", "No"]}
              onChange={(value) =>
                updateTotalsStyle({
                  table: {
                    ...settings.paymentStyles.totals.table,
                    enabled: value === "Yes",
                  },
                })
              }
            />
            <SelectBox
              label="Border Style"
              value={settings.paymentStyles.totals.table.borderStyle}
              options={["solid", "dashed", "dotted"]}
              onChange={(value) =>
                updateTotalsStyle({
                  table: {
                    ...settings.paymentStyles.totals.table,
                    borderStyle:
                      value as DesignerPaymentTableStyle["borderStyle"],
                  },
                })
              }
            />
            <UnitBox
              label="Border Width"
              value={settings.paymentStyles.totals.table.borderWidth}
              onChange={(borderWidth) =>
                updateTotalsStyle({
                  table: {
                    ...settings.paymentStyles.totals.table,
                    borderWidth,
                  },
                })
              }
            />
            <UnitBox
              label="Cell Padding"
              value={settings.paymentStyles.totals.table.cellPadding}
              onChange={(cellPadding) =>
                updateTotalsStyle({
                  table: {
                    ...settings.paymentStyles.totals.table,
                    cellPadding,
                  },
                })
              }
            />
          </div>

          <div>
            <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
              Border Color
            </h4>
            <ColorSwatches
              value={settings.paymentStyles.totals.table.borderColor}
              onChange={(borderColor) =>
                updateTotalsStyle({
                  table: {
                    ...settings.paymentStyles.totals.table,
                    borderColor,
                  },
                })
              }
            />
          </div>

          <div>
            <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
              Border Options
            </h4>
            <div className="space-y-3">
              <SwitchRow
                label="Show Horizontal Lines"
                checked={
                  settings.paymentStyles.totals.table.showHorizontalLines
                }
                onChange={() =>
                  updateTotalsStyle({
                    table: {
                      ...settings.paymentStyles.totals.table,
                      showHorizontalLines:
                        !settings.paymentStyles.totals.table
                          .showHorizontalLines,
                    },
                  })
                }
              />
              <SwitchRow
                label="Show Vertical Lines"
                checked={settings.paymentStyles.totals.table.showVerticalLines}
                onChange={() =>
                  updateTotalsStyle({
                    table: {
                      ...settings.paymentStyles.totals.table,
                      showVerticalLines:
                        !settings.paymentStyles.totals.table.showVerticalLines,
                    },
                  })
                }
              />
            </div>
          </div>
        </StyleDropdown>

        <StyleDropdown
          id="totals-row-style"
          title="Row Style"
          open={openStyleRow === "totals-row-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "totals-row-style" ? "" : "totals-row-style",
            )
          }
        >
          <div className="grid grid-cols-2 gap-5">
            <UnitBox
              label="Row Height"
              value={settings.paymentStyles.totals.rowHeight}
              onChange={(rowHeight) => updateTotalsStyle({ rowHeight })}
            />
            <UnitBox
              label="Row Spacing"
              value={settings.paymentStyles.totals.rowSpacing}
              onChange={(rowSpacing) => updateTotalsStyle({ rowSpacing })}
            />
          </div>

          <SwitchRow
            label="Enable Alternate Row Colors"
            checked={settings.paymentStyles.totals.alternateRowColors}
            onChange={() =>
              updateTotalsStyle({
                alternateRowColors:
                  !settings.paymentStyles.totals.alternateRowColors,
              })
            }
          />
        </StyleDropdown>

        <StyleDropdown
          id="totals-container-style"
          title="Container Style"
          open={openStyleRow === "totals-container-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "totals-container-style"
                ? ""
                : "totals-container-style",
            )
          }
        >
          <ContainerStyleContent
            value={settings.paymentStyles.totals.container}
            onChange={(container) => updateTotalsStyle({ container })}
          />
        </StyleDropdown>

        <StyleDropdown
          id="totals-typography"
          title="Typography"
          open={openStyleRow === "totals-typography"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "totals-typography" ? "" : "totals-typography",
            )
          }
        >
          <TypographyContent
            value={settings.paymentStyles.totals.typography}
            onChange={(typography) => updateTotalsStyle({ typography })}
          />
        </StyleDropdown>
      </Panel>

      <Panel title="Terms & Conditions Styling" icon={<FileText size={18} />}>
        <StyleDropdown
          id="terms-container-style"
          title="Container Style"
          open={openStyleRow === "terms-container-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "terms-container-style"
                ? ""
                : "terms-container-style",
            )
          }
        >
          <ContainerStyleContent
            value={settings.paymentStyles.terms.container}
            onChange={(container) => updateTermsStyle({ container })}
          />
        </StyleDropdown>

        <StyleDropdown
          id="terms-typography"
          title="Typography"
          open={openStyleRow === "terms-typography"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "terms-typography" ? "" : "terms-typography",
            )
          }
        >
          <TypographyContent
            value={settings.paymentStyles.terms.typography}
            onChange={(typography) => updateTermsStyle({ typography })}
          />
        </StyleDropdown>

        <StyleDropdown
          id="terms-title-style"
          title="Title Style"
          open={openStyleRow === "terms-title-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "terms-title-style" ? "" : "terms-title-style",
            )
          }
        >
          <TitleStyleContent
            value={settings.paymentStyles.terms.title}
            onChange={(title) => updateTermsStyle({ title })}
          />
        </StyleDropdown>
      </Panel>

      <Panel title="Bank Details Styling" icon={<Building2 size={18} />}>
        <StyleDropdown
          id="bank-container-style"
          title="Container Style"
          open={openStyleRow === "bank-container-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "bank-container-style"
                ? ""
                : "bank-container-style",
            )
          }
        >
          <ContainerStyleContent
            value={settings.paymentStyles.bank.container}
            onChange={(container) => updateBankStyle({ container })}
          />
        </StyleDropdown>

        <StyleDropdown
          id="bank-typography"
          title="Typography"
          open={openStyleRow === "bank-typography"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "bank-typography" ? "" : "bank-typography",
            )
          }
        >
          <TypographyContent
            value={settings.paymentStyles.bank.typography}
            onChange={(typography) => updateBankStyle({ typography })}
          />
        </StyleDropdown>

        <StyleDropdown
          id="bank-layout"
          title="Layout"
          open={openStyleRow === "bank-layout"}
          onClick={() =>
            setOpenStyleRow(openStyleRow === "bank-layout" ? "" : "bank-layout")
          }
        >
          <BankLayoutContent
            value={settings.paymentStyles.bank.layout}
            onChange={(layout) => updateBankStyle({ layout })}
          />
        </StyleDropdown>

        <StyleDropdown
          id="bank-table-style"
          title="Table Style"
          open={openStyleRow === "bank-table-style"}
          onClick={() =>
            setOpenStyleRow(
              openStyleRow === "bank-table-style" ? "" : "bank-table-style",
            )
          }
        >
          <BankTableStyleContent
            value={settings.paymentStyles.bank.table}
            onChange={(table) => updateBankStyle({ table })}
          />
        </StyleDropdown>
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
  const { t } = useLanguage();

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5 text-slate-600">
        <span className="text-[#0072bc]">{icon}</span>
        <h3 className="text-sm font-medium">{t(title)}</h3>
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
  muted = false,
}: {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: () => void;
  muted?: boolean;
}) {
  const { t } = useLanguage();

  return (
    <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 last:border-b-0">
      <span
        className={`flex items-center gap-4 text-[13px] font-semibold ${
          muted ? "text-slate-500" : "text-slate-900"
        }`}
      >
        <span className={muted ? "text-slate-400" : "text-[#0072bc]"}>
          {icon}
        </span>
        {t(label)}
      </span>
      <SwitchRow label="" checked={checked} onChange={onChange} />
    </div>
  );
}

function StyleDropdown({
  title,
  open,
  onClick,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  const { t } = useLanguage();

  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        className="flex h-14 w-full items-center justify-between px-5 text-xs font-medium uppercase text-slate-600"
      >
        {t(title)}
        <ChevronDown
          size={18}
          className={`text-slate-700 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && children && (
        <div className="space-y-5 px-5 pb-5">{children}</div>
      )}
    </div>
  );
}

function SelectBox({
  label,
  value,
  options = [value],
  onChange,
}: {
  label: string;
  value: string;
  options?: string[];
  onChange?: (value: string) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
        {t(label)}
      </span>
      <select
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[13px] text-slate-900 outline-none"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {t(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function UnitBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange?: (value: number) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
        {t(label)}
      </span>
      <div className="flex h-11 rounded-xl border border-slate-300 bg-white px-3">
        <input
          type="number"
          value={value}
          onChange={(event) => onChange?.(Number(event.target.value))}
          className="w-full text-[13px] outline-none"
        />
        <span className="flex items-center text-[13px] text-slate-500">px</span>
      </div>
    </label>
  );
}

function ColorSwatches({
  value = swatchColors[0],
  onChange,
}: {
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      {swatchColors.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange?.(color)}
          className={`h-9 w-9 rounded-lg border shadow-sm ${
            color.toLowerCase() === value.toLowerCase()
              ? "border-[#0072bc] ring-1 ring-[#0072bc]"
              : "border-slate-300"
          }`}
          style={{ backgroundColor: color }}
          aria-label={`Border color ${color}`}
        />
      ))}
    </div>
  );
}

function ContainerStyleContent({
  value,
  onChange,
}: {
  value: DesignerPaymentContainerStyle;
  onChange: (value: DesignerPaymentContainerStyle) => void;
}) {
  const { t } = useLanguage();
  const patch = (patchValue: Partial<DesignerPaymentContainerStyle>) =>
    onChange({ ...value, ...patchValue });

  return (
    <div className="space-y-6">
      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Background Color")}
        </h4>
        <ColorSwatches
          value={value.backgroundColor}
          onChange={(backgroundColor) => patch({ backgroundColor })}
        />
      </div>

      <div className="grid grid-cols-2 gap-5">
        <UnitBox
          label="Padding"
          value={value.padding}
          onChange={(padding) => patch({ padding })}
        />
        <UnitBox
          label="Border Width"
          value={value.borderWidth}
          onChange={(borderWidth) => patch({ borderWidth })}
        />
        <SelectBox
          label="Enable Border"
          value={value.borderEnabled ? "Yes" : "No"}
          options={["Yes", "No"]}
          onChange={(borderEnabled) =>
            patch({ borderEnabled: borderEnabled === "Yes" })
          }
        />
        <SelectBox
          label="Border Style"
          value={value.borderStyle}
          options={["solid", "dashed", "dotted"]}
          onChange={(borderStyle) =>
            patch({
              borderStyle:
                borderStyle as DesignerPaymentContainerStyle["borderStyle"],
            })
          }
        />
      </div>

      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Border Color")}
        </h4>
        <ColorSwatches
          value={value.borderColor}
          onChange={(borderColor) => patch({ borderColor })}
        />
      </div>

      <SliderBox
        label="Border Radius"
        value={value.borderRadius}
        onChange={(borderRadius) => patch({ borderRadius })}
      />
      <SliderBox
        label="Shadow Intensity"
        value={value.shadowIntensity}
        onChange={(shadowIntensity) => patch({ shadowIntensity })}
      />
    </div>
  );
}

function TypographyContent({
  value,
  onChange,
}: {
  value: DesignerPaymentTypographyStyle;
  onChange: (value: DesignerPaymentTypographyStyle) => void;
}) {
  const { t } = useLanguage();
  const patch = (patchValue: Partial<DesignerPaymentTypographyStyle>) =>
    onChange({ ...value, ...patchValue });

  return (
    <div className="space-y-6">
      <SelectBox
        label="Font Family"
        value={value.fontFamily}
        options={["Arial", "Inter", "Roboto"]}
        onChange={(fontFamily) =>
          patch({
            fontFamily:
              fontFamily as DesignerPaymentTypographyStyle["fontFamily"],
          })
        }
      />

      <div>
        <h4 className="mb-4 text-xs font-medium uppercase text-slate-600">
          {t("Text Formatting")}
        </h4>

        <div className="inline-flex overflow-hidden rounded-xl border border-slate-200">
          {[
            { key: "bold", label: "B" },
            { key: "italic", label: "I" },
            { key: "underline", label: "U" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                patch({
                  [item.key]:
                    !value[item.key as keyof DesignerPaymentTypographyStyle],
                } as Partial<DesignerPaymentTypographyStyle>)
              }
              className={`h-11 w-11 text-lg font-bold text-[#0072bc] ${
                item.key === "italic"
                  ? "italic"
                  : item.key === "underline"
                    ? "underline"
                    : ""
              } ${
                value[item.key as keyof DesignerPaymentTypographyStyle]
                  ? "bg-sky-50"
                  : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <UnitBox
          label="Label Size"
          value={value.labelSize}
          onChange={(labelSize) => patch({ labelSize })}
        />
        <UnitBox
          label="Value Size"
          value={value.valueSize}
          onChange={(valueSize) => patch({ valueSize })}
        />
      </div>

      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Label Color")}
        </h4>
        <ColorSwatches
          value={value.labelColor}
          onChange={(labelColor) => patch({ labelColor })}
        />
      </div>

      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Value Color")}
        </h4>
        <ColorSwatches
          value={value.valueColor}
          onChange={(valueColor) => patch({ valueColor })}
        />
      </div>
    </div>
  );
}

function TitleStyleContent({
  value,
  onChange,
}: {
  value: DesignerPaymentStyles["terms"]["title"];
  onChange: (value: DesignerPaymentStyles["terms"]["title"]) => void;
}) {
  const { t } = useLanguage();
  const patch = (
    patchValue: Partial<DesignerPaymentStyles["terms"]["title"]>,
  ) => onChange({ ...value, ...patchValue });

  return (
    <div className="space-y-6">
      <SelectBox
        label="Title Alignment"
        value={value.alignment}
        options={["left", "center", "right"]}
        onChange={(alignment) =>
          patch({
            alignment:
              alignment as DesignerPaymentStyles["terms"]["title"]["alignment"],
          })
        }
      />

      <div>
        <h4 className="mb-4 text-xs font-medium uppercase text-slate-600">
          {t("Text Formatting")}
        </h4>

        <div className="inline-flex overflow-hidden rounded-xl border border-slate-200">
          {[
            { key: "bold", label: "B" },
            { key: "italic", label: "I" },
            { key: "underline", label: "U" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                patch({
                  [item.key]:
                    !value[
                      item.key as keyof DesignerPaymentStyles["terms"]["title"]
                    ],
                } as Partial<DesignerPaymentStyles["terms"]["title"]>)
              }
              className={`h-11 w-11 text-lg font-bold text-[#0072bc] ${
                item.key === "italic"
                  ? "italic"
                  : item.key === "underline"
                    ? "underline"
                    : ""
              } ${
                value[item.key as keyof DesignerPaymentStyles["terms"]["title"]]
                  ? "bg-sky-50"
                  : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <UnitBox
          label="Title Size"
          value={value.size}
          onChange={(size) => patch({ size })}
        />
        <UnitBox
          label="Bottom Spacing"
          value={value.bottomSpacing}
          onChange={(bottomSpacing) => patch({ bottomSpacing })}
        />
      </div>

      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Title Color")}
        </h4>
        <ColorSwatches
          value={value.color}
          onChange={(color) => patch({ color })}
        />
      </div>
    </div>
  );
}

function BankLayoutContent({
  value,
  onChange,
}: {
  value: DesignerPaymentStyles["bank"]["layout"];
  onChange: (value: DesignerPaymentStyles["bank"]["layout"]) => void;
}) {
  const patch = (
    patchValue: Partial<DesignerPaymentStyles["bank"]["layout"]>,
  ) => onChange({ ...value, ...patchValue });

  return (
    <div className="space-y-6">
      <SelectBox
        label="Columns"
        value={value.columns}
        options={["single", "two"]}
        onChange={(columns) =>
          patch({
            columns:
              columns as DesignerPaymentStyles["bank"]["layout"]["columns"],
          })
        }
      />
      <SelectBox
        label="Label Position"
        value={value.labelPosition}
        options={["left", "top"]}
        onChange={(labelPosition) =>
          patch({
            labelPosition:
              labelPosition as DesignerPaymentStyles["bank"]["layout"]["labelPosition"],
          })
        }
      />
      <SliderBox
        label="Field Spacing"
        value={value.fieldSpacing}
        onChange={(fieldSpacing) => patch({ fieldSpacing })}
      />
    </div>
  );
}

function BankTableStyleContent({
  value,
  onChange,
}: {
  value: DesignerPaymentStyles["bank"]["table"];
  onChange: (value: DesignerPaymentStyles["bank"]["table"]) => void;
}) {
  const { t } = useLanguage();
  const patch = (patchValue: Partial<DesignerPaymentStyles["bank"]["table"]>) =>
    onChange({ ...value, ...patchValue });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-5">
        <SelectBox
          label="Enable Table Layout"
          value={value.enabled ? "Yes" : "No"}
          options={["Yes", "No"]}
          onChange={(enabled) => patch({ enabled: enabled === "Yes" })}
        />
        <SelectBox
          label="Border Style"
          value={value.borderStyle}
          options={["solid", "dashed", "dotted"]}
          onChange={(borderStyle) =>
            patch({
              borderStyle:
                borderStyle as DesignerPaymentTableStyle["borderStyle"],
            })
          }
        />
        <UnitBox
          label="Border Width"
          value={value.borderWidth}
          onChange={(borderWidth) => patch({ borderWidth })}
        />
        <UnitBox
          label="Cell Padding"
          value={value.cellPadding}
          onChange={(cellPadding) => patch({ cellPadding })}
        />
        <UnitBox
          label="Row Height"
          value={value.rowHeight}
          onChange={(rowHeight) => patch({ rowHeight })}
        />
        <UnitBox
          label="Row Spacing"
          value={value.rowSpacing}
          onChange={(rowSpacing) => patch({ rowSpacing })}
        />
        <PercentBox
          label="First Column Width"
          value={value.firstColumnWidth}
          onChange={(firstColumnWidth) => patch({ firstColumnWidth })}
        />
        <PercentBox
          label="Second Column Width"
          value={value.secondColumnWidth}
          onChange={(secondColumnWidth) => patch({ secondColumnWidth })}
        />
      </div>

      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Border Color")}
        </h4>
        <ColorSwatches
          value={value.borderColor}
          onChange={(borderColor) => patch({ borderColor })}
        />
      </div>

      <div>
        <h4 className="mb-3 text-xs font-medium uppercase text-slate-600">
          {t("Border Options")}
        </h4>
        <div className="space-y-3">
          <SwitchRow
            label="Show Horizontal Lines"
            checked={value.showHorizontalLines}
            onChange={() =>
              patch({ showHorizontalLines: !value.showHorizontalLines })
            }
          />
          <SwitchRow
            label="Show Vertical Lines"
            checked={value.showVerticalLines}
            onChange={() =>
              patch({ showVerticalLines: !value.showVerticalLines })
            }
          />
        </div>
      </div>

      <div>
        <h4 className="mb-4 text-sm font-medium text-slate-600">
          {t("Header Style")}
        </h4>

        <div className="space-y-5">
          <div>
            <h5 className="mb-3 text-xs font-medium uppercase text-slate-600">
              {t("Background Color")}
            </h5>
            <ColorSwatches
              value={value.headerBackgroundColor}
              onChange={(headerBackgroundColor) =>
                patch({ headerBackgroundColor })
              }
            />
          </div>

          <div>
            <h5 className="mb-3 text-xs font-medium uppercase text-slate-600">
              {t("Text Color")}
            </h5>
            <ColorSwatches
              value={value.headerTextColor}
              onChange={(headerTextColor) => patch({ headerTextColor })}
            />
          </div>

          <div className="grid grid-cols-2 gap-5">
            <UnitBox
              label="Font Size"
              value={value.headerFontSize}
              onChange={(headerFontSize) => patch({ headerFontSize })}
            />
            <SelectBox
              label="Font Weight"
              value={value.headerFontWeight}
              options={["normal", "bold"]}
              onChange={(headerFontWeight) =>
                patch({
                  headerFontWeight:
                    headerFontWeight as DesignerPaymentStyles["bank"]["table"]["headerFontWeight"],
                })
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PercentBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange?: (value: number) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
        {t(label)}
      </span>
      <div className="flex h-11 rounded-xl border border-slate-300 bg-white px-3">
        <input
          type="number"
          value={value}
          onChange={(event) => onChange?.(Number(event.target.value))}
          className="w-full text-[13px] outline-none"
        />
        <span className="flex items-center text-[13px] text-slate-500">%</span>
      </div>
    </label>
  );
}

function SliderBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange?: (value: number) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="block">
      <span className="mb-3 block text-xs font-medium uppercase text-slate-600">
        {t(label)}
      </span>
      <input
        type="range"
        min={0}
        max={32}
        value={value}
        onChange={(event) => onChange?.(Number(event.target.value))}
        className="w-full accent-[#0072bc]"
      />
    </label>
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
  const { t, isRTL } = useLanguage();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex items-center justify-between">
        <h4 className="text-sm font-medium text-slate-600">{t(title)}</h4>
        <SwitchRow
          label=""
          checked={value.enabled}
          onChange={() => onChange({ enabled: !value.enabled })}
        />
      </div>

      <label className="relative block">
        <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
          {t("Label Text")}
        </span>
        <input
          value={isRTL ? t(value.label) : value.label}
          onChange={(event) => onChange({ label: event.target.value })}
          className="h-11 w-full rounded-lg border border-slate-300 px-4 text-[13px] outline-none"
        />
      </label>
    </section>
  );
}

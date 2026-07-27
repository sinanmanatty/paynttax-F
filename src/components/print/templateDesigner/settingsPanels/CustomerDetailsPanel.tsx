import { useState } from "react";
import type { ReactNode } from "react";
import {
  ChevronDown,
  Mail,
  MapPin,
  Phone,
  ReceiptText,
  Settings,
  User,
} from "lucide-react";

import type { DesignerSettings } from "../designerTypes";
import { ColorBox, SwitchRow, UnitInput } from "./SettingsControls";
import { useLanguage } from "../../../../i18n";

type Props = {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

type CustomerPanelKey =
  | "fieldLabels"
  | "customerName"
  | "address"
  | "taxId"
  | "accountNumber"
  | "phone"
  | "email"
  | "spacing"
  | "container";

export default function CustomerDetailsPanel({
  settings,
  updateSetting,
}: Props) {
  const { t } = useLanguage();
  const [openPanel, setOpenPanel] = useState<CustomerPanelKey>("fieldLabels");

  const togglePanel = (panel: CustomerPanelKey) => {
    setOpenPanel((current) => (current === panel ? "fieldLabels" : panel));
  };

  return (
    <div className="space-y-3 text-[14px]">
      <CustomerDropdown
        title="Customer Details"
        icon={<User size={18} />}
        open={openPanel === "fieldLabels"}
        onClick={() => togglePanel("fieldLabels")}
      >
        <SwitchRow
          label="Show Field Labels"
          checked={settings.showCustomerFieldLabels}
          onChange={() =>
            updateSetting(
              "showCustomerFieldLabels",
              !settings.showCustomerFieldLabels,
            )
          }
        />

        {settings.showCustomerFieldLabels && (
          <div className="mt-5 rounded-xl bg-slate-50 p-5">
            <h3 className="mb-4 text-[15px] font-medium text-slate-600">
              {t("Edit Field Labels")}
            </h3>

            <div className="space-y-4">
              <TextInput
                label="Name Label"
                value={settings.customerNameLabel}
                onChange={(value) => updateSetting("customerNameLabel", value)}
              />

              <TextInput
                label="Address Label"
                value={settings.customerAddressLabel}
                onChange={(value) =>
                  updateSetting("customerAddressLabel", value)
                }
              />

              <TextInput
                label="TaxId Label"
                value={settings.customerTaxIdLabel}
                onChange={(value) => updateSetting("customerTaxIdLabel", value)}
              />

              <TextInput
                label="Phone Label"
                value={settings.customerPhoneLabel}
                onChange={(value) => updateSetting("customerPhoneLabel", value)}
              />

              <TextInput
                label="Email Label"
                value={settings.customerEmailLabel}
                onChange={(value) => updateSetting("customerEmailLabel", value)}
              />

              <TextInput
                label="AccountNo Label"
                value={settings.customerAccountNoLabel}
                onChange={(value) =>
                  updateSetting("customerAccountNoLabel", value)
                }
              />
            </div>
          </div>
        )}
      </CustomerDropdown>

      <CustomerDropdown
        title="Customer Name"
        icon={<User size={18} />}
        open={openPanel === "customerName"}
        onClick={() => togglePanel("customerName")}
      >
        <CustomerTextSettings
          title="Customer Name"
          showLabel="Show Customer Name"
          showKey="showCustomerName"
          alignmentKey="customerNameAlignment"
          paddingKey="customerNamePadding"
          marginKey="customerNameMargin"
          colorKey="customerNameColor"
          fontSizeKey="customerNameFontSize"
          textStyleKey="customerNameTextStyle"
          fontFamilyKey="customerNameFontFamily"
          letterSpacingKey="customerNameLetterSpacing"
          lineHeightKey="customerNameLineHeight"
          opacityKey="customerNameOpacity"
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Address"
        icon={<MapPin size={18} />}
        open={openPanel === "address"}
        onClick={() => togglePanel("address")}
      >
        <CustomerTextSettings
          title="Address"
          showLabel="Show Address"
          showKey="showCustomerAddress"
          alignmentKey="customerAddressAlignment"
          paddingKey="customerAddressPadding"
          marginKey="customerAddressMargin"
          colorKey="customerAddressColor"
          fontSizeKey="customerAddressFontSize"
          textStyleKey="customerAddressTextStyle"
          fontFamilyKey="customerAddressFontFamily"
          letterSpacingKey="customerAddressLetterSpacing"
          lineHeightKey="customerAddressLineHeight"
          opacityKey="customerAddressOpacity"
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Tax ID"
        icon={<ReceiptText size={18} />}
        open={openPanel === "taxId"}
        onClick={() => togglePanel("taxId")}
      >
        <CustomerTextSettings
          title="Tax ID"
          showLabel="Show Tax ID"
          showKey="showCustomerTaxId"
          alignmentKey="customerTaxIdAlignment"
          paddingKey="customerTaxIdPadding"
          marginKey="customerTaxIdMargin"
          colorKey="customerTaxIdColor"
          fontSizeKey="customerTaxIdFontSize"
          textStyleKey="customerTaxIdTextStyle"
          fontFamilyKey="customerTaxIdFontFamily"
          letterSpacingKey="customerTaxIdLetterSpacing"
          lineHeightKey="customerTaxIdLineHeight"
          opacityKey="customerTaxIdOpacity"
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Account Number"
        icon={<ReceiptText size={18} />}
        open={openPanel === "accountNumber"}
        onClick={() => togglePanel("accountNumber")}
      >
        <CustomerTextSettings
          title="Account Number"
          showLabel="Show Account Number"
          showKey="showCustomerAccountNo"
          alignmentKey="customerAccountNoAlignment"
          paddingKey="customerAccountNoPadding"
          marginKey="customerAccountNoMargin"
          colorKey="customerAccountNoColor"
          fontSizeKey="customerAccountNoFontSize"
          textStyleKey="customerAccountNoTextStyle"
          fontFamilyKey="customerAccountNoFontFamily"
          letterSpacingKey="customerAccountNoLetterSpacing"
          lineHeightKey="customerAccountNoLineHeight"
          opacityKey="customerAccountNoOpacity"
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Phone"
        icon={<Phone size={18} />}
        open={openPanel === "phone"}
        onClick={() => togglePanel("phone")}
      >
        <CustomerTextSettings
          title="Phone"
          showLabel="Show Phone"
          showKey="showCustomerPhone"
          alignmentKey="customerPhoneAlignment"
          paddingKey="customerPhonePadding"
          marginKey="customerPhoneMargin"
          colorKey="customerPhoneColor"
          fontSizeKey="customerPhoneFontSize"
          textStyleKey="customerPhoneTextStyle"
          fontFamilyKey="customerPhoneFontFamily"
          letterSpacingKey="customerPhoneLetterSpacing"
          lineHeightKey="customerPhoneLineHeight"
          opacityKey="customerPhoneOpacity"
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Email"
        icon={<Mail size={18} />}
        open={openPanel === "email"}
        onClick={() => togglePanel("email")}
      >
        <CustomerTextSettings
          title="Email"
          showLabel="Show Email"
          showKey="showCustomerEmail"
          alignmentKey="customerEmailAlignment"
          paddingKey="customerEmailPadding"
          marginKey="customerEmailMargin"
          colorKey="customerEmailColor"
          fontSizeKey="customerEmailFontSize"
          textStyleKey="customerEmailTextStyle"
          fontFamilyKey="customerEmailFontFamily"
          letterSpacingKey="customerEmailLetterSpacing"
          lineHeightKey="customerEmailLineHeight"
          opacityKey="customerEmailOpacity"
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Spacing Settings"
        icon={<Settings size={18} />}
        open={openPanel === "spacing"}
        onClick={() => togglePanel("spacing")}
      >
        <SpacingSettingsPanel
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>

      <CustomerDropdown
        title="Container Settings"
        icon={<Settings size={18} />}
        open={openPanel === "container"}
        onClick={() => togglePanel("container")}
      >
        <ContainerSettingsPanel
          settings={settings}
          updateSetting={updateSetting}
        />
      </CustomerDropdown>
    </div>
  );
}

function CustomerDropdown({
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
  const { t, isRTL } = useLanguage();

  return (
    <section className="rounded-lg bg-white">
      <button
        type="button"
        onClick={onClick}
        className="flex h-12 w-full items-center justify-between rounded-lg bg-white px-4 text-left text-slate-600"
      >
        <span className="flex items-center gap-3 text-[15px] font-medium">
          {icon}
          {t(title)}
        </span>

        <ChevronDown
          size={17}
          className={`transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && <div className="px-4 pb-4 pt-1">{children}</div>}
    </section>
  );
}

function CustomerTextSettings({
  showLabel,
  showKey,
  alignmentKey,
  paddingKey,
  marginKey,
  colorKey,
  fontSizeKey,
  textStyleKey,
  fontFamilyKey,
  letterSpacingKey,
  lineHeightKey,
  opacityKey,
  settings,
  updateSetting,
}: {
  title: string;
  showLabel: string;
  showKey: keyof DesignerSettings;
  alignmentKey: keyof DesignerSettings;
  paddingKey: keyof DesignerSettings;
  marginKey: keyof DesignerSettings;
  colorKey: keyof DesignerSettings;
  fontSizeKey: keyof DesignerSettings;
  textStyleKey: keyof DesignerSettings;
  fontFamilyKey: keyof DesignerSettings;
  letterSpacingKey: keyof DesignerSettings;
  lineHeightKey: keyof DesignerSettings;
  opacityKey: keyof DesignerSettings;
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="space-y-5 rounded-lg bg-white px-1 py-2">
      <label className="flex items-center gap-3 text-[13px] font-medium text-slate-700">
        <input
          type="checkbox"
          checked={Boolean(settings[showKey])}
          onChange={(event) =>
            updateSetting(showKey, event.target.checked as never)
          }
          className="h-5 w-5 accent-[#0072bc]"
        />
        {t(showLabel)}
      </label>

      <div>
        <h3 className="mb-2 text-[15px] font-medium text-slate-600">
          {t("Position & Alignment")}
        </h3>

        <div className="flex items-center gap-5 rounded-lg border border-slate-200 bg-white px-4 py-4 shadow-sm">
          <AlignmentButton
            active={settings[alignmentKey] === "left"}
            label="Left"
            onClick={() => updateSetting(alignmentKey, "left" as never)}
          />

          <AlignmentButton
            active={settings[alignmentKey] === "center"}
            label="Center"
            onClick={() => updateSetting(alignmentKey, "center" as never)}
          />

          <AlignmentButton
            active={settings[alignmentKey] === "right"}
            label="Right"
            onClick={() => updateSetting(alignmentKey, "right" as never)}
          />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-[15px] font-medium text-slate-600">
          {t("Size & Spacing")}
        </h3>

        <div className="grid grid-cols-2 gap-4">
          <UnitInput
            label="Padding"
            value={Number(settings[paddingKey])}
            onChange={(value) => updateSetting(paddingKey, value as never)}
          />

          <UnitInput
            label="Margin"
            value={Number(settings[marginKey])}
            onChange={(value) => updateSetting(marginKey, value as never)}
          />
        </div>
      </div>

      <div>
        <h3 className="mb-4 text-[15px] font-medium text-slate-600">
          {t("Typography")}
        </h3>

        <div className="grid grid-cols-2 gap-4">
          <ColorBox
            label="TEXT COLOR"
            value={String(settings[colorKey])}
            onChange={(value) => updateSetting(colorKey, value as never)}
          />

          <UnitInput
            label="FONT SIZE"
            value={Number(settings[fontSizeKey])}
            onChange={(value) => updateSetting(fontSizeKey, value as never)}
          />
        </div>

        <div className="mt-4 flex items-center gap-4">
          <StyleButton
            active={settings[textStyleKey] === "bold"}
            label="B"
            onClick={() => updateSetting(textStyleKey, "bold" as never)}
          />

          <StyleButton
            active={settings[textStyleKey] === "italic"}
            label="I"
            italic
            onClick={() => updateSetting(textStyleKey, "italic" as never)}
          />

          <StyleButton
            active={settings[textStyleKey] === "underline"}
            label="U"
            underline
            onClick={() => updateSetting(textStyleKey, "underline" as never)}
          />

          <select
            value={String(settings[fontFamilyKey])}
            onChange={(event) =>
              updateSetting(fontFamilyKey, event.target.value as never)
            }
            className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
          >
            <option value="arial">Arial</option>
            <option value="inter">Inter</option>
            <option value="roboto">Roboto</option>
          </select>
        </div>

        <select
          value={String(settings[textStyleKey])}
          onChange={(event) =>
            updateSetting(textStyleKey, event.target.value as never)
          }
          className="mt-4 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
        >
          <option value="normal">{t("Normal")}</option>
          <option value="bold">{t("Bold")}</option>
          <option value="italic">{t("Italic")}</option>
          <option value="underline">{t("Underline")}</option>
        </select>

        <RangeLine
          label="LETTER SPACING"
          value={Number(settings[letterSpacingKey])}
          min={0}
          max={20}
          onChange={(value) => updateSetting(letterSpacingKey, value as never)}
        />

        <RangeLine
          label="LINE HEIGHT"
          value={Number(settings[lineHeightKey])}
          min={1}
          max={3}
          step={0.1}
          onChange={(value) => updateSetting(lineHeightKey, value as never)}
        />

        <RangeLine
          label="OPACITY"
          value={Number(settings[opacityKey])}
          min={0}
          max={100}
          onChange={(value) => updateSetting(opacityKey, value as never)}
        />
      </div>
    </div>
  );
}

function SpacingSettingsPanel({ settings, updateSetting }: Props) {
  return (
    <div className="space-y-5 rounded-lg bg-white px-1 py-2">
      <UnitInput
        label="Space Between Fields"
        value={settings.customerDetailsGap}
        onChange={(value) => updateSetting("customerDetailsGap", value)}
      />
    </div>
  );
}

function ContainerSettingsPanel({ settings, updateSetting }: Props) {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 rounded-lg bg-white px-1 py-2">
      <div>
        <h3 className="mb-3 text-[15px] font-medium text-slate-600">
          {t("Background")}
        </h3>

        <ColorBox
          label=""
          value={settings.customerDetailsBackgroundColor}
          onChange={(value) =>
            updateSetting("customerDetailsBackgroundColor", value)
          }
        />
      </div>

      <div className="space-y-4">
        <UnitInput
          label="Width"
          value={settings.customerDetailsWidth}
          onChange={(value) => updateSetting("customerDetailsWidth", value)}
        />

        <UnitInput
          label="Height"
          value={settings.customerDetailsHeight}
          onChange={(value) => updateSetting("customerDetailsHeight", value)}
        />

        <UnitInput
          label="Padding"
          value={settings.customerDetailsPadding}
          onChange={(value) => updateSetting("customerDetailsPadding", value)}
        />

        <UnitInput
          label="Border Radius"
          value={settings.customerDetailsBorderRadius}
          onChange={(value) =>
            updateSetting("customerDetailsBorderRadius", value)
          }
        />
      </div>

      <Divider />

      <div>
        <h3 className="mb-4 text-[15px] font-medium text-slate-600">
          {t("Border Settings")}
        </h3>

        <SwitchRow
          label="Enable Border"
          checked={settings.customerDetailsBorderEnabled}
          onChange={() =>
            updateSetting(
              "customerDetailsBorderEnabled",
              !settings.customerDetailsBorderEnabled,
            )
          }
        />
      </div>

      <Divider />

      <div>
        <h3 className="mb-4 text-[15px] font-medium text-slate-600">
          {t("Table Settings")}
        </h3>

        <SwitchRow
          label="Enable Table Layout"
          checked={settings.customerDetailsTableLayoutEnabled}
          onChange={() =>
            updateSetting(
              "customerDetailsTableLayoutEnabled",
              !settings.customerDetailsTableLayoutEnabled,
            )
          }
        />
      </div>

      <CardBox title="Spacing">
        <RangeWithScale
          label="PADDING"
          value={settings.customerDetailsPadding}
          onChange={(value) => updateSetting("customerDetailsPadding", value)}
        />

        <RangeWithScale
          label="MARGIN"
          value={settings.customerDetailsMargin}
          onChange={(value) => updateSetting("customerDetailsMargin", value)}
        />
      </CardBox>

      <CardBox title="Shadow">
        <SwitchRow
          label="Enable Shadow"
          checked={settings.customerDetailsShadowEnabled}
          onChange={() =>
            updateSetting(
              "customerDetailsShadowEnabled",
              !settings.customerDetailsShadowEnabled,
            )
          }
        />
      </CardBox>
    </div>
  );
}

function TextInput({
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
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-slate-50 px-1 text-xs text-slate-500">
        {t(label)}
      </span>

      <input
        value={isRTL ? t(value) : value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
      />
    </label>
  );
}

function AlignmentButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 text-slate-700 ${
        active ? "text-[#0072bc]" : ""
      }`}
    >
      <span
        className={`h-5 w-5 rounded-full border-2 ${
          active ? "border-[#0072bc] bg-[#0072bc]" : "border-slate-500"
        }`}
      />
      <span className="text-base">|||</span>
      <span className="sr-only">{label}</span>
    </button>
  );
}

function StyleButton({
  active,
  label,
  italic,
  underline,
  onClick,
}: {
  active: boolean;
  label: string;
  italic?: boolean;
  underline?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-base font-bold ${italic ? "italic" : ""} ${
        underline ? "underline" : ""
      } ${active ? "text-[#0072bc]" : "text-slate-700"}`}
    >
      {label}
    </button>
  );
}

function RangeLine({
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
    <label className="mt-5 block">
      <span className="mb-2 block text-xs font-medium uppercase text-slate-500">
        {t(label)}
      </span>

      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-[#0072bc]"
      />
    </label>
  );
}

function Divider() {
  return <div className="h-px w-full bg-slate-200" />;
}

function CardBox({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useLanguage();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex items-center justify-between">
        <h3 className="font-semibold text-slate-700">{t(title)}</h3>

        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-400 text-xs font-bold text-slate-700">
          ?
        </span>
      </div>

      <div className="space-y-7">{children}</div>
    </div>
  );
}

function RangeWithScale({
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
    <label className="block">
      <span className="mb-3 block text-xs font-medium uppercase text-slate-500">
        {t(label)}
      </span>

      <input
        type="range"
        value={value}
        min={0}
        max={32}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-[#0072bc]"
      />

      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>0px</span>
        <span>16px</span>
        <span>32px</span>
      </div>
    </label>
  );
}

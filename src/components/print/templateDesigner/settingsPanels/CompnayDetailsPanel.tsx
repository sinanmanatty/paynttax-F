import type { ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Building2,
  Image as ImageIcon,
  MapPin,
  QrCode,
  ReceiptText,
  Type,
  User,
} from "lucide-react";

import type { DesignerSettings } from "../designerTypes";
import {
  CardSection,
  ColorBox,
  DividerLine,
  RangeControl,
  SectionTitle,
  SelectInput,
  SubTitle,
  SwitchRow,
  UnitInput,
} from "./SettingsControls";

type Props = {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

export default function CompanyDetailsPanel({
  settings,
  updateSetting,
}: Props) {
  return (
    <div className="space-y-8">
      <section>
        <SectionTitle
          icon={<Building2 size={21} />}
          title="Company Information"
        />

        <div className="mt-5 space-y-5">
          <SwitchRow
            label="Show field labels"
            checked={settings.showCompanyFieldLabels}
            onChange={() =>
              updateSetting(
                "showCompanyFieldLabels",
                !settings.showCompanyFieldLabels,
              )
            }
          />

          {settings.showCompanyFieldLabels && (
            <p className="text-[13px] font-medium uppercase leading-6 text-slate-500">
              Labels will be displayed before each field. You can customize each
              label's text and style in the respective field settings below.
            </p>
          )}

          <ColorBox
            label="Background"
            value={settings.companyDetailsBackgroundColor}
            onChange={(value) =>
              updateSetting("companyDetailsBackgroundColor", value)
            }
          />

          <UnitInput
            label="Width"
            value={settings.companyDetailsWidth}
            onChange={(value) => updateSetting("companyDetailsWidth", value)}
          />

          <UnitInput
            label="Height"
            value={settings.companyDetailsHeight}
            onChange={(value) => updateSetting("companyDetailsHeight", value)}
          />

          <UnitInput
            label="Padding"
            value={settings.companyDetailsPadding}
            onChange={(value) => updateSetting("companyDetailsPadding", value)}
          />

          <UnitInput
            label="Border Radius"
            value={settings.companyDetailsBorderRadius}
            onChange={(value) =>
              updateSetting("companyDetailsBorderRadius", value)
            }
          />
        </div>

        <DividerLine />

        <SubTitle title="Border Settings" />
        <SwitchRow
          label="Enable Border"
          checked={settings.companyDetailsBorderEnabled}
          onChange={() =>
            updateSetting(
              "companyDetailsBorderEnabled",
              !settings.companyDetailsBorderEnabled,
            )
          }
        />

        <DividerLine />

        <SubTitle title="Table Settings" />
        <SwitchRow
          label="Enable Table Layout"
          checked={settings.companyDetailsTableLayoutEnabled}
          onChange={() =>
            updateSetting(
              "companyDetailsTableLayoutEnabled",
              !settings.companyDetailsTableLayoutEnabled,
            )
          }
        />
      </section>

      <CardSection title="Spacing">
        <RangeControl
          label="Padding"
          value={settings.companyDetailsPadding}
          min={0}
          max={32}
          onChange={(value) => updateSetting("companyDetailsPadding", value)}
        />

        <RangeControl
          label="Margin"
          value={settings.companyDetailsMargin}
          min={0}
          max={32}
          onChange={(value) => updateSetting("companyDetailsMargin", value)}
        />
      </CardSection>

      <CardSection title="Shadow">
        <SwitchRow
          label="Enable Shadow"
          checked={settings.companyDetailsShadowEnabled}
          onChange={() =>
            updateSetting(
              "companyDetailsShadowEnabled",
              !settings.companyDetailsShadowEnabled,
            )
          }
        />
      </CardSection>

      <section>
        <SectionTitle icon={<ImageIcon size={21} />} title="Logo Settings" />

        <div className="mt-5 space-y-5">
          <SwitchRow
            label="Display Company Logo"
            checked={settings.displayLogo}
            onChange={() => updateSetting("displayLogo", !settings.displayLogo)}
          />

          <SwitchRow
            label="Display Logo Within Company Details"
            checked={settings.displayLogoInsideCompanyDetails}
            onChange={() =>
              updateSetting(
                "displayLogoInsideCompanyDetails",
                !settings.displayLogoInsideCompanyDetails,
              )
            }
          />

          <RangeControl
            label="Logo Size"
            value={settings.logoSize}
            min={50}
            max={400}
            onChange={(value) => updateSetting("logoSize", value)}
          />

          <SelectInput
            label="Position"
            value={settings.logoPosition}
            options={["left", "center", "right"]}
            onChange={(value) =>
              updateSetting(
                "logoPosition",
                value as DesignerSettings["logoPosition"],
              )
            }
          />

          <SwitchRow
            label="Border Styling"
            checked={settings.logoBorderEnabled}
            onChange={() =>
              updateSetting("logoBorderEnabled", !settings.logoBorderEnabled)
            }
          />
        </div>
      </section>

      <DividerLine />

      <section>
        <SectionTitle icon={<QrCode size={21} />} title="QR Code Settings" />

        <div className="mt-5">
          <SwitchRow
            label="Show QR Code"
            checked={settings.showCompanyQrCode}
            onChange={() =>
              updateSetting("showCompanyQrCode", !settings.showCompanyQrCode)
            }
          />
        </div>
      </section>

      <TextSettingsBlock
        settings={settings}
        updateSetting={updateSetting}
        icon={<Type size={22} />}
        title="Company Name Settings"
        showLabel="Show Name"
        showValue={settings.showCompanyName}
        onShowChange={() =>
          updateSetting("showCompanyName", !settings.showCompanyName)
        }
        fontSize={settings.companyNameFontSize}
        onFontSizeChange={(value) =>
          updateSetting("companyNameFontSize", value)
        }
        style={settings.companyNameTextStyle}
        onStyleChange={(value) => updateSetting("companyNameTextStyle", value)}
        align={settings.companyNameAlignment}
        onAlignChange={(value) => updateSetting("companyNameAlignment", value)}
        color={settings.companyNameColor}
        onColorChange={(value) => updateSetting("companyNameColor", value)}
        opacity={settings.companyNameOpacity}
        onOpacityChange={(value) => updateSetting("companyNameOpacity", value)}
        letterSpacing={settings.companyNameLetterSpacing}
        onLetterSpacingChange={(value) =>
          updateSetting("companyNameLetterSpacing", value)
        }
        lineHeight={settings.companyNameLineHeight}
        onLineHeightChange={(value) =>
          updateSetting("companyNameLineHeight", value)
        }
        textCase={settings.companyNameTextCase}
        onTextCaseChange={(value) =>
          updateSetting("companyNameTextCase", value)
        }
        margin={settings.companyNameMargin}
        onMarginChange={(value) => updateSetting("companyNameMargin", value)}
        padding={settings.companyNamePadding}
        onPaddingChange={(value) => updateSetting("companyNamePadding", value)}
      />

      <TextSettingsBlock
        settings={settings}
        updateSetting={updateSetting}
        icon={<Type size={22} />}
        title="Company Local Name Settings"
        showLabel="Show LocalName"
        showValue={settings.showCompanyLocalName}
        onShowChange={() =>
          updateSetting("showCompanyLocalName", !settings.showCompanyLocalName)
        }
        fontSize={settings.companyLocalNameFontSize}
        onFontSizeChange={(value) =>
          updateSetting("companyLocalNameFontSize", value)
        }
        style={settings.companyLocalNameTextStyle}
        onStyleChange={(value) =>
          updateSetting("companyLocalNameTextStyle", value)
        }
        align={settings.companyLocalNameAlignment}
        onAlignChange={(value) =>
          updateSetting("companyLocalNameAlignment", value)
        }
        color={settings.companyLocalNameColor}
        onColorChange={(value) => updateSetting("companyLocalNameColor", value)}
        opacity={settings.companyLocalNameOpacity}
        onOpacityChange={(value) =>
          updateSetting("companyLocalNameOpacity", value)
        }
        letterSpacing={settings.companyLocalNameLetterSpacing}
        onLetterSpacingChange={(value) =>
          updateSetting("companyLocalNameLetterSpacing", value)
        }
        lineHeight={settings.companyLocalNameLineHeight}
        onLineHeightChange={(value) =>
          updateSetting("companyLocalNameLineHeight", value)
        }
      />

      <TextSettingsBlock
        settings={settings}
        updateSetting={updateSetting}
        icon={<MapPin size={22} />}
        title="Address Settings"
        showLabel="Show Address"
        showValue={settings.showCompanyAddress}
        onShowChange={() =>
          updateSetting("showCompanyAddress", !settings.showCompanyAddress)
        }
        fontSize={settings.companyAddressFontSize}
        onFontSizeChange={(value) =>
          updateSetting("companyAddressFontSize", value)
        }
        align={settings.companyAddressAlignment}
        onAlignChange={(value) =>
          updateSetting("companyAddressAlignment", value)
        }
        color={settings.companyAddressColor}
        onColorChange={(value) => updateSetting("companyAddressColor", value)}
      />

      <SmallToggleSection
        icon={<ReceiptText size={21} />}
        title="Tax ID Settings"
        label="Show TaxId"
        checked={settings.showTaxId}
        onChange={() => updateSetting("showTaxId", !settings.showTaxId)}
      />

      <SmallToggleSection
        icon={<ReceiptText size={21} />}
        title="Local Tax ID Settings"
        label="Show LocalTaxId"
        checked={settings.showLocalTaxId}
        onChange={() =>
          updateSetting("showLocalTaxId", !settings.showLocalTaxId)
        }
      />

      <SmallToggleSection
        icon={<ReceiptText size={21} />}
        title="CR No Settings"
        label="Show CrNo"
        checked={settings.showCrNo}
        onChange={() => updateSetting("showCrNo", !settings.showCrNo)}
      />

      <SmallToggleSection
        icon={<ReceiptText size={21} />}
        title="Local CR No Settings"
        label="Show LocalCrNo"
        checked={settings.showLocalCrNo}
        onChange={() => updateSetting("showLocalCrNo", !settings.showLocalCrNo)}
      />

      <SmallToggleSection
        icon={<User size={21} />}
        title="Contact Information"
        label="Show Email"
        checked={settings.showCompanyEmail}
        onChange={() =>
          updateSetting("showCompanyEmail", !settings.showCompanyEmail)
        }
      />

      <SmallToggleSection
        icon={<User size={21} />}
        title="Phone Settings"
        label="Show Phone"
        checked={settings.showCompanyPhone}
        onChange={() =>
          updateSetting("showCompanyPhone", !settings.showCompanyPhone)
        }
      />
    </div>
  );
}

function TextSettingsBlock({
  settings,
  updateSetting,
  icon,
  title,
  showLabel,
  showValue,
  onShowChange,
  fontSize,
  onFontSizeChange,
  onStyleChange,
  onAlignChange,
  color,
  onColorChange,
  opacity,
  onOpacityChange,
  letterSpacing,
  onLetterSpacingChange,
  lineHeight,
  onLineHeightChange,
  textCase,
  onTextCaseChange,
  margin,
  onMarginChange,
  padding,
  onPaddingChange,
}: {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
  icon: ReactNode;
  title: string;
  showLabel: string;
  showValue: boolean;
  onShowChange: () => void;
  fontSize: number;
  onFontSizeChange: (value: number) => void;
  style?: "normal" | "bold" | "italic";
  onStyleChange?: (value: "normal" | "bold" | "italic") => void;
  align?: "left" | "center" | "right";
  onAlignChange?: (value: "left" | "center" | "right") => void;
  color?: string;
  onColorChange?: (value: string) => void;
  opacity?: number;
  onOpacityChange?: (value: number) => void;
  letterSpacing?: number;
  onLetterSpacingChange?: (value: number) => void;
  lineHeight?: number;
  onLineHeightChange?: (value: number) => void;
  textCase?: "none" | "uppercase" | "lowercase" | "capitalize";
  onTextCaseChange?: (
    value: "none" | "uppercase" | "lowercase" | "capitalize",
  ) => void;
  margin?: number;
  onMarginChange?: (value: number) => void;
  padding?: number;
  onPaddingChange?: (value: number) => void;
}) {
  return (
    <section>
      <DividerLine />

      <SectionTitle icon={icon} title={title} />

      <div className="mt-5 rounded-xl bg-slate-50 p-5">
        <SwitchRow
          label={showLabel}
          checked={showValue}
          onChange={onShowChange}
        />

        <h4 className="mb-3 mt-7 text-sm font-bold text-slate-900">
          Typography
        </h4>

        <div className="grid grid-cols-2 gap-4">
          <SelectInput
            label="Font Family"
            value={settings.fontFamily?.toLowerCase() ?? "arial"}
            options={["arial", "roboto", "inter"]}
            onChange={(value) =>
              updateSetting(
                "fontFamily",
                (value.charAt(0).toUpperCase() +
                  value.slice(1)) as DesignerSettings["fontFamily"],
              )
            }
          />

          <UnitInput
            label="Font Size"
            value={fontSize}
            onChange={onFontSizeChange}
          />
        </div>

        <h4 className="mb-3 mt-7 text-sm font-bold text-slate-900">
          Text Style
        </h4>

        <div className="flex gap-5 text-xl font-bold text-slate-700">
          <button type="button" onClick={() => onStyleChange?.("bold")}>
            B
          </button>

          <button
            type="button"
            onClick={() => onStyleChange?.("italic")}
            className="italic"
          >
            I
          </button>

          <button type="button" className="underline">
            U
          </button>
        </div>

        <h4 className="mb-3 mt-7 text-sm font-bold text-slate-900">
          Alignment
        </h4>

        <div className="flex gap-4">
          <button type="button" onClick={() => onAlignChange?.("left")}>
            <AlignLeft />
          </button>

          <button type="button" onClick={() => onAlignChange?.("center")}>
            <AlignCenter />
          </button>

          <button type="button" onClick={() => onAlignChange?.("right")}>
            <AlignRight />
          </button>
        </div>

        {color && onColorChange && (
          <>
            <h4 className="mb-3 mt-7 text-sm font-bold text-slate-900">
              Color & Opacity
            </h4>
            <ColorBox label="" value={color} onChange={onColorChange} />
          </>
        )}

        {onOpacityChange && (
          <RangeControl
            label="Opacity"
            value={opacity ?? 100}
            min={0}
            max={100}
            onChange={onOpacityChange}
          />
        )}

        {onLetterSpacingChange && (
          <RangeControl
            label="Letter Spacing"
            value={letterSpacing ?? 0}
            min={0}
            max={20}
            onChange={onLetterSpacingChange}
          />
        )}

        {onLineHeightChange && (
          <RangeControl
            label="Line Height"
            value={lineHeight ?? 1}
            min={1}
            max={3}
            step={0.1}
            onChange={onLineHeightChange}
          />
        )}

        {textCase && onTextCaseChange && (
          <>
            <h4 className="mb-3 mt-7 text-sm font-bold text-slate-900">
              Advanced
            </h4>

            <SelectInput
              label="Text Case"
              value={textCase}
              options={["none", "uppercase", "lowercase", "capitalize"]}
              onChange={(value) =>
                onTextCaseChange(
                  value as "none" | "uppercase" | "lowercase" | "capitalize",
                )
              }
            />
          </>
        )}

        <div className="mt-4 grid grid-cols-2 gap-4">
          {onMarginChange && (
            <UnitInput
              label="Margin"
              value={margin ?? 0}
              onChange={onMarginChange}
            />
          )}

          {onPaddingChange && (
            <UnitInput
              label="Padding"
              value={padding ?? 0}
              onChange={onPaddingChange}
            />
          )}
        </div>
      </div>
    </section>
  );
}

function SmallToggleSection({
  icon,
  title,
  label,
  checked,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <section>
      <DividerLine />

      <SectionTitle icon={icon} title={title} />

      <div className="mt-5 rounded-xl bg-slate-50 p-5">
        <SwitchRow label={label} checked={checked} onChange={onChange} />
      </div>
    </section>
  );
}

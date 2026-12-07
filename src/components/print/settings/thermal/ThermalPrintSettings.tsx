import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import CompactSettingToggle from "../cards/CompactSettingToggle";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import SettingsField from "../cards/SettingsField";

// Every control below is wired straight to PrintSettingsContext and reads
// back from it — no local label-keyed toggle state, no writes to the dead
// thermal_settings.thermal_panel blob. Persistence goes through the
// context's own debounced save (regular_settings.global_settings), the
// same path ThermalReceiptPreview.tsx / PrintPopupForm.tsx already read
// from. See print_settings_final_verification.md for the audit that
// identified which fields are real vs. dead.
//
// Grouped into 6 category cards (Receipt Setup, Header, Customer, Item
// Columns, Payment & Totals, Footer) instead of one outer card per field.
// Default-mode status is shown by the PrintModeCard in the workspace
// header, not repeated here.
const RECEIPT_WIDTHS = ["58mm", "80mm"] as const;
const FONT_SIZES = ["small", "normal", "large"] as const;

const selectClass =
  "h-9 w-[160px] rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";
const inputClass =
  "h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

/** The logo travels with the print settings, so it is shrunk to receipt size
 *  (at most 384 x 160 px) before saving. */
function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 384 / image.width, 160 / image.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!context) return reject(new Error("canvas unavailable"));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("not an image"));
    };
    image.src = url;
  });
}

export default function ThermalPrintSettings({
  search = "",
}: {
  search?: string;
}) {
  const navigate = useNavigate();
  const { settings, updateSetting } = usePrintSettings();
  const query = search.trim().toLowerCase();
  const matches = (label: string) =>
    !query || label.toLowerCase().includes(query);
  const cardMatches = (...labels: string[]) =>
    !query || labels.some((label) => label.toLowerCase().includes(query));

  const showReceiptSetup = cardMatches(
    "Receipt Setup",
    "Receipt Width",
    "Font Size",
    "Thermal Template",
  );
  const showHeader = cardMatches(
    "Header",
    "Show Header",
    "Show Logo",
    "Header Text",
  );
  const showCustomer = cardMatches(
    "Customer",
    "Show Customer",
    "Show Customer Phone",
  );
  const showItemColumns = cardMatches(
    "Item Columns",
    "Quantity",
    "Rate",
    "Discount",
    "Description",
    "Show Item Description",
    "Show Quantity",
    "Show Rate",
    "Show Discount",
  );
  const showPayment = cardMatches(
    "Payment",
    "Totals",
    "Show Tax",
    "Show Paymode",
    "Show QR Code",
  );
  const showFooter = cardMatches("Footer", "Show Footer", "Footer Text");

  const noMatches =
    !showReceiptSetup &&
    !showHeader &&
    !showCustomer &&
    !showItemColumns &&
    !showPayment &&
    !showFooter;

  if (noMatches) {
    return (
      <p className="text-[13px] text-slate-400">
        No print settings match "{search}".
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {showReceiptSetup && (
        <PrintSettingsCard title="Receipt Setup">
          {matches("Receipt Width") && (
            <SettingsField label="Receipt Width">
              <select
                value={settings.thermalReceiptWidth}
                onChange={(event) =>
                  updateSetting(
                    "thermalReceiptWidth",
                    event.target.value as typeof settings.thermalReceiptWidth,
                  )
                }
                className={selectClass}
              >
                {RECEIPT_WIDTHS.map((width) => (
                  <option key={width} value={width}>
                    {width}
                  </option>
                ))}
              </select>
            </SettingsField>
          )}

          {matches("Font Size") && (
            <SettingsField label="Font Size">
              <select
                value={settings.thermalFontSize}
                onChange={(event) =>
                  updateSetting(
                    "thermalFontSize",
                    event.target.value as typeof settings.thermalFontSize,
                  )
                }
                className={selectClass}
              >
                {FONT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size.charAt(0).toUpperCase() + size.slice(1)}
                  </option>
                ))}
              </select>
            </SettingsField>
          )}

          {matches("Thermal Template") && (
            <SettingsField label="Thermal Template">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    navigate("/settings/print/thermal-templates")
                  }
                  className="text-[13px] font-semibold text-[#0073c8]"
                >
                  Select
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/settings/print/thermal-designer")}
                  className="h-9 rounded-lg border border-[#0073c8] px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50"
                >
                  Open Designer
                </button>
              </div>
            </SettingsField>
          )}
        </PrintSettingsCard>
      )}

      {showHeader && (
        <PrintSettingsCard title="Header">
          {matches("Show Header") && (
            <SettingsField
              label="Show Header"
              checked={!settings.hideThermalHeader}
              onToggle={() =>
                updateSetting(
                  "hideThermalHeader",
                  !settings.hideThermalHeader,
                )
              }
            />
          )}

          {!settings.hideThermalHeader && matches("Show Logo") && (
            <SettingsField
              label="Show Logo"
              checked={settings.thermalShowLogo}
              onToggle={() =>
                updateSetting("thermalShowLogo", !settings.thermalShowLogo)
              }
            />
          )}

          {!settings.hideThermalHeader && settings.thermalShowLogo && matches("Logo Image") && (
            <SettingsField label="Logo Image">
              <div className="flex flex-wrap items-center gap-2">
                {settings.thermalLogo && (
                  <img src={settings.thermalLogo} alt="" className="max-h-12 max-w-[120px] border border-gray-200" />
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  aria-label="Upload logo"
                  className="text-[12px]"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void resizeLogo(file).then((logo) => updateSetting("thermalLogo", logo)).catch(() => {});
                  }}
                />
                {settings.thermalLogo && (
                  <button type="button" className="text-[12px] text-red-600" onClick={() => updateSetting("thermalLogo", "")}>
                    Remove
                  </button>
                )}
              </div>
            </SettingsField>
          )}

          {!settings.hideThermalHeader && matches("Extra Header Lines") && (
            <SettingsField label="Extra Header Lines">
              <textarea
                rows={2}
                aria-label="Extra Header Lines"
                placeholder={"FSSAI No: ...\nState Code: 32"}
                value={settings.thermalHeaderLines}
                onChange={(event) => updateSetting("thermalHeaderLines", event.target.value)}
                className={`${inputClass} h-auto py-2`}
              />
            </SettingsField>
          )}

          {!settings.hideThermalHeader && matches("Header Text") && (
            <SettingsField label="Header Text">
              <input
                type="text"
                value={settings.thermalHeaderText}
                onChange={(event) =>
                  updateSetting("thermalHeaderText", event.target.value)
                }
                className={inputClass}
              />
            </SettingsField>
          )}
        </PrintSettingsCard>
      )}

      {showCustomer && (
        <PrintSettingsCard title="Customer">
          {matches("Show Customer") && (
            <SettingsField
              label="Show Customer"
              checked={settings.thermalShowCustomer}
              onToggle={() =>
                updateSetting(
                  "thermalShowCustomer",
                  !settings.thermalShowCustomer,
                )
              }
            />
          )}

          {matches("Show Customer Phone") && (
            <SettingsField
              label="Show Customer Phone"
              checked={settings.thermalShowCustomerPhone}
              onToggle={() =>
                updateSetting(
                  "thermalShowCustomerPhone",
                  !settings.thermalShowCustomerPhone,
                )
              }
            />
          )}
        </PrintSettingsCard>
      )}

      {showItemColumns && (
        <PrintSettingsCard title="Item Columns" divided={false}>
          <div className="grid grid-cols-2 gap-x-4">
            {matches("Show Quantity") && (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[13px] font-medium text-slate-700">
                  Quantity
                </span>
                <CompactSettingToggle
                  checked={settings.thermalShowQty}
                  onChange={() =>
                    updateSetting("thermalShowQty", !settings.thermalShowQty)
                  }
                />
              </div>
            )}

            {matches("Show Rate") && (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[13px] font-medium text-slate-700">
                  Rate
                </span>
                <CompactSettingToggle
                  checked={settings.thermalShowRate}
                  onChange={() =>
                    updateSetting(
                      "thermalShowRate",
                      !settings.thermalShowRate,
                    )
                  }
                />
              </div>
            )}

            {matches("Show Discount") && (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[13px] font-medium text-slate-700">
                  Discount
                </span>
                <CompactSettingToggle
                  checked={settings.thermalShowDiscount}
                  onChange={() =>
                    updateSetting(
                      "thermalShowDiscount",
                      !settings.thermalShowDiscount,
                    )
                  }
                />
              </div>
            )}

            {matches("Show Item Description") && (
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[13px] font-medium text-slate-700">
                  Description
                </span>
                <CompactSettingToggle
                  checked={settings.thermalShowItemDescription}
                  onChange={() =>
                    updateSetting(
                      "thermalShowItemDescription",
                      !settings.thermalShowItemDescription,
                    )
                  }
                />
              </div>
            )}
          </div>
        </PrintSettingsCard>
      )}

      {showPayment && (
        <PrintSettingsCard title="Payment &amp; Totals">
          {matches("Show Tax") && (
            <SettingsField
              label="Show Tax"
              checked={settings.thermalShowTax}
              onToggle={() =>
                updateSetting("thermalShowTax", !settings.thermalShowTax)
              }
            />
          )}

          {matches("Show Paymode") && (
            <SettingsField
              label="Show Paymode"
              checked={settings.thermalShowPaymode}
              onToggle={() =>
                updateSetting(
                  "thermalShowPaymode",
                  !settings.thermalShowPaymode,
                )
              }
            />
          )}

          {matches("Show QR Code") && (
            <SettingsField
              label="Show QR Code"
              checked={settings.thermalShowQrCode}
              onToggle={() =>
                updateSetting(
                  "thermalShowQrCode",
                  !settings.thermalShowQrCode,
                )
              }
            />
          )}
        </PrintSettingsCard>
      )}

      {showFooter && (
        <PrintSettingsCard title="Footer">
          {matches("Show Footer") && (
            <SettingsField
              label="Show Footer"
              checked={!settings.hideThermalFooter}
              onToggle={() =>
                updateSetting(
                  "hideThermalFooter",
                  !settings.hideThermalFooter,
                )
              }
            />
          )}

          {!settings.hideThermalFooter && matches("Footer Text") && (
            <SettingsField label="Footer Text">
              <input
                type="text"
                value={settings.thermalFooterText}
                onChange={(event) =>
                  updateSetting("thermalFooterText", event.target.value)
                }
                className={inputClass}
              />
            </SettingsField>
          )}
        </PrintSettingsCard>
      )}
    </div>
  );
}

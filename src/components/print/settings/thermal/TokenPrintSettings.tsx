// Print Settings > Laundry Receipt and Bag Copy: the laundry printer for the customer order receipt, the store /
// bag copy and the payment receipt. Saved through PrintSettingsContext (global_settings, per tenant) like every
// thermal field. Only model / paper combinations from tokenPrintProfiles are offered; the backend applies the
// same normalisation before it sends the settings with a print payload. Layouts are picked in Select Laundry
// Template (/settings/print/laundry-templates) and built in the Laundry Print Studio (/settings/print/laundry-designer).
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import {
  buildOrderReceiptHtml,
  buildPaymentReceiptHtml,
  buildTokenSlipHtml,
  printHtmlDocument,
  slipCss,
} from "../../../../utils/laundryPrint";
import { PRESETS, SAMPLE_PAYMENT, samplePayload, type SlipKind } from "../../../../utils/laundryPrintSample";
import {
  MIN_PRINTABLE_MM,
  TOKEN_PRINTER_MODELS,
  papersFor,
  resolveTokenPrint,
  type TokenFontSize,
  type TokenPaperWidth,
  type TokenPrinterModel,
} from "../../../../utils/tokenPrintProfiles";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import SettingsField from "../cards/SettingsField";

const selectClass =
  "h-9 w-[220px] rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";
const inputClass =
  "h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

type PreviewKind = "receipt" | "bag" | "payment";

export default function TokenPrintSettings({ search = "" }: { search?: string }) {
  const navigate = useNavigate();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const query = search.trim().toLowerCase();
  const visible =
    !query ||
    ["token print", "token printer", "token paper", "printable width", "laundry", "receipt", "bag copy", "template", "designer", "compact"].some(
      (label) => label.includes(query),
    );

  const cfg = useMemo(() => resolveTokenPrint(settings), [settings]);
  const papers = papersFor(cfg.model);
  const maxMm = papers[cfg.paper]?.printableMm ?? cfg.printable_mm;
  const companyName = settings.thermalHeaderText || "Your Laundry";

  if (!visible) return null;

  const setModel = (model: TokenPrinterModel) => {
    updateSetting("tokenPrinterModel", model);
    const first = Object.keys(papersFor(model))[0] as TokenPaperWidth;
    if (model !== "same" && !papersFor(model)[settings.tokenPaperWidth]) updateSetting("tokenPaperWidth", first);
    updateSetting("tokenPrintableWidthMm", null);
  };

  const htmlFor = (kind: PreviewKind) => {
    const payload = samplePayload(cfg, companyName);
    if (kind === "receipt") return buildOrderReceiptHtml(payload);
    if (kind === "bag") return buildTokenSlipHtml(payload);
    return buildPaymentReceiptHtml(payload, SAMPLE_PAYMENT);
  };

  const testPrint = (kind: PreviewKind) => {
    void printHtmlDocument(htmlFor(kind), cfg.printable_mm, slipCss(cfg));
  };

  // Name of the layout in use for a slip: a preset, or the shop's own template.
  const layoutName = (slip: SlipKind) => {
    const layout = slip === "receipt" ? cfg.receipt_layout : cfg.token_layout;
    if (layout === "custom") return slip === "receipt" ? cfg.receipt_template_name : cfg.token_template_name;
    return PRESETS[slip].find((p) => p.value === layout)?.label ?? "Standard";
  };
  const openDesigner = (slip: SlipKind) => {
    const layout = slip === "receipt" ? cfg.receipt_layout : cfg.token_layout;
    const templateId = slip === "receipt" ? settings.receiptTemplateId : settings.tokenTemplateId;
    navigate(layout === "custom" && templateId
      ? `/settings/print/laundry-designer?id=${encodeURIComponent(templateId)}`
      : `/settings/print/laundry-designer?slip=${slip}&from=${layout}`);
  };

  const templateRow = (slip: SlipKind, label: string) => (
    <SettingsField label={label}>
      <div className="flex items-center gap-3">
        <span className="max-w-[180px] truncate text-[13px] font-semibold text-slate-700" title={layoutName(slip)}>{layoutName(slip)}</span>
        <button type="button" onClick={() => navigate(`/settings/print/laundry-templates?slip=${slip}`)}
          className="text-[13px] font-semibold text-[#0073c8] hover:underline">
          Select
        </button>
        <button type="button" onClick={() => openDesigner(slip)}
          className="h-9 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
          Open Designer
        </button>
      </div>
    </SettingsField>
  );

  return (
    <section className="mt-2 rounded-xl border-2 border-[#0073c8]/30 bg-blue-50/30 p-4" aria-label="Laundry receipt and bag copy settings">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Laundry Receipt and Bag Copy</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Printer and layouts for the customer order receipt, the store / bag copy and the payment receipt.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={() => testPrint("receipt")}
            className="h-9 rounded-lg bg-[#0073c8] px-3 text-[13px] font-semibold text-white hover:bg-[#005fa6]">
            Test print receipt
          </button>
          <button type="button" onClick={() => testPrint("bag")}
            className="h-9 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
            Test print bag copy
          </button>
          <button type="button" onClick={() => testPrint("payment")}
            className="h-9 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
            Test print payment receipt
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PrintSettingsCard title="Templates">
          {templateRow("receipt", "Customer receipt")}
          {templateRow("bag", "Bag copy")}
          <SettingsField label="Bag copies">
            <select
              aria-label="Bag copies"
              value={settings.tokenCopies}
              disabled={!settingsReady}
              onChange={(event) => updateSetting("tokenCopies", event.target.value as "1" | "2")}
              className={selectClass}
            >
              <option value="1">1 bag copy</option>
              <option value="2">2 bag copies</option>
            </select>
          </SettingsField>
          <SettingsField label="Time format">
            <select
              aria-label="Time format"
              value={settings.timeFormat === "24h" ? "24h" : "12h"}
              disabled={!settingsReady}
              onChange={(event) => updateSetting("timeFormat", event.target.value as "12h" | "24h")}
              className={selectClass}
            >
              <option value="12h">12-hour (1:24 PM)</option>
              <option value="24h">24-hour (13:24)</option>
            </select>
          </SettingsField>
          <SettingsField
            label="Barcode on receipts (scan at pickup)"
            checked={cfg.show_barcode}
            onToggle={() => updateSetting("receiptShowBarcode", !cfg.show_barcode)}
          />
          <SettingsField
            label="Terms and conditions on the standard receipt"
            checked={cfg.show_terms}
            onToggle={() => updateSetting("receiptShowTerms", !cfg.show_terms)}
          />
          <SettingsField
            label="Clothes list on the bag copy"
            checked={settings.tokenShowItems !== false}
            onToggle={() => updateSetting("tokenShowItems", settings.tokenShowItems === false)}
          />
          <SettingsField
            label="Customer mobile number"
            checked={settings.tokenShowMobile !== false}
            onToggle={() => updateSetting("tokenShowMobile", settings.tokenShowMobile === false)}
          />
          <div className="py-1 text-[12px] text-slate-500">
            The terms text, mobile masking and shop details come from Laundry Settings and the company profile.
            {cfg.receipt_layout === "custom" ? " With your own receipt layout, the barcode and terms are shown or hidden in the designer." : ""}
          </div>
        </PrintSettingsCard>

        <PrintSettingsCard title="Printer and paper">
          <SettingsField label="Printer model">
            <select
              aria-label="Token printer model"
              value={cfg.model}
              disabled={!settingsReady}
              onChange={(event) => setModel(event.target.value as TokenPrinterModel)}
              className={selectClass}
            >
              {TOKEN_PRINTER_MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </SettingsField>
          <SettingsField label="Paper size">
            <select
              aria-label="Token paper size"
              value={cfg.paper}
              disabled={!settingsReady || cfg.model === "same"}
              onChange={(event) => {
                updateSetting("tokenPaperWidth", event.target.value as TokenPaperWidth);
                updateSetting("tokenPrintableWidthMm", null);
              }}
              className={selectClass}
            >
              {(Object.keys(papers) as TokenPaperWidth[]).map((paper) => (
                <option key={paper} value={paper}>
                  {paper}
                </option>
              ))}
            </select>
          </SettingsField>
          <SettingsField label={`Print width in mm (${MIN_PRINTABLE_MM}-${maxMm})`}>
            <input
              aria-label="Token printable width"
              type="number"
              step="0.5"
              min={MIN_PRINTABLE_MM}
              max={maxMm}
              value={settings.tokenPrintableWidthMm ?? cfg.printable_mm}
              disabled={!settingsReady}
              onChange={(event) => {
                const value = event.target.value === "" ? null : Number(event.target.value);
                updateSetting("tokenPrintableWidthMm", value);
              }}
              className={`${inputClass} w-[100px]`}
            />
          </SettingsField>
          <div className="py-1 text-[12px] text-slate-500">
            Prints {cfg.printable_mm} mm wide on {cfg.paper} paper ({cfg.columns} characters per line with QZ Tray).
            {settings.tokenPrintableWidthMm != null && Number(settings.tokenPrintableWidthMm) !== cfg.printable_mm
              ? ` Entered width is outside this paper's range; ${cfg.printable_mm} mm is used.`
              : ""}
          </div>
          <SettingsField label="Font size (browser print)">
            <select
              aria-label="Token font size"
              value={cfg.font_size}
              disabled={!settingsReady}
              onChange={(event) => updateSetting("tokenFontSize", event.target.value as TokenFontSize)}
              className={selectClass}
            >
              <option value="small">Small</option>
              <option value="normal">Normal</option>
              <option value="large">Large</option>
            </select>
          </SettingsField>
        </PrintSettingsCard>
      </div>

    </section>
  );
}

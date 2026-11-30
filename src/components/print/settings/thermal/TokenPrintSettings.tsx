// Print Settings > Thermal Print > Token Print: the laundry customer token / payment-slip printer.
// Saved through PrintSettingsContext (global_settings, per tenant) like every thermal field.
// Only model / paper combinations from tokenPrintProfiles are offered; the backend applies the
// same normalisation before it sends the settings with a print payload.
import { useMemo } from "react";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import {
  buildPaymentReceiptHtml,
  buildTokenSlipHtml,
  printHtmlDocument,
  slipCss,
} from "../../../../utils/laundryPrint";
import {
  DEFAULT_TOKEN_FOOTER,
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

const SAMPLE_RECEIPT = {
  token: "007",
  token_date: "2026-11-30",
  tokens: [],
  order_no: "LO-0042",
  invoice_no: "INV-0042",
  customer_name: "Sample Customer",
  customer_mobile: "+91 98XXXXX210",
  received_at: "2026-11-30T10:15",
  promised_at: "2026-12-02T18:00",
  pieces_total: 5,
  is_express: false,
  grand_total: 450,
  lines: [
    { description: "Shirt - Wash & Iron", pricing_basis: "per_unit", qty: 3, piece_count: 3 },
    { description: "Saree - Dry Clean", pricing_basis: "per_unit", qty: 1, piece_count: 1 },
    { description: "Blanket - Wash", pricing_basis: "per_unit", qty: 1, piece_count: 1 },
  ],
};

const SAMPLE_PAYMENT = {
  kind: "receipt",
  receipt_no: "RCP-0101",
  ref_id: 101,
  method: "CASH",
  amount: 200,
  at_local: "2026-11-30T10:16",
  previously_paid: 100,
  balance_after: 150,
  cancelled: false,
};

export default function TokenPrintSettings({ search = "" }: { search?: string }) {
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const query = search.trim().toLowerCase();
  const visible =
    !query ||
    ["token print", "token printer", "token paper", "printable width", "token copies", "laundry"].some((label) =>
      label.includes(query),
    );

  const cfg = useMemo(() => resolveTokenPrint(settings), [settings]);
  const papers = papersFor(cfg.model);
  const maxMm = papers[cfg.paper]?.printableMm ?? cfg.printable_mm;
  const companyName = settings.thermalHeaderText || "Your Laundry";
  const samplePayload = useMemo(
    () => ({ receipt: SAMPLE_RECEIPT, print: { token: cfg, company: { name: companyName, phone: "0484 2345678" } } }),
    [cfg, companyName],
  );

  if (!visible) return null;

  const setModel = (model: TokenPrinterModel) => {
    updateSetting("tokenPrinterModel", model);
    const first = Object.keys(papersFor(model))[0] as TokenPaperWidth;
    if (model !== "same" && !papersFor(model)[settings.tokenPaperWidth]) updateSetting("tokenPaperWidth", first);
    updateSetting("tokenPrintableWidthMm", null);
  };

  const testPrint = (kind: "token" | "payment") => {
    const html = kind === "token" ? buildTokenSlipHtml(samplePayload) : buildPaymentReceiptHtml(samplePayload, SAMPLE_PAYMENT);
    void printHtmlDocument(html, cfg.printable_mm, slipCss(cfg));
  };

  // Screen preview at true paper scale (96 CSS px per inch).
  const previewWidthPx = Math.round((cfg.printable_mm / 25.4) * 96);

  return (
    <section className="mt-8 rounded-xl border-2 border-[#0073c8]/30 bg-blue-50/30 p-4" aria-label="Token Print settings">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Token Print (Laundry)</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Printer for the customer token and the payment receipt. Separate from the Thermal Print settings above,
            which stay as they are.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => testPrint("token")}
            className="h-9 rounded-lg bg-[#0073c8] px-3 text-[13px] font-semibold text-white hover:bg-[#005fa6]">
            Test print token
          </button>
          <button type="button" onClick={() => testPrint("payment")}
            className="h-9 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
            Test print payment receipt
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
          <SettingsField label="Copies">
            <select
              aria-label="Token copies"
              value={settings.tokenCopies}
              disabled={!settingsReady}
              onChange={(event) => updateSetting("tokenCopies", event.target.value as "1" | "2")}
              className={selectClass}
            >
              <option value="1">Customer copy only</option>
              <option value="2">Customer + shop copy</option>
            </select>
          </SettingsField>
          <SettingsField label="Font size">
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

        <PrintSettingsCard title="What the token shows">
          <SettingsField
            label="Clothes list (names only, no prices)"
            checked={settings.tokenShowItems !== false}
            onToggle={() => updateSetting("tokenShowItems", settings.tokenShowItems === false)}
          />
          <SettingsField
            label="Customer mobile number"
            checked={settings.tokenShowMobile !== false}
            onToggle={() => updateSetting("tokenShowMobile", settings.tokenShowMobile === false)}
          />
          <SettingsField label="Message at the bottom">
            <input
              aria-label="Token footer note"
              type="text"
              maxLength={160}
              value={settings.tokenFooterText ?? DEFAULT_TOKEN_FOOTER}
              disabled={!settingsReady}
              onChange={(event) => updateSetting("tokenFooterText", event.target.value)}
              className={`${inputClass} w-[260px]`}
            />
          </SettingsField>
        </PrintSettingsCard>
      </div>

      <h3 className="mb-1 mt-4 text-[13px] font-semibold text-slate-700">Preview (actual paper width)</h3>
      <div className="flex flex-wrap items-start gap-6" data-testid="token-print-preview">
        {[
          ["Customer token", buildTokenSlipHtml(samplePayload)],
          ["Payment receipt", buildPaymentReceiptHtml(samplePayload, SAMPLE_PAYMENT)],
        ].map(([label, html]) => (
          <div key={label}>
            <div className="mb-1 text-[12px] font-semibold text-slate-500">{label}</div>
            <div
              className="token-preview border border-dashed border-slate-300 bg-white px-[1.5mm] font-bold text-black"
              style={{ width: previewWidthPx, fontFamily: "Arial, Helvetica, sans-serif", boxSizing: "border-box" }}
            >
              <style>{slipCss(cfg).replace(/\.slip/g, ".token-preview .slip")}</style>
              <div dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

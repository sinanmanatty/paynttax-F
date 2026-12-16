// Print Settings > Kitchen Ticket: the kitchen ticket (KOT) printer, kept apart from the customer bill for restaurants and cafes. Saved through
// PrintSettingsContext (global_settings, per tenant) like the other thermal fields. Same printer models and paper
// rules as the laundry slips; the ticket prints one slip per kitchen station.
import { useMemo } from "react";
import { useCompanyName, withCompanyName } from "../../../../hooks/useCompanyName";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import { buildKotTicketsHtml, kotCss, printKotTicket } from "../../../../utils/kotPrint";
import { kotLayoutName } from "../../../../utils/kotLayout";
import { resolveKotPrint } from "../../../../utils/kotPrintProfile";
import { SAMPLE_KOT, SAMPLE_KOT_STATIONS } from "../../../../utils/kotPrintSample";
import {
  MIN_PRINTABLE_MM,
  TOKEN_PRINTER_MODELS,
  papersFor,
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

const SEARCH_TERMS = ["kot", "kitchen", "kitchen ticket", "kitchen order ticket", "station", "printer", "paper", "printable width", "copies", "font"];

export default function KotPrintSettings({ search = "" }: { search?: string }) {
  const navigate = useNavigate();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const query = search.trim().toLowerCase();
  const visible = !query || SEARCH_TERMS.some((label) => label.includes(query));

  const companyName = useCompanyName();
  const cfg = useMemo(() => withCompanyName(resolveKotPrint(settings), companyName), [settings, companyName]);
  const previewHtml = useMemo(() => buildKotTicketsHtml(SAMPLE_KOT, cfg, SAMPLE_KOT_STATIONS), [cfg]);
  const papers = papersFor(cfg.model);
  const maxMm = papers[cfg.paper]?.printableMm ?? cfg.printable_mm;

  if (!visible) return null;

  const setModel = (model: TokenPrinterModel) => {
    updateSetting("kotPrinterModel", model);
    const first = Object.keys(papersFor(model))[0] as TokenPaperWidth;
    if (model !== "same" && !papersFor(model)[settings.kotPaperWidth]) updateSetting("kotPaperWidth", first);
    updateSetting("kotPrintableWidthMm", null);
  };

  const toggle = (label: string, key: "kotShowOrderType" | "kotShowCustomer" | "kotShowWaiter" | "kotShowNotes" | "kotShowPrintedAt", on: boolean) => (
    <SettingsField label={label} checked={on} onToggle={() => updateSetting(key, !on)} />
  );

  return (
    <section className="mt-2 rounded-xl border-2 border-[#0073c8]/30 bg-blue-50/30 p-4" aria-label="Kitchen ticket settings">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Kitchen Ticket (KOT)</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            The slip the kitchen cooks from. It is separate from the customer bill. An order with items for more than
            one kitchen station prints one ticket per station, with the same KOT number.
          </p>
        </div>
        <button type="button" onClick={() => printKotTicket(SAMPLE_KOT, cfg, SAMPLE_KOT_STATIONS)}
          className="h-9 shrink-0 rounded-lg bg-[#0073c8] px-3 text-[13px] font-semibold text-white hover:bg-[#005fa6]">
          Test print kitchen ticket
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <PrintSettingsCard title="Ticket layout">
            <SettingsField label="Layout">
              <div className="flex flex-wrap items-center gap-3">
                <span className="max-w-[200px] truncate text-[13px] font-semibold text-slate-700" title={kotLayoutName(settings)}>{kotLayoutName(settings)}</span>
                <button type="button" onClick={() => navigate("/settings/print/kot-templates")} className="text-[13px] font-semibold text-[#0073c8] hover:underline">
                  Select
                </button>
                <button type="button" onClick={() => navigate("/settings/print/kot-designer")}
                  className="h-8 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
                  Open Designer
                </button>
              </div>
            </SettingsField>
            <div className="py-1 text-[12px] text-slate-500">
              The kitchen ticket prints with this layout. The switches below still hide their lines.
            </div>
          </PrintSettingsCard>

          <PrintSettingsCard title="Ticket content">
            <SettingsField label="Ticket title">
              <input aria-label="KOT title" type="text" maxLength={40} value={settings.kotTitle ?? ""} placeholder="KITCHEN ORDER TICKET"
                disabled={!settingsReady} onChange={(event) => updateSetting("kotTitle", event.target.value)} className={`${inputClass} w-[220px]`} />
            </SettingsField>
            {toggle("Order type (Dine In, Takeaway...)", "kotShowOrderType", cfg.show_order_type)}
            {toggle("Customer name", "kotShowCustomer", cfg.show_customer)}
            {toggle("Waiter name", "kotShowWaiter", cfg.show_waiter)}
            {toggle("Item and order notes", "kotShowNotes", cfg.show_notes)}
            {toggle("Printed-at time", "kotShowPrintedAt", cfg.show_printed_at)}
            <SettingsField label="Footer line (optional)">
              <input aria-label="KOT footer" type="text" maxLength={160} value={settings.kotFooterText ?? ""} disabled={!settingsReady}
                onChange={(event) => updateSetting("kotFooterText", event.target.value)} className={`${inputClass} w-[220px]`} />
            </SettingsField>
            <div className="py-1 text-[12px] text-slate-500">
              KOT number, table, station and items always print. The header shows the company name from the thermal receipt settings.
            </div>
          </PrintSettingsCard>

          <PrintSettingsCard title="Printer and paper">
            <SettingsField label="Printer model">
              <select aria-label="KOT printer model" value={cfg.model} disabled={!settingsReady}
                onChange={(event) => setModel(event.target.value as TokenPrinterModel)} className={selectClass}>
                {TOKEN_PRINTER_MODELS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </SettingsField>
            <SettingsField label="Paper size">
              <select aria-label="KOT paper size" value={cfg.paper} disabled={!settingsReady || cfg.model === "same"}
                onChange={(event) => {
                  updateSetting("kotPaperWidth", event.target.value as TokenPaperWidth);
                  updateSetting("kotPrintableWidthMm", null);
                }} className={selectClass}>
                {(Object.keys(papers) as TokenPaperWidth[]).map((paper) => (
                  <option key={paper} value={paper}>{paper}</option>
                ))}
              </select>
            </SettingsField>
            <SettingsField label={`Print width in mm (${MIN_PRINTABLE_MM}-${maxMm})`}>
              <input aria-label="KOT printable width" type="number" step="0.5" min={MIN_PRINTABLE_MM} max={maxMm}
                value={settings.kotPrintableWidthMm ?? cfg.printable_mm} disabled={!settingsReady}
                onChange={(event) => updateSetting("kotPrintableWidthMm", event.target.value === "" ? null : Number(event.target.value))}
                className={`${inputClass} w-[100px]`} />
            </SettingsField>
            <div className="py-1 text-[12px] text-slate-500">
              Prints {cfg.printable_mm} mm wide on {cfg.paper} paper.
              {settings.kotPrintableWidthMm != null && Number(settings.kotPrintableWidthMm) !== cfg.printable_mm
                ? ` Entered width is outside this paper's range; ${cfg.printable_mm} mm is used.`
                : ""}
            </div>
            <SettingsField label="Font size (browser print)">
              <select aria-label="KOT font size" value={cfg.font_size} disabled={!settingsReady}
                onChange={(event) => updateSetting("kotFontSize", event.target.value as TokenFontSize)} className={selectClass}>
                <option value="small">Small</option>
                <option value="normal">Normal</option>
                <option value="large">Large</option>
              </select>
            </SettingsField>
            <SettingsField label="Copies of each ticket">
              <select aria-label="KOT copies" value={String(cfg.copies)} disabled={!settingsReady}
                onChange={(event) => updateSetting("kotCopies", event.target.value as "1" | "2" | "3")} className={selectClass}>
                <option value="1">1 copy</option>
                <option value="2">2 copies</option>
                <option value="3">3 copies</option>
              </select>
            </SettingsField>
          </PrintSettingsCard>
        </div>

        <PrintSettingsCard title="Preview">
          <div className="overflow-x-auto bg-slate-100 p-3" aria-label="Kitchen ticket preview">
            <style>{kotCss(cfg).replace(/\.slip/g, ".kot-preview .slip")}{" .kot-page + .kot-page { border-top: 2px dashed #94a3b8; margin-top: 8px; padding-top: 8px; }"}</style>
            <div className="kot-preview mx-auto bg-white px-[1.5mm] font-bold text-black shadow-md"
              style={{ width: `${Math.round((cfg.printable_mm / 25.4) * 96)}px`, fontFamily: "Arial, Helvetica, sans-serif", fontSize: 12 }}
              dangerouslySetInnerHTML={{ __html: previewHtml }} />
          </div>
        </PrintSettingsCard>
      </div>
    </section>
  );
}

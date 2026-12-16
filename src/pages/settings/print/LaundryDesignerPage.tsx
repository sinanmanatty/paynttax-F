// Laundry Print Studio (/settings/print/laundry-designer): build or edit a named layout for the laundry
// customer receipt or bag copy. Same shape as the Thermal Studio: layers on the left, the slip on the paper
// in the middle (click a part to select it), the selected part's settings on the right. The canvas uses the
// same HTML as printing. Each field is its own part and can be dragged; positions are line order, space above,
// left offset and "same line" (never absolute X / Y), so nothing overlaps when the item list grows.
// ?id=<template> edits a saved layout; ?slip=receipt|bag&from=<preset> starts a new one from a preset.
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Minus, Plus, Printer, Save } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { BlockPropertiesPanel, LayersPanel } from "../../../components/print/settings/thermal/LaundryLayoutEditor";
import LaundryConfirmDialog, { type ConfirmRequest } from "../../../components/print/settings/thermal/LaundryConfirmDialog";
import SlipDragCanvas from "../../../components/print/settings/thermal/SlipDragCanvas";
import SlipPreview from "../../../components/print/settings/thermal/SlipPreview";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { blockPreviewHtml, buildOrderReceiptHtml, buildTokenSlipHtml, slipCss } from "../../../utils/laundryPrint";
import { printHtmlDocument } from "../../../utils/printHtml";
import { resizeLogo } from "../../../utils/resizeLogo";
import {
  PRESETS, layoutWarnings, newTemplateId, presetBlocks, previewOverride, previewWidthPx, samplePayload, splitFields, type SlipKind,
} from "../../../utils/laundryPrintSample";
import {
  BAG_BLOCK_KINDS, MAX_LAUNDRY_TEMPLATES, MIN_PRINTABLE_MM, RECEIPT_BLOCK_KINDS, TOKEN_PRINTER_MODELS, cleanTemplates, papersFor, resolveTokenPrint,
  type LaundryTemplate, type LayoutBlock, type TokenFontSize, type TokenPaperWidth, type TokenPrinterModel,
} from "../../../utils/tokenPrintProfiles";

const input = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-[14px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

type Draft = { id: string | null; slip: SlipKind; name: string; blocks: LayoutBlock[] };

/** The template being edited (?id=), or a copy of the chosen preset (?slip=&from=). */
function initialDraft(params: URLSearchParams, templates: LaundryTemplate[]): Draft {
  const id = params.get("id");
  const existing = id ? templates.find((t) => t.id === id) : undefined;
  if (existing) return { id: existing.id, slip: existing.slip, name: existing.name, blocks: splitFields(existing.slip, existing.blocks.map((b) => ({ ...b }))) };
  const slip: SlipKind = params.get("slip") === "bag" ? "bag" : "receipt";
  const preset = PRESETS[slip].find((p) => p.value === params.get("from")) ?? PRESETS[slip][0];
  return { id: null, slip, name: `My ${slip === "receipt" ? "receipt" : "bag copy"} (${preset.label})`, blocks: splitFields(slip, presetBlocks(slip, preset.value)) };
}

/** Waits for the saved print settings, then opens the studio with the layout to edit. */
export default function LaundryDesignerPage() {
  const [params] = useSearchParams();
  const { settings, settingsReady } = usePrintSettings();
  if (!settingsReady) return <div className="flex h-screen items-center justify-center text-[14px] text-slate-500">Loading print settings...</div>;
  return <LaundryStudio initial={initialDraft(params, cleanTemplates(settings.laundryTemplates))} />;
}

function LaundryStudio({ initial }: { initial: Draft }) {
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const cfg = useMemo(() => resolveTokenPrint(settings), [settings]);
  const companyName = settings.thermalHeaderText || "Your Laundry";

  const [id, setId] = useState<string | null>(initial.id);
  const slip = initial.slip;
  const [name, setName] = useState(initial.name);
  const [blocks, setBlocks] = useState<LayoutBlock[]>(initial.blocks);
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<"design" | "preview">("design");
  const [zoom, setZoom] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const kinds = slip === "receipt" ? RECEIPT_BLOCK_KINDS : BAG_BLOCK_KINDS;
  const slipLabel = slip === "receipt" ? "Customer receipt" : "Bag copy";

  const change = (next: LayoutBlock[], select?: number | null) => {
    setBlocks(next);
    setDirty(true);
    if (select !== undefined) setSelected(select);
  };
  const patchSelected = (patch: Partial<LayoutBlock>) => {
    if (selected === null) return;
    change(blocks.map((b, i) => (i === selected ? { ...b, ...patch } : b)));
  };
  const deleteSelected = () => {
    if (selected === null) return;
    change(blocks.filter((_, i) => i !== selected), null);
  };

  const logo = settings.thermalLogo || "";
  const payload = useMemo(() => {
    const sample = samplePayload(cfg, companyName, previewOverride(slip, "", { id: "draft", name, slip, blocks }));
    return { ...sample, print: { ...sample.print, thermal: { thermalLogo: logo } } };
  }, [cfg, companyName, slip, name, blocks, logo]);

  const setModel = (model: TokenPrinterModel) => {
    updateSetting("tokenPrinterModel", model);
    const papers = papersFor(model);
    if (model !== "same" && !papers[settings.tokenPaperWidth]) updateSetting("tokenPaperWidth", Object.keys(papers)[0] as TokenPaperWidth);
    updateSetting("tokenPrintableWidthMm", null);
  };
  const setPaper = (paper: TokenPaperWidth) => {
    updateSetting(cfg.model === "same" ? "thermalReceiptWidth" : "tokenPaperWidth", paper as never);
    updateSetting("tokenPrintableWidthMm", null);
  };
  const setLogo = (file: File | null) => {
    if (!file) {
      updateSetting("thermalLogo", "");
      return;
    }
    void resizeLogo(file).then((image) => updateSetting("thermalLogo", image)).catch(() => flash("That file is not an image."));
  };
  const maxMm = papersFor(cfg.model)[cfg.paper]?.printableMm ?? cfg.printable_mm;
  const fullHtml = slip === "receipt" ? buildOrderReceiptHtml(payload) : buildTokenSlipHtml(payload);
  const warnings = layoutWarnings(slip, blocks);
  const visibleCount = blocks.filter((b) => b.visible).length;

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 2400);
  };

  const save = (use: boolean) => {
    if (!visibleCount) {
      flash("Show at least one part before saving.");
      return;
    }
    const all = cleanTemplates(settings.laundryTemplates);
    const templateId = id || newTemplateId();
    if (!id && all.length >= MAX_LAUNDRY_TEMPLATES) {
      flash(`You can keep up to ${MAX_LAUNDRY_TEMPLATES} layouts. Delete one in Select Laundry Template first.`);
      return;
    }
    const record = { id: templateId, name: name.trim() || "Custom layout", slip, blocks };
    updateSetting("laundryTemplates", id ? all.map((t) => (t.id === id ? record : t)) : [...all, record]);
    if (use) {
      if (slip === "receipt") {
        updateSetting("receiptTemplateId", templateId);
        updateSetting("receiptLayout", "custom");
      } else {
        updateSetting("tokenTemplateId", templateId);
        updateSetting("tokenLayout", "custom");
      }
    }
    if (!id) {
      setId(templateId);
      setParams({ id: templateId }, { replace: true });
    }
    setDirty(false);
    flash(use ? "Saved and in use for new prints" : "Saved");
  };

  const leave = () => {
    if (!dirty) {
      navigate("/settings/print");
      return;
    }
    setConfirm({ title: "Unsaved changes", message: "Leave the studio without saving your changes?", confirmLabel: "Leave", danger: true,
      onConfirm: () => navigate("/settings/print") });
  };

  const testPrint = () => void printHtmlDocument(fullHtml, cfg.printable_mm, slipCss(cfg));

  const inUse = id !== null && (slip === "receipt"
    ? cfg.receipt_layout === "custom" && settings.receiptTemplateId === id
    : cfg.token_layout === "custom" && settings.tokenTemplateId === id);

  return (
    <div className="flex h-screen flex-col bg-[#eef1f6]">
      <header className="flex flex-wrap items-center gap-3 border-b border-gray-200 bg-white px-6 py-3">
        <button type="button" onClick={leave} className="inline-flex items-center gap-1.5 text-[15px] text-slate-600 hover:text-slate-900">
          <ArrowLeft size={18} /> Print Settings
        </button>
        <span className="text-slate-300">/</span>
        <div className="min-w-[220px]">
          <div className="text-[12px] font-bold uppercase tracking-wide text-slate-500">Laundry Studio &middot; {slipLabel}</div>
          <input aria-label="Layout name" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setDirty(true); }}
            className="w-full border-0 bg-transparent p-0 text-[16px] font-semibold text-slate-800 focus:outline-none focus:ring-0" />
        </div>

        <div className="mx-auto flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2 py-1">
          <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))} className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"><Minus size={16} /></button>
          <span className="w-14 text-center text-[14px] font-semibold text-slate-700">{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.8, Math.round((z + 0.1) * 10) / 10))} className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"><Plus size={16} /></button>
          <button type="button" onClick={() => setZoom(1)} className="rounded-full px-2 text-[13px] text-[#0073c8] hover:bg-blue-50">Fit</button>
        </div>

        <div className="inline-flex overflow-hidden rounded-lg border border-[#0073c8]">
          {(["design", "preview"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m}
              className={`h-10 px-5 text-[14px] font-semibold ${mode === m ? "bg-[#0073c8] text-white" : "bg-white text-[#0073c8]"}`}>
              {m === "design" ? "Design" : "Preview"}
            </button>
          ))}
        </div>
        <button type="button" onClick={testPrint} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 text-[14px] font-semibold text-slate-700 hover:bg-slate-50">
          <Printer size={16} /> Test print
        </button>
        <button type="button" disabled={!settingsReady} onClick={() => save(false)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#0073c8] bg-white px-4 text-[14px] font-semibold text-[#0073c8] hover:bg-blue-50">
          <Save size={16} /> Save
        </button>
        <button type="button" disabled={!settingsReady} onClick={() => save(true)} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0073c8] px-5 text-[14px] font-semibold text-white hover:bg-[#005fa6]">
          <Save size={16} /> {inUse ? "Publish" : "Save & use"}
        </button>
      </header>

      <LaundryConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      {notice ? <div className="fixed right-6 top-20 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg" role="status">{notice}</div> : null}

      <div className="flex min-h-0 flex-1">
        <LayersPanel kinds={kinds} blocks={blocks} selected={selected} onSelect={setSelected} onChange={change} />

        <main className="flex min-w-0 flex-1 flex-col items-center overflow-auto py-8" onClick={() => setSelected(null)}>
          <div className="mb-4 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-[13px] text-slate-600 shadow-sm">
            {cfg.paper} paper &middot; {cfg.printable_mm} mm print
          </div>
          <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}>
            {mode === "preview" ? (
              <SlipPreview html={fullHtml} cfg={cfg} className="shadow-md" />
            ) : (
              <SlipDragCanvas renderBlock={(b) => blockPreviewHtml(payload, b, slip)} css={slipCss(cfg)} widthPx={previewWidthPx(cfg)} blocks={blocks} selected={selected} zoom={zoom}
                onSelect={setSelected} onChange={change} />
            )}
          </div>
          <div className="mt-4 text-[12px] text-slate-500">Sample order. Real prints use the order&apos;s own details.</div>
        </main>

        <aside className="w-[340px] shrink-0 overflow-y-auto border-l border-gray-200 bg-[#f7f9fc] p-4">
          {warnings.length ? (
            <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] text-amber-900" role="alert">
              <div className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle size={14} /> Check this layout</div>
              {warnings.map((w) => <div key={w}>{w}</div>)}
            </div>
          ) : null}
          {selected !== null && blocks[selected] ? (
            <BlockPropertiesPanel kinds={kinds} block={blocks[selected]} slip={slip} logo={logo} onLogo={setLogo}
              onChange={patchSelected} onDelete={deleteSelected} />
          ) : (
            <div className="space-y-3">
              <div>
                <div className="text-[16px] font-semibold text-slate-800">Layout</div>
                <div className="text-[12px] text-slate-500">Drag a part on the paper to move it. Drop it beside another to share the line. Arrow keys fine-tune.</div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <label className="mb-1 block text-[13px] text-slate-600" htmlFor="layout-name">Name</label>
                <input id="layout-name" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setDirty(true); }} className={input} />
                <div className="mt-3 text-[13px] text-slate-600">Prints as: <b>{slipLabel}</b></div>
                <div className="mt-1 text-[13px] text-slate-600">{visibleCount} of {blocks.length} parts shown</div>
                {inUse ? <div className="mt-2 inline-block rounded-full bg-green-100 px-3 py-0.5 text-[12px] font-semibold text-green-800">In use</div> : null}
              </div>
              <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-4">
                <div className="text-[12px] font-bold uppercase tracking-wide text-slate-500">Paper and font</div>
                <label className="block text-[13px] text-slate-600">Printer model
                  <select value={cfg.model} onChange={(e) => setModel(e.target.value as TokenPrinterModel)} className={input}>
                    {TOKEN_PRINTER_MODELS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </label>
                <label className="block text-[13px] text-slate-600">Paper size
                  <select value={cfg.paper} onChange={(e) => setPaper(e.target.value as TokenPaperWidth)} className={input}>
                    {Object.keys(papersFor(cfg.model)).map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label className="block text-[13px] text-slate-600">Print width in mm ({MIN_PRINTABLE_MM}-{maxMm})
                  <input type="number" min={MIN_PRINTABLE_MM} max={maxMm} step={0.5} placeholder={String(maxMm)} value={settings.tokenPrintableWidthMm ?? ""}
                    onChange={(e) => updateSetting("tokenPrintableWidthMm", e.target.value === "" ? null : Number(e.target.value))} className={input} />
                </label>
                <label className="block text-[13px] text-slate-600">Base font size
                  <select value={cfg.font_size} onChange={(e) => updateSetting("tokenFontSize", e.target.value as TokenFontSize)} className={input}>
                    <option value="small">Small</option>
                    <option value="normal">Normal</option>
                    <option value="large">Large</option>
                  </select>
                </label>
                <div className="text-[12px] text-slate-500">Applies to all laundry slips and saves at once.</div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-slate-500">Start over from</div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS[slip].map((p) => (
                    <button key={p.value} type="button"
                      onClick={() => {
                        const fresh = () => splitFields(slip, presetBlocks(slip, p.value));
                        if (!dirty) change(fresh(), null);
                        else setConfirm({ title: "Start over", message: `Replace this layout with the ${p.label} preset? Your unsaved changes are lost.`,
                          confirmLabel: "Replace", onConfirm: () => change(fresh(), null) });
                      }}
                      className="h-8 rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-slate-700 hover:bg-slate-50">
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4 text-[12px] text-slate-500">
                Mobile number, time format and the terms text are set on the Print Settings page and in Laundry Settings.
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

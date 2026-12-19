// The shared studio shell for the restaurant bill and the kitchen ticket (same shape as the Laundry Print Studio):
// layers on the left, the slip on the paper in the middle (click a part to select it, drag to move it), the
// selected part's settings on the right. The page that mounts it supplies the slip: its parts, presets, sample,
// stylesheet and how a layout is saved.
import { useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Minus, Plus, Printer, Save } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { newTemplateId, previewWidthPx } from "../../../../utils/laundryPrintSample";
import type { BlockKind, LayoutBlock } from "../../../../utils/tokenPrintProfiles";
import LaundryConfirmDialog, { type ConfirmRequest } from "./LaundryConfirmDialog";
import { BlockPropertiesPanel, LayersPanel } from "./LaundryLayoutEditor";
import SlipDragCanvas from "./SlipDragCanvas";
import SlipPreview from "./SlipPreview";

export type StudioSpec = {
  /** "Restaurant Bill Studio" */
  studioName: string;
  /** "Customer bill" */
  slipLabel: string;
  kinds: BlockKind[];
  presets: { value: string; label: string }[];
  presetBlocks: (preset: string) => LayoutBlock[];
  max: number;
  /** Where layouts are managed, for the "too many" message. */
  manageHint: string;
  paper: { printable_mm: number; font_size: "small" | "normal" | "large" };
  paperLabel: string;
  /** Slip stylesheet (the studio scopes it to the canvas). */
  css: string;
  renderBlock: (block: LayoutBlock) => string;
  fullHtml: (blocks: LayoutBlock[]) => string;
  warnings: (blocks: LayoutBlock[]) => string[];
  /** Controls for paper and font, shown when no part is selected. */
  paperControls: ReactNode;
  sampleNote: string;
  logo?: string;
  onLogo?: (file: File | null) => void;
  /** Settings page to go back to. */
  backTo: string;
};

export type StudioRecord = { id: string; name: string; blocks: LayoutBlock[] };
export type StudioDraft = { id: string | null; name: string; blocks: LayoutBlock[] };

type Props = {
  spec: StudioSpec;
  initial: StudioDraft;
  savedCount: number;
  ready: boolean;
  /** Saves the layout; `use` also makes it the one that prints. */
  onSave: (record: StudioRecord, use: boolean) => void;
  onCreated: (id: string) => void;
  inUse: (id: string | null) => boolean;
  onTestPrint: (blocks: LayoutBlock[]) => void;
};

const input = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-[14px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

export default function SlipStudio({ spec, initial, savedCount, ready, onSave, onCreated, inUse, onTestPrint }: Props) {
  const navigate = useNavigate();
  const [id, setId] = useState<string | null>(initial.id);
  const [name, setName] = useState(initial.name);
  const [blocks, setBlocks] = useState<LayoutBlock[]>(initial.blocks);
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<"design" | "preview">("design");
  const [zoom, setZoom] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 2400);
  };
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

  const visibleCount = blocks.filter((b) => b.visible).length;
  const warnings = spec.warnings(blocks);
  const isUsed = spec.max > 0 && inUse(id);

  const save = (use: boolean) => {
    if (!visibleCount) return flash("Show at least one part before saving.");
    if (!id && savedCount >= spec.max) return flash(`You can keep up to ${spec.max} layouts. Delete one in ${spec.manageHint} first.`);
    const templateId = id || newTemplateId();
    onSave({ id: templateId, name: name.trim() || "Custom layout", blocks }, use);
    if (!id) {
      setId(templateId);
      onCreated(templateId);
    }
    setDirty(false);
    flash(use ? "Saved and in use for new prints" : "Saved");
    return undefined;
  };

  const leave = () => {
    if (!dirty) return navigate(spec.backTo);
    setConfirm({ title: "Unsaved changes", message: "Leave the studio without saving your changes?", confirmLabel: "Leave", danger: true, onConfirm: () => navigate(spec.backTo) });
    return undefined;
  };

  const fullHtml = spec.fullHtml(blocks);
  const widthPx = previewWidthPx(spec.paper);

  return (
    <div className="flex h-screen flex-col bg-[#eef1f6]">
      <header className="flex flex-wrap items-center gap-3 border-b border-gray-200 bg-white px-6 py-3">
        <button type="button" onClick={leave} className="inline-flex items-center gap-1.5 text-[15px] text-slate-600 hover:text-slate-900">
          <ArrowLeft size={18} /> Print Settings
        </button>
        <span className="text-slate-300">/</span>
        <div className="min-w-[220px]">
          <div className="text-[12px] font-bold uppercase tracking-wide text-slate-500">{spec.studioName} &middot; {spec.slipLabel}</div>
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
        <button type="button" onClick={() => onTestPrint(blocks)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 text-[14px] font-semibold text-slate-700 hover:bg-slate-50">
          <Printer size={16} /> Test print
        </button>
        <button type="button" disabled={!ready} onClick={() => save(false)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#0073c8] bg-white px-4 text-[14px] font-semibold text-[#0073c8] hover:bg-blue-50">
          <Save size={16} /> Save
        </button>
        <button type="button" disabled={!ready} onClick={() => save(true)} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0073c8] px-5 text-[14px] font-semibold text-white hover:bg-[#005fa6]">
          <Save size={16} /> {isUsed ? "Publish" : "Save & use"}
        </button>
      </header>

      <LaundryConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      {notice ? <div className="fixed right-6 top-20 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg" role="status">{notice}</div> : null}

      <div className="flex min-h-0 flex-1">
        <LayersPanel kinds={spec.kinds} blocks={blocks} selected={selected} onSelect={setSelected} onChange={change} />

        <main className="flex min-w-0 flex-1 flex-col items-center overflow-auto py-8" onClick={() => setSelected(null)}>
          <div className="mb-4 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-[13px] text-slate-600 shadow-sm">{spec.paperLabel}</div>
          <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}>
            {mode === "preview" ? (
              <>
                <style>{spec.css.replace(/\.slip/g, ".token-preview .slip")}</style>
                <SlipPreview html={fullHtml} cfg={spec.paper} className="shadow-md" />
              </>
            ) : (
              <SlipDragCanvas renderBlock={spec.renderBlock} css={spec.css} widthPx={widthPx} blocks={blocks} selected={selected} zoom={zoom}
                onSelect={setSelected} onChange={change} />
            )}
          </div>
          <div className="mt-4 text-[12px] text-slate-500">{spec.sampleNote}</div>
        </main>

        <aside className="w-[340px] shrink-0 overflow-y-auto border-l border-gray-200 bg-[#f7f9fc] p-4">
          {warnings.length ? (
            <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] text-amber-900" role="alert">
              <div className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle size={14} /> Check this layout</div>
              {warnings.map((w) => <div key={w}>{w}</div>)}
            </div>
          ) : null}
          {selected !== null && blocks[selected] ? (
            <BlockPropertiesPanel kinds={spec.kinds} block={blocks[selected]} slip="bag" logo={spec.logo ?? ""} onLogo={spec.onLogo ?? (() => undefined)}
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
                <div className="mt-3 text-[13px] text-slate-600">Prints as: <b>{spec.slipLabel}</b></div>
                <div className="mt-1 text-[13px] text-slate-600">{visibleCount} of {blocks.length} parts shown</div>
                {isUsed ? <div className="mt-2 inline-block rounded-full bg-green-100 px-3 py-0.5 text-[12px] font-semibold text-green-800">In use</div> : null}
              </div>
              <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-4">
                <div className="text-[12px] font-bold uppercase tracking-wide text-slate-500">Paper and font</div>
                {spec.paperControls}
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-slate-500">Start over from</div>
                <div className="flex flex-wrap gap-2">
                  {spec.presets.map((p) => (
                    <button key={p.value} type="button"
                      onClick={() => {
                        const fresh = () => spec.presetBlocks(p.value);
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
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

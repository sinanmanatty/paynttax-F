// Side panels of the Laundry Print Studio (pages/settings/print/LaundryDesignerPage.tsx): the LAYERS list
// (show / hide, reorder, add) and the properties of the selected block. A layout is an ordered list of
// blocks; each block keeps its tested ESC/POS code (laundryPrint.ts), so no edit can break the 48 / 32
// column alignment.
import { useState } from "react";
import {
  ArrowDown, ArrowUp, Barcode, Calendar, Eye, EyeOff, FileText, Hash, Plus, Receipt, Store, Table2, Trash2, Type, User, Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { kindLabel, newBlockId } from "../../../../utils/laundryPrintSample";
import type { BlockAlign, BlockKind, BlockSize, LayoutBlock } from "../../../../utils/tokenPrintProfiles";

const ICONS: Record<string, LucideIcon> = {
  shop: Store, shop_short: Store, title: Type, text: Type, token: Hash, token_line: Hash, due: Calendar, details: User,
  customer_line: User, items: Table2, pieces: Hash, totals: Receipt, totals_short: Receipt, payment: Wallet, barcode: Barcode, terms: FileText,
};


type LayersProps = {
  kinds: BlockKind[];
  blocks: LayoutBlock[];
  selected: number | null;
  onSelect: (index: number | null) => void;
  onChange: (blocks: LayoutBlock[], select?: number | null) => void;
};

export function LayersPanel({ kinds, blocks, selected, onSelect, onChange }: LayersProps) {
  const [adding, setAdding] = useState(false);
  const present = new Set(blocks.map((b) => b.type));
  const addable = kinds.filter((k) => k.repeatable || !present.has(k.type));

  const move = (index: number, step: number) => {
    const target = index + step;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next, target);
  };
  const add = (kind: BlockKind) => {
    const id = kind.repeatable ? newBlockId(kind.type) : kind.type;
    const block: LayoutBlock = kind.styled
      ? { id, type: kind.type, visible: true, text: "", align: "center", bold: false, size: "normal" }
      : { id, type: kind.type, visible: true };
    const at = selected === null ? blocks.length : selected + 1;
    onChange([...blocks.slice(0, at), block, ...blocks.slice(at)], at);
    setAdding(false);
  };

  return (
    <aside className="flex w-[290px] shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="relative flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <span className="text-[13px] font-bold uppercase tracking-wide text-slate-500">Layers</span>
        <button type="button" onClick={() => setAdding((v) => !v)} disabled={!addable.length}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#0073c8] px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50 disabled:opacity-40">
          <Plus size={14} /> Add
        </button>
        {adding ? (
          <div className="absolute right-3 top-12 z-20 w-[260px] rounded-lg border border-gray-200 bg-white py-1 shadow-lg" role="menu">
            {addable.map((k) => {
              const Icon = ICONS[k.type] || Type;
              return (
                <button key={k.type} type="button" role="menuitem" onClick={() => add(k)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-700 hover:bg-slate-50">
                  <Icon size={14} className="text-slate-400" /> {k.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <ol className="flex-1 overflow-y-auto p-2" aria-label="Layers">
        {blocks.map((b, index) => {
          const Icon = ICONS[b.type] || Type;
          const active = selected === index;
          return (
            <li key={`${b.id}-${index}`}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelect(index)}
                onKeyDown={(e) => { if (e.key === "Enter") onSelect(index); }}
                className={`group mb-1 flex items-center gap-2 rounded-lg px-2 py-2 ${active ? "border border-[#0073c8] bg-blue-50" : "border border-transparent hover:bg-slate-50"} ${b.visible ? "" : "opacity-50"}`}
              >
                <Icon size={16} className={active ? "text-[#0073c8]" : "text-slate-400"} />
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[14px] ${active ? "font-semibold text-[#0073c8]" : "text-slate-800"}`}>{kindLabel(kinds, b.type)}</div>
                  {b.text ? <div className="truncate text-[12px] text-slate-400">{b.text}</div> : null}
                </div>
                <div className={`flex items-center gap-0.5 ${active ? "" : "opacity-0 group-hover:opacity-100"}`}>
                  <button type="button" aria-label="Move up" disabled={index === 0} onClick={(e) => { e.stopPropagation(); move(index, -1); }}
                    className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowUp size={13} /></button>
                  <button type="button" aria-label="Move down" disabled={index === blocks.length - 1} onClick={(e) => { e.stopPropagation(); move(index, 1); }}
                    className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowDown size={13} /></button>
                </div>
                <button type="button" aria-label={b.visible ? "Hide" : "Show"}
                  onClick={(e) => { e.stopPropagation(); onChange(blocks.map((x, i) => (i === index ? { ...x, visible: !x.visible } : x)), index); }}
                  className="rounded p-1 text-slate-500 hover:bg-white">
                  {b.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

const section = "rounded-xl border border-gray-200 bg-white";
const sectionHead = "border-b border-gray-100 px-4 py-3 text-[12px] font-bold uppercase tracking-wide text-slate-500";
const input = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-[14px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

type PropsPanelProps = {
  kinds: BlockKind[];
  block: LayoutBlock;
  onChange: (patch: Partial<LayoutBlock>) => void;
  onDelete: () => void;
};

export function BlockPropertiesPanel({ kinds, block, onChange, onDelete }: PropsPanelProps) {
  const kind = kinds.find((k) => k.type === block.type);
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[16px] font-semibold text-slate-800">{kindLabel(kinds, block.type)}</div>
          <div className="text-[12px] font-semibold uppercase tracking-wide text-slate-400">{block.type.replace(/_/g, " ")}</div>
        </div>
        <button type="button" aria-label="Delete block" onClick={onDelete} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50">
          <Trash2 size={18} />
        </button>
      </div>

      {kind?.styled ? (
        <>
          <div className={section}>
            <div className={sectionHead}>Content</div>
            <div className="p-4">
              <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-text">Text</label>
              <textarea id="block-text" rows={2} maxLength={120} value={block.text ?? ""} placeholder="e.g. WhatsApp 98470 12345"
                onChange={(e) => onChange({ text: e.target.value })}
                className={`${input} h-auto py-2`} />
              <div className="mt-1 text-right text-[11px] text-slate-400">{(block.text ?? "").length}/120</div>
            </div>
          </div>
          <div className={section}>
            <div className={sectionHead}>Typography</div>
            <div className="space-y-3 p-4">
              <div>
                <div className="mb-1 text-[13px] text-slate-600">Alignment</div>
                <div className="inline-flex rounded-lg border border-gray-300 p-0.5">
                  {(["left", "center", "right"] as BlockAlign[]).map((a) => (
                    <button key={a} type="button" onClick={() => onChange({ align: a })} aria-pressed={(block.align || "left") === a}
                      className={`h-8 rounded-md px-3 text-[13px] ${(block.align || "left") === a ? "bg-[#0073c8] text-white" : "text-slate-600"}`}>
                      {a === "center" ? "Centre" : a[0].toUpperCase() + a.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-size">Size</label>
                <select id="block-size" value={block.size || "normal"} onChange={(e) => onChange({ size: e.target.value as BlockSize })} className={input}>
                  <option value="normal">Normal</option>
                  <option value="tall">Tall</option>
                  <option value="double">Big (half the characters per line)</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-[14px] text-slate-700">
                <input type="checkbox" checked={!!block.bold} onChange={() => onChange({ bold: !block.bold })} /> Bold
              </label>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-[12px] text-slate-600">
          This part is filled from the order (shop details, order data, totals). Its spacing and columns are fixed so it always lines up on the paper.
        </div>
      )}

      <div className={section}>
        <div className={sectionHead}>Lines and visibility</div>
        <div className="space-y-2 p-4 text-[14px] text-slate-700">
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!block.dividerTop} onChange={() => onChange({ dividerTop: !block.dividerTop })} /> Line above</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!block.dividerBottom} onChange={() => onChange({ dividerBottom: !block.dividerBottom })} /> Line below</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={block.visible} onChange={() => onChange({ visible: !block.visible })} /> Show on the slip</label>
        </div>
      </div>
    </div>
  );
}

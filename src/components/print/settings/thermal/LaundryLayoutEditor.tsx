// Side panels of the Laundry Print Studio (pages/settings/print/LaundryDesignerPage.tsx): the LAYERS list
// (show / hide, reorder, add) and the properties of the selected block. A layout is an ordered list of
// blocks that print top to bottom.
import { useState } from "react";
import {
  ArrowDown, ArrowUp, Barcode, Calendar, Eye, EyeOff, FileText, Hash, Image, Minus, Plus, QrCode, Receipt, Store, Table2, Trash2, Type, User, Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { kindLabel, newBlockId } from "../../../../utils/laundryPrintSample";
import { MAX_FONT_PX, MAX_GAP_PX, MAX_OFFSET_PCT, MIN_FONT_PX, type BlockAlign, type BlockKind, type BlockSize, type LayoutBlock } from "../../../../utils/tokenPrintProfiles";

const ICONS: Record<string, LucideIcon> = {
  shop: Store, shop_short: Store, title: Type, text: Type, token: Hash, token_line: Hash, due: Calendar, details: User,
  customer_line: User, items: Table2, pieces: Hash, totals: Receipt, totals_short: Receipt, payment: Wallet, barcode: Barcode, terms: FileText,
  logo: Image, qr: QrCode, line: Minus,
  shop_name: Store, shop_address: Store, shop_phone: Store, shop_gstin: Store, token_head: Hash, token_big: Hash, token_date: Calendar,
  order_no: Hash, due_line: Calendar, order_row: Hash, name_row: User, mobile_row: User, received_row: Calendar, delivery_row: Calendar,
  customer_name: User, customer_mobile: User, tax_lines: Receipt, grand_total: Receipt, tax_short: Receipt, total_short: Receipt,
  paid_line: Wallet, balance_line: Wallet, pay_stamp: Wallet,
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
  const addable = kinds.filter((k) => !k.grouped && (k.repeatable || !present.has(k.type)));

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

/** Parts whose content follows an alignment (rows of label + amount do not). */
const ALIGNABLE = new Set(["shop", "shop_short", "token", "token_line", "due", "customer_line", "barcode", "terms", "logo", "qr",
  "shop_name", "shop_address", "shop_phone", "shop_gstin", "token_head", "token_big", "token_date", "order_no", "due_line",
  "customer_name", "customer_mobile", "shop_tax_id"]);
/** Headings each part can rename: [key, default wording]. */
const LABEL_FIELDS: Record<string, [string, string][]> = {
  items: [["item", "ITEM"], ["qty", "QTY"], ["rate", "RATE"], ["amt", "AMT"]],
  totals: [["total", "TOTAL"]],
  totals_short: [["total", "TOTAL"]],
  payment: [["paid", "Advance paid"], ["balance", "BALANCE DUE"]],
  pieces: [["pieces", "Pieces"]],
  due: [["due", "Due:"]],
  token: [["token", "TOKEN"]],
  token_line: [["token", "TOKEN"], ["due", "Due:"]],
  token_head: [["token", "TOKEN"]],
  token_big: [["token", "TOKEN"]],
  due_line: [["due", "Due:"]],
  grand_total: [["total", "TOTAL"]],
  total_short: [["total", "TOTAL"]],
  paid_line: [["paid", "Advance paid"]],
  balance_line: [["balance", "BALANCE DUE"]],
};

type PropsPanelProps = {
  kinds: BlockKind[];
  block: LayoutBlock;
  slip: "receipt" | "bag";
  logo: string;
  onLogo: (file: File | null) => void;
  onChange: (patch: Partial<LayoutBlock>) => void;
  onDelete: () => void;
};

export function BlockPropertiesPanel({ kinds, block, slip, logo, onLogo, onChange, onDelete }: PropsPanelProps) {
  const kind = kinds.find((k) => k.type === block.type);
  const hasText = !["logo", "qr", "line", "barcode"].includes(block.type);
  const labelFields = slip === "bag" && block.type === "items" ? [] : LABEL_FIELDS[block.type] ?? [];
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
      ) : null}

      {hasText || ALIGNABLE.has(block.type) ? (
        <div className={section}>
          <div className={sectionHead}>Font</div>
          <div className="space-y-3 p-4">
            {hasText ? (
              <div>
                <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-font-size">Font size (px)</label>
                <input id="block-font-size" type="number" min={MIN_FONT_PX} max={MAX_FONT_PX} placeholder="Automatic" value={block.fontSize || ""}
                  onChange={(e) => onChange({ fontSize: Math.min(Number(e.target.value) || 0, MAX_FONT_PX) })}
                  onBlur={() => { if (block.fontSize && block.fontSize < MIN_FONT_PX) onChange({ fontSize: MIN_FONT_PX }); }}
                  className={input} />
              </div>
            ) : null}
            {ALIGNABLE.has(block.type) ? (
              <div>
                <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-align">Alignment</label>
                <select id="block-align" value={block.textAlign || ""} onChange={(e) => onChange({ textAlign: e.target.value as BlockAlign | "" })} className={input}>
                  <option value="">Automatic</option>
                  <option value="left">Left</option>
                  <option value="center">Centre</option>
                  <option value="right">Right</option>
                </select>
              </div>
            ) : null}
            {hasText && !kind?.styled ? (
              <div>
                <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-weight">Weight</label>
                <select id="block-weight" value={block.weight || ""} onChange={(e) => onChange({ weight: e.target.value as "" | "normal" | "bold" })} className={input}>
                  <option value="">Automatic</option>
                  <option value="normal">Normal (lighter)</option>
                  <option value="bold">Extra bold</option>
                </select>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className={section}>
        <div className={sectionHead}>Position</div>
        <div className="space-y-3 p-4">
          <div>
            <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-gap">Space above (px)</label>
            <input id="block-gap" type="number" min={0} max={MAX_GAP_PX} value={block.gap || ""} placeholder="0"
              onChange={(e) => onChange({ gap: Math.min(Math.max(Number(e.target.value) || 0, 0), MAX_GAP_PX) })} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-[13px] text-slate-600" htmlFor="block-x">Move right (% of paper)</label>
            <input id="block-x" type="number" min={0} max={MAX_OFFSET_PCT} value={block.x || ""} placeholder="0"
              onChange={(e) => onChange({ x: Math.min(Math.max(Number(e.target.value) || 0, 0), MAX_OFFSET_PCT) })} className={input} />
          </div>
          <label className="flex items-center gap-2 text-[14px] text-slate-700">
            <input type="checkbox" checked={!!block.sameRow} onChange={() => onChange({ sameRow: !block.sameRow })} /> Same line as the part above
          </label>
          <button type="button" className="text-[12px] text-[#0073c8]" onClick={() => onChange({ x: 0, gap: 0, sameRow: false, textAlign: "" })}>Reset position</button>
        </div>
      </div>

      {block.type === "items" && slip === "receipt" ? (
        <div className={section}>
          <div className={sectionHead}>Columns</div>
          <div className="space-y-2 p-4 text-[14px] text-slate-700">
            <label className="flex items-center gap-2"><input type="checkbox" checked={!block.hideQty} onChange={() => onChange({ hideQty: !block.hideQty })} /> Show quantity</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={!block.hideRate} onChange={() => onChange({ hideRate: !block.hideRate })} /> Show rate</label>
          </div>
        </div>
      ) : null}

      {labelFields.length ? (
        <div className={section}>
          <div className={sectionHead}>Headings</div>
          <div className="space-y-2 p-4">
            {labelFields.map(([key, fallback]) => (
              <div key={key}>
                <label className="mb-1 block text-[13px] text-slate-600" htmlFor={`label-${key}`}>{fallback}</label>
                <input id={`label-${key}`} maxLength={24} placeholder={fallback} value={block.labels?.[key] ?? ""}
                  onChange={(e) => onChange({ labels: { ...block.labels, [key]: e.target.value } })} className={input} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {block.type === "qr" ? (
        <div className={section}>
          <div className={sectionHead}>QR content</div>
          <div className="p-4">
            <label className="mb-1 block text-[13px] text-slate-600" htmlFor="qr-text">Link or text (empty = order number)</label>
            <textarea id="qr-text" rows={2} maxLength={120} value={block.text ?? ""} onChange={(e) => onChange({ text: e.target.value })} className={`${input} h-auto py-2`} />
          </div>
        </div>
      ) : null}

      {block.type === "logo" ? (
        <div className={section}>
          <div className={sectionHead}>Logo image</div>
          <div className="space-y-2 p-4">
            {logo ? <img src={logo} alt="Shop logo" className="max-h-16 max-w-full border border-gray-200" /> : <div className="text-[12px] text-slate-500">No logo yet. Choose an image.</div>}
            <input type="file" accept="image/*" aria-label="Choose logo" className="w-full text-[12px]" onChange={(e) => onLogo(e.target.files?.[0] ?? null)} />
            {logo ? <button type="button" className="text-[12px] text-red-600" onClick={() => onLogo(null)}>Remove logo</button> : null}
          </div>
        </div>
      ) : null}

      {block.type === "line" ? (
        <div className={section}>
          <div className={sectionHead}>Line style</div>
          <div className="p-4">
            <select aria-label="Line style" value={block.lineStyle || "solid"} onChange={(e) => onChange({ lineStyle: e.target.value as "solid" | "dashed" | "double" })} className={input}>
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="double">Double</option>
            </select>
          </div>
        </div>
      ) : null}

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

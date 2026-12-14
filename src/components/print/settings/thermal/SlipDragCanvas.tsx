// The paper of the Laundry Print Studio: click a part to select it, drag it to move it, arrow keys to fine-tune.
// Left / right shifts a part, up / down moves it between lines or adds space, dropping beside a part shares its line.
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { blockPreviewHtml, layoutRows, partBox, slipCss, STRETCH_TYPES } from "../../../../utils/laundryPrint";
import { applyDrag, dropTarget, type DragInfo, type DragRow } from "../../../../utils/laundryDrag";
import { previewWidthPx, type samplePayload, type SlipKind } from "../../../../utils/laundryPrintSample";
import { MAX_GAP_PX, MAX_OFFSET_PCT, type LayoutBlock, type TokenPrintConfig } from "../../../../utils/tokenPrintProfiles";

type Props = {
  payload: ReturnType<typeof samplePayload>;
  cfg: TokenPrintConfig;
  slip: SlipKind;
  blocks: LayoutBlock[];
  selected: number | null;
  zoom: number;
  onSelect: (index: number) => void;
  onChange: (blocks: LayoutBlock[], select: number) => void;
};

type Start = Omit<DragInfo, "dx" | "dy" | "pointerX" | "pointerY"> & { clientX: number; clientY: number; originX: number; originY: number };

/** Extent of what a part shows (its text / image), not of its box. */
function contentRect(el: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = Array.from(el.querySelectorAll("span, th, td, svg, img, hr, .shop, .addr, .phone, .kind, .tok, .tdate, .txt, .note, .code, .state, .terms"));
  const boxes = (rects.length ? rects : [el]).map((node) => {
    const inner = document.createRange();
    inner.selectNodeContents(node);
    const box = node.matches("svg, img, hr, .state") ? node.getBoundingClientRect() : inner.getBoundingClientRect();
    return box.width ? box : node.getBoundingClientRect();
  });
  if (!rects.length) boxes[0] = range.getBoundingClientRect();
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  return new DOMRect(left, el.getBoundingClientRect().top, right - left, el.getBoundingClientRect().height);
}

export default function SlipDragCanvas({ payload, cfg, slip, blocks, selected, zoom, onSelect, onChange }: Props) {
  const paper = useRef<HTMLDivElement>(null);
  const start = useRef<Start | null>(null);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const rows = layoutRows(blocks, (b) => blockPreviewHtml(payload, b, slip));

  // A moved part is drawn again as a new element: give it the focus back so the arrow keys keep working.
  useEffect(() => {
    if (selected === null || (document.activeElement && document.activeElement !== document.body)) return;
    paper.current?.querySelector<HTMLElement>(`[data-part="${selected}"]`)?.focus({ preventScroll: true });
  }, [selected, blocks]);

  const pointerDown = (e: PointerEvent<HTMLDivElement>, index: number) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect(index);
    const area = paper.current!;
    const base = area.getBoundingClientRect();
    const x = (value: number) => (value - base.left) / zoom;
    const y = (value: number) => (value - base.top) / zoom;
    const measured: DragRow[] = rows.map((row) => {
      const cells = row.map((cell) => area.querySelector(`[data-part="${cell.index}"]`)!);
      const shown = cells.map(contentRect);
      const boxes = cells.map((c) => c.getBoundingClientRect());
      return {
        indexes: row.map((cell) => cell.index),
        top: y(Math.min(...boxes.map((b) => b.top))),
        bottom: y(Math.max(...boxes.map((b) => b.bottom))),
        left: x(Math.min(...shown.map((r) => r.left))),
        right: x(Math.max(...shown.map((r) => r.right))),
      };
    });
    const node = e.currentTarget;
    const shown = contentRect(node);
    const slipBox = area.querySelector(".slip")!.getBoundingClientRect();
    start.current = {
      index, rows: measured, clientX: e.clientX, clientY: e.clientY, originX: x(e.clientX), originY: y(e.clientY),
      paperLeft: x(slipBox.left), paperWidth: slipBox.width / zoom, left: x(shown.left), right: x(shown.right),
      margin: parseFloat(getComputedStyle(node).marginLeft) || 0, stretch: STRETCH_TYPES.has(blocks[index].type),
    };
    node.setPointerCapture?.(e.pointerId);
  };
  const info = (e: PointerEvent): DragInfo | null => {
    const s = start.current;
    if (!s) return null;
    const dx = (e.clientX - s.clientX) / zoom;
    const dy = (e.clientY - s.clientY) / zoom;
    return { ...s, dx, dy, pointerX: s.originX + dx, pointerY: s.originY + dy };
  };
  const pointerMove = (e: PointerEvent) => {
    const next = info(e);
    if (next && (drag || Math.hypot(next.dx, next.dy) > 3)) setDrag(next);
  };
  const pointerUp = (e: PointerEvent) => {
    const next = info(e);
    start.current = null;
    setDrag(null);
    if (!next || !drag) return;
    const result = applyDrag(blocks, next);
    onChange(result.blocks, result.selected);
  };
  const keyDown = (e: KeyboardEvent, index: number) => {
    if (e.key === "Enter") return onSelect(index);
    const step = { ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["gap", -1], ArrowDown: ["gap", 1] }[e.key] as ["x" | "gap", number] | undefined;
    if (!step) return undefined;
    e.preventDefault();
    const [key, by] = step;
    const value = Math.min(Math.max((blocks[index][key] || 0) + by, 0), key === "x" ? MAX_OFFSET_PCT : MAX_GAP_PX);
    onChange(blocks.map((b, i) => (i === index ? { ...b, [key]: value } : b)), index);
    return undefined;
  };

  const target = drag ? dropTarget(drag) : null;
  const mark = target?.kind === "join" ? drag!.rows[target.row] : null;
  const lineY = target?.kind === "move" ? (drag!.rows[target.before]?.top ?? drag!.rows[drag!.rows.length - 1].bottom) : null;

  const part = (cell: (typeof rows)[number][number], inRow: boolean) => {
    const box = partBox(cell.block, inRow);
    const dragged = drag?.index === cell.index;
    return (
      <div
        key={`${cell.block.id}-${cell.index}`}
        data-part={cell.index}
        role="button"
        tabIndex={0}
        aria-label={`Select ${cell.block.type}`}
        onPointerDown={(e) => pointerDown(e, cell.index)}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={() => { start.current = null; setDrag(null); }}
        onClick={(e) => { e.stopPropagation(); onSelect(cell.index); }}
        onKeyDown={(e) => keyDown(e, cell.index)}
        className={`${box.className} cursor-move touch-none select-none rounded-sm outline-offset-1 ${selected === cell.index ? "outline outline-2 outline-[#0073c8] bg-blue-50/40" : "hover:outline hover:outline-1 hover:outline-blue-300"}`}
        style={{ ...box.style, ...(dragged ? { transform: `translate(${drag!.dx}px, ${drag!.dy}px)`, opacity: 0.6, position: "relative", zIndex: 10 } : {}) }}
        dangerouslySetInnerHTML={{ __html: cell.body }}
      />
    );
  };

  return (
    <div ref={paper} className="token-preview relative bg-white px-[1.5mm] py-3 font-bold text-black shadow-md"
      style={{ width: previewWidthPx(cfg), fontFamily: "Arial, Helvetica, sans-serif", boxSizing: "border-box" }} data-testid="studio-paper"
      onClick={(e) => e.stopPropagation()}>
      <style>{slipCss(cfg).replace(/\.slip/g, ".token-preview .slip")}</style>
      <div className="slip">
        {rows.map((row) => (row.length === 1
          ? part(row[0], false)
          : <div key={`row-${row[0].block.id}-${row[0].index}`} className="row">{row.map((cell) => part(cell, true))}</div>))}
        {!rows.length ? <div className="py-10 text-center text-[13px] text-slate-400">Nothing to print. Show or add a part from Layers.</div> : null}
      </div>
      {lineY !== null ? <div className="pointer-events-none absolute left-0 right-0 h-[2px] bg-[#0073c8]" style={{ top: lineY - 1 }} /> : null}
      {mark ? <div className="pointer-events-none absolute left-0 right-0 border-2 border-dashed border-[#0073c8]" style={{ top: mark.top, height: mark.bottom - mark.top }} /> : null}
    </div>
  );
}

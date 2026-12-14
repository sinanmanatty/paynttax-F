// Drag-and-drop on the Laundry Print Studio paper. Pure: the canvas measures the parts, this decides the new layout.
import { MAX_GAP_PX, MAX_OFFSET_PCT, type LayoutBlock } from "./tokenPrintProfiles";

/** One printed line as measured on screen (paper CSS px). `left` / `right` = extent of what it shows. */
export type DragRow = { indexes: number[]; top: number; bottom: number; left: number; right: number };
export type DragInfo = {
  index: number;
  dx: number;
  dy: number;
  pointerX: number;
  pointerY: number;
  paperLeft: number;
  paperWidth: number;
  /** What the dragged part shows now. */
  left: number;
  right: number;
  /** Left margin it has now, inside its line. */
  margin: number;
  stretch: boolean;
  rows: DragRow[];
};
export type DropTarget = { kind: "stay" } | { kind: "join"; row: number } | { kind: "move"; before: number };

const SNAP = 5;
const clamp = (value: number, max: number) => Math.round(Math.min(Math.max(value, 0), max) * 10) / 10;

/** Where the pointer would drop the part: same place, beside another line, or between lines. */
export function dropTarget(d: DragInfo): DropTarget {
  const own = d.rows.findIndex((row) => row.indexes.includes(d.index));
  if (own < 0) return { kind: "stay" };
  const alone = d.rows[own].indexes.length === 1;
  const over = d.rows.findIndex((row) => d.pointerY >= row.top && d.pointerY <= row.bottom);
  if (over === own) return { kind: "stay" };
  if (over >= 0 && !d.stretch) {
    const row = d.rows[over];
    if (d.pointerX < row.left - 4 || d.pointerX > row.right + 4) return { kind: "join", row: over };
  }
  const found = d.rows.findIndex((row) => d.pointerY < (row.top + row.bottom) / 2);
  const before = found < 0 ? d.rows.length : found;
  return alone && (before === own || before === own + 1) ? { kind: "stay" } : { kind: "move", before };
}

/** Horizontal position after a drag; snaps to left, centre and right when alone on its line. */
function horizontal(block: LayoutBlock, d: DragInfo, alone: boolean): Partial<LayoutBlock> {
  if (Math.abs(d.dx) < 3) return {};
  const pct = (px: number) => clamp((px / d.paperWidth) * 100, MAX_OFFSET_PCT);
  if (d.stretch || !alone) return { x: pct(d.margin + d.dx) };
  const left = d.left - d.paperLeft + d.dx;
  const width = d.right - d.left;
  const align = (value: "left" | "center" | "right"): Partial<LayoutBlock> =>
    (block.type === "title" || block.type === "text" ? { x: 0, textAlign: "", align: value } : { x: 0, textAlign: value });
  if (Math.abs(left + width / 2 - d.paperWidth / 2) <= SNAP) return align("center");
  if (left <= SNAP) return align("left");
  if (left + width >= d.paperWidth - SNAP) return align("right");
  return { x: pct(left) };
}

/** The layout after dropping. */
export function applyDrag(blocks: LayoutBlock[], d: DragInfo): { blocks: LayoutBlock[]; selected: number } {
  const target = dropTarget(d);
  const own = d.rows.find((row) => row.indexes.includes(d.index));
  if (!own) return { blocks, selected: d.index };
  const alone = own.indexes.length === 1;
  const block = blocks[d.index];

  if (target.kind === "stay") {
    const gap = Math.abs(d.dy) >= 3 && alone ? { gap: clamp((block.gap || 0) + d.dy, MAX_GAP_PX) } : {};
    const next = blocks.map((b, i) => (i === d.index ? { ...b, ...horizontal(block, d, alone), ...gap } : b));
    return { blocks: next, selected: d.index };
  }

  // Take it out; if it started its line, the next part on that line becomes the start.
  const rest: LayoutBlock[] = blocks.map((b) => ({ ...b }));
  const [moved] = rest.splice(d.index, 1);
  if (!moved.sameRow && !alone) {
    const heir = rest[own.indexes.find((i) => i !== d.index)! - (own.indexes.find((i) => i !== d.index)! > d.index ? 1 : 0)];
    heir.sameRow = false;
    heir.gap = moved.gap;
  }
  const shift = (i: number) => (i > d.index ? i - 1 : i);

  if (target.kind === "join") {
    const row = d.rows[target.row];
    const onLeft = d.pointerX < row.left;
    const at = onLeft ? shift(row.indexes[0]) : shift(row.indexes[row.indexes.length - 1]) + 1;
    const joined: LayoutBlock = { ...moved, x: 0, gap: 0, sameRow: !onLeft };
    if (onLeft) {
      joined.gap = rest[at].gap;
      rest[at] = { ...rest[at], sameRow: true, gap: 0 };
    }
    // Beside another part: push it to the side it was dropped on.
    if (!d.stretch) {
      if (joined.type === "title" || joined.type === "text") joined.align = onLeft ? "left" : "right";
      else joined.textAlign = onLeft ? "left" : "right";
    }
    rest.splice(at, 0, joined);
    return { blocks: rest, selected: at };
  }

  const after = d.rows[target.before];
  const at = after ? shift(after.indexes[0]) : rest.length;
  rest.splice(at, 0, { ...moved, sameRow: false, gap: 0, ...horizontal(block, d, true) });
  return { blocks: rest, selected: at };
}

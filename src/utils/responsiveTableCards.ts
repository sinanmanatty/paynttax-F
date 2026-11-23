/**
 * Phone card layout for plain <table> lists.
 *
 * Add the `rt-cards` class to a <table>; below the md breakpoint index.css
 * hides its header and shows each row as a card, with every cell prefixed by
 * its column title. The titles come from the table's last header row and are
 * copied onto each body cell as `data-label`, so table markup does not need
 * per-cell labels. A cell that already has `data-label` keeps it.
 */

const LABEL_ATTR = "data-label";
const AUTO_ATTR = "data-label-auto";

function headerLabels(table: HTMLTableElement): string[] {
  const rows = table.tHead?.rows;
  if (!rows || rows.length === 0) return [];
  const labels: string[] = [];
  for (const cell of Array.from(rows[rows.length - 1].cells)) {
    const text = (cell.textContent ?? "").replace(/\s+/g, " ").trim();
    for (let i = 0; i < Math.max(1, cell.colSpan); i += 1) labels.push(text);
  }
  return labels;
}

export function labelTableCells(table: HTMLTableElement): void {
  const labels = headerLabels(table);
  if (labels.length === 0) return;
  for (const body of Array.from(table.tBodies)) {
    for (const row of Array.from(body.rows)) {
      let col = 0;
      for (const cell of Array.from(row.cells)) {
        const span = Math.max(1, cell.colSpan);
        const authored = cell.hasAttribute(LABEL_ATTR) && !cell.hasAttribute(AUTO_ATTR);
        if (!authored) {
          // A cell spanning several columns (empty state, totals) gets no label.
          const label = span === 1 ? labels[col] ?? "" : "";
          if (cell.getAttribute(LABEL_ATTR) !== label) cell.setAttribute(LABEL_ATTR, label);
          cell.setAttribute(AUTO_ATTR, "");
        }
        col += span;
      }
    }
  }
}

let installed = false;

/** Watches the document and keeps every `table.rt-cards` labelled. */
export function installResponsiveTableCards(root: HTMLElement = document.body): void {
  if (installed || typeof MutationObserver === "undefined") return;
  installed = true;
  let scheduled = false;
  const run = () => {
    scheduled = false;
    root.querySelectorAll<HTMLTableElement>("table.rt-cards").forEach(labelTableCells);
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(run);
  };
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true, characterData: true });
  schedule();
}

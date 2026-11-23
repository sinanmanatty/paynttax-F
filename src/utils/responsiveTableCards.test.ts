import { describe, expect, it } from "vitest";
import { labelTableCells } from "./responsiveTableCards";

function build(html: string): HTMLTableElement {
  const wrap = document.createElement("div");
  wrap.innerHTML = html;
  return wrap.querySelector("table")!;
}

describe("labelTableCells", () => {
  it("copies header titles onto body cells", () => {
    const t = build(
      "<table><thead><tr><th>Date</th><th>Ref</th><th>Amount</th></tr></thead>" +
        "<tbody><tr><td>1</td><td>2</td><td>3</td></tr></tbody></table>",
    );
    labelTableCells(t);
    const labels = Array.from(t.tBodies[0].rows[0].cells).map((c) => c.dataset.label);
    expect(labels).toEqual(["Date", "Ref", "Amount"]);
  });

  it("follows column spans and leaves spanning cells unlabelled", () => {
    const t = build(
      '<table><thead><tr><th colspan="2">Party</th><th>Total</th></tr></thead>' +
        '<tbody><tr><td>a</td><td>b</td><td>c</td></tr><tr><td colspan="3">No rows</td></tr></tbody></table>',
    );
    labelTableCells(t);
    const [r1, r2] = Array.from(t.tBodies[0].rows);
    expect(Array.from(r1.cells).map((c) => c.dataset.label)).toEqual(["Party", "Party", "Total"]);
    expect(r2.cells[0].dataset.label).toBe("");
  });

  it("keeps a label written by the author and updates auto labels", () => {
    const t = build(
      '<table><thead><tr><th>A</th><th>B</th></tr></thead>' +
        '<tbody><tr><td data-label="Custom">1</td><td>2</td></tr></tbody></table>',
    );
    labelTableCells(t);
    t.tHead!.rows[0].cells[1].textContent = "Changed";
    labelTableCells(t);
    const cells = t.tBodies[0].rows[0].cells;
    expect(cells[0].dataset.label).toBe("Custom");
    expect(cells[1].dataset.label).toBe("Changed");
  });
});

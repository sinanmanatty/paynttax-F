import { describe, expect, it } from "vitest";
import { dotMatrixRowHeightPx, planDotMatrixPages } from "./dotMatrixPagination";

// Saved "default" layout: items start at 49%, first field below is sub-total at 80%.
const fields = [
  { id: "customer", y: 28 },
  { id: "invoice", y: 28 },
  { id: "sl", y: 49 },
  { id: "description", y: 49 },
  { id: "qty", y: 49 },
  { id: "rate", y: 49 },
  { id: "amount", y: 49 },
  { id: "amount-in-words", y: 86 },
  { id: "sub-total", y: 80 },
  { id: "grand-total", y: 88 },
];
const plan = (itemCount: number, extra: object = {}) =>
  planDotMatrixPages({ fields, itemCount, paperHeightCm: 28, fontPx: 11, ...extra });

// 28 cm = 1058.27 px; (80% - 49%) = 328.1 px / 18 px rows = 18 rows.
describe("dot-matrix pagination planner", () => {
  it("zero and one item stay single", () => {
    expect(plan(0).status).toBe("single");
    expect(plan(1)).toMatchObject({ status: "single", pageCount: 1 });
  });

  it("exactly filling one page stays single; one more splits in two", () => {
    expect(plan(18)).toMatchObject({ status: "single", pageCount: 1, capacity: 18 });
    expect(plan(19)).toMatchObject({ status: "paged", pageCount: 2, capacity: 18 });
  });

  it("40 and 90 items give the right page counts with no empty trailing page", () => {
    expect(plan(40).pageCount).toBe(3); // 18 + 18 + 4
    expect(plan(90).pageCount).toBe(5); // 5 x 18, no 6th blank page
    expect(plan(91).pageCount).toBe(6);
  });

  it("footer = non-item fields below the item area; header fields are not", () => {
    const p = plan(40);
    if (p.status !== "paged") throw new Error("expected paged");
    expect([...p.footerFieldIds].sort()).toEqual(["amount-in-words", "grand-total", "sub-total"]);
  });

  it("custom paper height changes capacity", () => {
    const p = plan(40, { paperHeightCm: 20 });
    // 20 cm = 755.9 px: (80%-49%) = 234.3 px / 18 = 13 rows
    expect(p).toMatchObject({ status: "paged", capacity: 13, pageCount: 4 });
  });

  it("larger font grows the row height and lowers capacity", () => {
    expect(dotMatrixRowHeightPx(11)).toBe(18);
    expect(dotMatrixRowHeightPx(16)).toBe(24);
    expect(plan(40, { fontPx: 16 })).toMatchObject({ capacity: 13 });
  });

  it("no footer fields: rows run to the page bottom", () => {
    const only = fields.filter((f) => f.y <= 49);
    const p = planDotMatrixPages({ fields: only, itemCount: 100, paperHeightCm: 28, fontPx: 11 });
    // (1058.27 - 518.55) / 18 = 29 rows
    expect(p).toMatchObject({ status: "paged", capacity: 29, pageCount: 4 });
  });

  it("reports an incompatible layout instead of looping", () => {
    const tight = [{ id: "sl", y: 90 }, { id: "description", y: 90 }, { id: "grand-total", y: 90.5 }];
    expect(planDotMatrixPages({ fields: tight, itemCount: 5, paperHeightCm: 28 })).toMatchObject({
      status: "incompatible",
      pageCount: 1,
    });
  });

  it("ledger documents and layouts without item columns are never paginated", () => {
    expect(plan(90, { ledgerDocument: true })).toMatchObject({ status: "single", pageCount: 1 });
    expect(
      planDotMatrixPages({ fields: [{ id: "customer", y: 10 }], itemCount: 90, paperHeightCm: 28 }),
    ).toMatchObject({ status: "single" });
  });

  it("invalid paper height falls back to the default sheet", () => {
    expect(plan(19, { paperHeightCm: "abc" }).pageCount).toBe(2);
  });
});

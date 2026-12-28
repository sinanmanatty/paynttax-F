import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import UnitLines from "../components/print/templates/UnitLines";
import { planDotMatrixPages } from "./dotMatrixPagination";
import { unitPrintLines } from "./unitPrintLines";

describe("device lines on a printed bill", () => {
  it("writes IMEI, serial and warranty of each unit", () => {
    expect(unitPrintLines([
      { imei1: "359999000000018", imei2: "359999000000034", warranty_end: "2027-12-27" },
      { serial_number: "TV-77", warranty_end: null },
    ])).toEqual([
      "IMEI: 359999000000018, IMEI 2: 359999000000034, Warranty till 27-12-2027",
      "S/N: TV-77",
    ]);
  });

  it("adds nothing for ordinary goods", () => {
    expect(unitPrintLines(undefined)).toEqual([]);
    expect(unitPrintLines([])).toEqual([]);
    expect(render(<UnitLines item={{ name: "Rice" }} />).container.innerHTML).toBe("");
  });

  it("shows the lines under the item on a layout", () => {
    const { container } = render(<UnitLines item={{ unitLines: ["S/N: TV-77"] }} />);
    expect(container.querySelector("[data-unit-line]")?.textContent).toBe("S/N: TV-77");
  });

  it("splits dot matrix pages by the rows an item really takes", () => {
    const fields = [{ id: "description", y: 40 }, { id: "total", y: 70 }];
    const one = planDotMatrixPages({ fields, itemCount: 4, paperHeightCm: 14 });
    const tall = planDotMatrixPages({ fields, itemCount: 4, paperHeightCm: 14, rowsPerItem: 4 });
    expect(one.status).toBe("single");
    expect(tall.pageCount).toBeGreaterThan(1);
  });
});

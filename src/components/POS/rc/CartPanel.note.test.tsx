// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import CartPanel from "./CartPanel";

afterEach(cleanup);

const line = { line_key: "a", product_id: 1, product_name: "Coca Cola", qty: 1, rate: 40, discount_pct: 0, tax_pct: 0, sentToKot: false };
const props = (over: object = {}, l: object = {}) =>
  ({
    cart: [{ ...line, ...l }],
    orderTypes: [], activeOrderType: null, onOrderTypeChange: () => {}, onUpdateQty: () => {}, onRemoveLine: () => {},
    discountAmount: 0, onDiscountClick: () => {}, splitMode: false, onToggleSplit: () => {}, customerName: null,
    onCustomerClick: () => {}, itemStatusById: {}, ...over,
  }) as unknown as React.ComponentProps<typeof CartPanel>;

describe("per-item kitchen note", () => {
  it("+ Note opens chips; tapping Cold sets the note", () => {
    const onLineNoteChange = vi.fn();
    render(<CartPanel {...props({ onLineNoteChange })} />);
    fireEvent.click(screen.getByRole("button", { name: "Add note Coca Cola" }));
    fireEvent.click(screen.getByRole("button", { name: "Cold" }));
    expect(onLineNoteChange).toHaveBeenCalledWith("a", "Cold");
  });
  it("a second chip joins the first; tapping an active chip removes it", () => {
    const onLineNoteChange = vi.fn();
    render(<CartPanel {...props({ onLineNoteChange }, { specification: "Cold" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit note Coca Cola" }));
    fireEvent.click(screen.getByRole("button", { name: "No ice" }));
    expect(onLineNoteChange).toHaveBeenLastCalledWith("a", "Cold, No ice");
    fireEvent.click(screen.getByRole("button", { name: "Cold" }));
    expect(onLineNoteChange).toHaveBeenLastCalledWith("a", "");
  });
  it("closing the bar leaves only the icon; the note text is not shown on the row", () => {
    render(<CartPanel {...props({ onLineNoteChange: vi.fn() }, { specification: "Cold" })} />);
    expect(screen.queryByTestId("line-note-editor")).toBeNull();
    expect(screen.queryByText(/Cold/)).toBeNull();
    const icon = screen.getByRole("button", { name: "Edit note Coca Cola" });
    expect(icon.getAttribute("title")).toBe("Note: Cold");
    fireEvent.click(icon);
    expect(screen.getByTestId("line-note-editor")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByTestId("line-note-editor")).toBeNull();
  });
  it("a line with no note shows a plain add icon; a sent line's icon is read-only", () => {
    const { unmount } = render(<CartPanel {...props({ onLineNoteChange: vi.fn() })} />);
    expect(screen.getByRole("button", { name: "Add note Coca Cola" }).getAttribute("title")).toBe("Add kitchen note");
    unmount();
    render(<CartPanel {...props({ onLineNoteChange: vi.fn() }, { sentToKot: true, specification: "Cold" })} />);
    expect((screen.getByRole("button", { name: "Edit note Coca Cola" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("a sent line without a note shows no icon", () => {
    render(<CartPanel {...props({ onLineNoteChange: vi.fn() }, { sentToKot: true })} />);
    expect(screen.queryByTestId("line-note")).toBeNull();
  });
});

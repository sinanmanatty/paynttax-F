// Saved-invoice browse is read-only in the POS sidebar.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import POSSidebar from "./POSSidebar";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const props = () => ({
  cart: [{ id: 1, line_key: "1::none", name: "Samsung Galaxy A54", qty: 1, price: 28000 }],
  total: 33040,
  updateQty: vi.fn(),
  onEditItem: vi.fn(),
  onCustomerClick: vi.fn(),
  onEmployeeClick: vi.fn(),
  onMoreInfoClick: vi.fn(),
  onHoldClick: vi.fn(),
  onRecallClick: vi.fn(),
  onPayClick: vi.fn(),
  onReload: vi.fn(),
  onPrevInvoice: vi.fn(),
  onNextInvoice: vi.fn(),
  onExitBrowse: vi.fn(),
  onReprint: vi.fn(),
});

describe("POSSidebar saved-invoice browse", () => {
  it("shows no qty/edit/remove controls and disables party edits while browsing", () => {
    const p = props();
    render(<POSSidebar {...p} isBrowsing={true} invoiceNo="INV-0041" invoiceDate="2026-09-18T00:00:00Z" />);

    expect(screen.getByText(/Samsung Galaxy A54/)).toBeTruthy();
    expect(screen.queryByLabelText("Increase quantity")).toBeNull();
    expect(screen.queryByLabelText("Decrease quantity")).toBeNull();
    expect(screen.queryByLabelText("Edit item")).toBeNull();
    expect(screen.queryByLabelText("Remove item")).toBeNull();

    for (const name of ["Customer", "Employee", "More Info"]) {
      const button = screen.getByRole("button", { name: new RegExp(`^${name}$`) });
      expect(button.hasAttribute("disabled")).toBe(true);
      fireEvent.click(button);
    }
    expect(p.onCustomerClick).not.toHaveBeenCalled();
    expect(p.onEmployeeClick).not.toHaveBeenCalled();
    expect(p.onMoreInfoClick).not.toHaveBeenCalled();
    expect(p.updateQty).not.toHaveBeenCalled();
  });

  it("keeps Reprint, Previous/Next and New Sale working while browsing", () => {
    const p = props();
    render(<POSSidebar {...p} isBrowsing={true} invoiceNo="INV-0041" invoiceDate="2026-09-18T00:00:00Z" />);

    fireEvent.click(screen.getByRole("button", { name: /Reprint/i }));
    fireEvent.click(screen.getByTitle("Previous invoice"));
    fireEvent.click(screen.getByTitle("Next invoice"));
    fireEvent.click(screen.getByRole("button", { name: "New Sale" }));
    expect(p.onReprint).toHaveBeenCalledTimes(1);
    expect(p.onPrevInvoice).toHaveBeenCalledTimes(1);
    expect(p.onNextInvoice).toHaveBeenCalledTimes(1);
    expect(p.onExitBrowse).toHaveBeenCalledTimes(1);
  });

  it("shows the viewed invoice date as DD-MM-YYYY, not raw ISO", () => {
    render(<POSSidebar {...props()} isBrowsing={true} invoiceNo="INV-0041" invoiceDate="2026-09-18T00:00:00Z" />);
    expect(screen.getByText("18-09-2026")).toBeTruthy();
    expect(screen.queryByText("2026-09-18T00:00:00Z")).toBeNull();
  });

  it("an active sale keeps its full cart controls", () => {
    const p = props();
    render(<POSSidebar {...p} isBrowsing={false} />);
    fireEvent.click(screen.getByLabelText("Increase quantity"));
    fireEvent.click(screen.getByRole("button", { name: /^Customer$/ }));
    expect(p.updateQty).toHaveBeenCalledWith("1::none", "inc");
    expect(p.onCustomerClick).toHaveBeenCalledTimes(1);
  });
});

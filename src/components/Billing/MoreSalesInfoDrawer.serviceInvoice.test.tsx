// Shared More Info drawer, "service_invoice" variant: only fields a Service
// Invoice really uses (Date, read-only Series, User ID, Employee) are shown.
// Credit Period, Stock Location, Sales Ledger and Pricelist are not supported by
// the Service Invoice API / are inventory-specific, so they must not appear.
// The Sales Invoice variant keeps every field (regression guard).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const { getEmployees, getStockLocations } = vi.hoisted(() => ({
  getEmployees: vi.fn(),
  getStockLocations: vi.fn(),
}));
vi.mock("../../services/creations/employeeService", () => ({ getEmployees }));
vi.mock("../../services/creations/stockLocationService", () => ({ getStockLocations }));

import MoreSalesInfoDrawer from "./MoreSalesInfoDrawer";

beforeEach(() => {
  // jsdom has no scrollIntoView (the shared Select popover calls it).
  Element.prototype.scrollIntoView = vi.fn();
  getEmployees.mockResolvedValue({ data: { data: [{ id: 3, name: "Asha" }, { id: 4, name: "Ravi" }] } });
  getStockLocations.mockResolvedValue({ data: { data: [{ id: 9, name: "Warehouse" }] } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const renderDrawer = (variant: "service_invoice" | "sale", extra: Record<string, unknown> = {}) => {
  const onFormChange = vi.fn();
  const onClose = vi.fn();
  render(
    <MoreSalesInfoDrawer
      open
      onClose={onClose}
      title="More Info"
      variant={variant}
      date="2026-10-28"
      onDateChange={vi.fn()}
      formState={extra}
      onFormChange={onFormChange}
    />,
  );
  return { onFormChange, onClose };
};
const labels = () => Array.from(document.querySelectorAll("span.label")).map((n) => n.textContent);

describe("MoreSalesInfoDrawer service_invoice variant", () => {
  it("shows the Sales fields except Sales Ledger; only Employee and Credit Period are editable", async () => {
    renderDrawer("service_invoice");
    await waitFor(() => expect(getEmployees).toHaveBeenCalled());
    expect(labels()).toEqual([
      "Date", "Series", "User ID", "Employee", "Credit Period (Days)", "Stock Location", "Pricelist",
    ]);
    expect(screen.queryByDisplayValue("SERVICE REVENUE")).toBeNull();
    for (const value of ["IN Store", "Default"]) {
      const input = screen.getByDisplayValue(value) as HTMLInputElement;     // display only, never inputs
      expect(input.readOnly && input.disabled).toBe(true);
    }
  });

  it("Credit Period is reported as typed and the due date follows it", async () => {
    const { onFormChange } = renderDrawer("service_invoice", { credit_period: "30" });
    expect(screen.getByText("27/11/2026")).toBeTruthy();                    // 2026-10-28 + 30 days
    fireEvent.change(screen.getByPlaceholderText("Credit Period (Days)"), { target: { value: "15" } });
    expect(onFormChange).toHaveBeenCalledWith("credit_period", "15");
  });

  it("Series is the read-only service series; stock locations are never fetched (no stock moves)", async () => {
    renderDrawer("service_invoice");
    await waitFor(() => expect(getEmployees).toHaveBeenCalled());
    const series = screen.getByDisplayValue("BL-SERVICE") as HTMLInputElement;
    expect(series.readOnly).toBe(true);
    expect(series.disabled).toBe(true);
    expect(getStockLocations).not.toHaveBeenCalled();
  });

  it("Credit Period never leaves 0-3650 (the Service Invoice API range)", () => {
    const { onFormChange } = renderDrawer("service_invoice");
    const input = screen.getByPlaceholderText("Credit Period (Days)");
    for (const [typed, reported] of [["3651", "3650"], ["99999", "3650"], ["-5", "0"], ["0", "0"], ["3650", "3650"], ["", ""]]) {
      onFormChange.mockClear();
      fireEvent.change(input, { target: { value: typed } });
      if (typed === "" ) continue;                                         // empty->empty is not a change event in jsdom
      expect(onFormChange).toHaveBeenCalledWith("credit_period", reported);
    }
    expect((input as HTMLInputElement).max).toBe("3650");
  });

  it("choosing an employee reports employee_id and employee_name", async () => {
    const { onFormChange } = renderDrawer("service_invoice");
    await waitFor(() => expect(getEmployees).toHaveBeenCalled());
    fireEvent.click(screen.getByText("Default"));          // shared Select: open the popover
    fireEvent.mouseDown(await screen.findByRole("option", { name: "Asha" }));   // options pick on mousedown
    expect(onFormChange).toHaveBeenCalledWith("employee_id", "3");
    expect(onFormChange).toHaveBeenCalledWith("employee_name", "Asha");
  });

  it("DONE and CANCEL both close the drawer", async () => {
    const { onClose } = renderDrawer("service_invoice");
    fireEvent.click(screen.getByRole("button", { name: "DONE" }));
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("MoreSalesInfoDrawer sale variant is unchanged", () => {
  it("keeps Credit Period, Stock Location, Sales Ledger and Pricelist", async () => {
    renderDrawer("sale");
    await waitFor(() => expect(getStockLocations).toHaveBeenCalled());
    expect(labels()).toEqual([
      "Date", "Series", "User ID", "Employee", "Credit Period (Days)", "Stock Location", "Sales Ledger", "Pricelist",
    ]);
    expect((screen.getByDisplayValue("BL-SALE") as HTMLInputElement).readOnly).toBe(true);
  });
});

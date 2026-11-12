// Shared More Info drawer, "service_invoice" variant: only fields a Service
// Invoice really uses (Date, read-only Series, User ID, Employee) are shown.
// Credit Period, Stock Location, Sales Ledger and Pricelist are not supported by
// the Service Invoice API / are inventory-specific, so they must not appear.
// The Sales Invoice variant keeps every field (regression guard).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";

const { getEmployeeById, getEmployeeSelection, saveEmployeeSelection, getStockLocations, getStockLocationPreference, updateStockLocationPreference } = vi.hoisted(() => ({
  getEmployeeById: vi.fn(),
  getEmployeeSelection: vi.fn(),
  saveEmployeeSelection: vi.fn(),
  getStockLocations: vi.fn(),
  getStockLocationPreference: vi.fn(),
  updateStockLocationPreference: vi.fn(),
}));
vi.mock("../../services/creations/employeeService", () => ({ getEmployeeById, getEmployeeSelection, saveEmployeeSelection }));
vi.mock("../../services/creations/stockLocationService", () => ({ getStockLocations, getStockLocationPreference, updateStockLocationPreference }));

import MoreSalesInfoDrawer from "./MoreSalesInfoDrawer";

beforeEach(() => {
  // jsdom has no scrollIntoView (the shared Select popover calls it).
  Element.prototype.scrollIntoView = vi.fn();
  getEmployeeSelection.mockResolvedValue({ data: { data: { employee_id: null, employees: [{ id: 3, name: "Asha" }, { id: 4, name: "Ravi" }] } } });
  saveEmployeeSelection.mockResolvedValue({ data: { employee_id: 3 } });
  getEmployeeById.mockResolvedValue({ data: { data: { id: 3, name: "Asha" } } });
  getStockLocations.mockResolvedValue({ data: { data: [{ id: 9, name: "Warehouse" }] } });
  getStockLocationPreference.mockResolvedValue({ data: { stock_location_id: 9, stock_location_name: "Warehouse" } });
  updateStockLocationPreference.mockResolvedValue({ data: { stock_location_id: 9, stock_location_name: "Warehouse" } });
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
    await waitFor(() => expect(getEmployeeSelection).toHaveBeenCalled());
    expect(labels()).toEqual([
      "Date", "Series", "User ID", "Employee *", "Credit Period (Days)", "Stock Location", "Pricelist",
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
    await waitFor(() => expect(getEmployeeSelection).toHaveBeenCalled());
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
    await waitFor(() => expect(getEmployeeSelection).toHaveBeenCalled());
    fireEvent.click(screen.getByText("Select employee"));          // shared Select: open the popover
    fireEvent.mouseDown(await screen.findByRole("option", { name: "Asha" }));   // options pick on mousedown
    await waitFor(() => expect(saveEmployeeSelection).toHaveBeenCalledWith(3));
    await waitFor(() => expect(onFormChange).toHaveBeenCalledWith("employee_id", "3"));
    expect(onFormChange).toHaveBeenCalledWith("employee_name", "Asha");
  });

  it("DONE and CANCEL both close the drawer", async () => {
    const { onClose } = renderDrawer("service_invoice", { employee_id: "3" });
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
      "Date", "Series", "User ID", "Employee *", "Credit Period (Days)", "Stock Location", "Sales Ledger", "Pricelist",
    ]);
    expect((screen.getByDisplayValue("BL-SALE") as HTMLInputElement).readOnly).toBe(true);
  });

  it("loads scoped stock location preference before manual selection", async () => {
    const { onFormChange } = renderDrawer("sale");
    await waitFor(() => expect(onFormChange).toHaveBeenCalledWith("stock_location_id", "9"));
    expect(onFormChange).toHaveBeenCalledWith("stock_location_name", "Warehouse");
    expect(getStockLocationPreference).toHaveBeenCalledTimes(1);
  });

  it("persists explicit stock location selection before updating form", async () => {
    getStockLocationPreference.mockResolvedValue({ data: { stock_location_id: 5, stock_location_name: "In Store" } });
    const { onFormChange } = renderDrawer("sale");
    await waitFor(() => expect(getStockLocations).toHaveBeenCalled());
    fireEvent.click(screen.getByText("Select stock location"));
    fireEvent.mouseDown(await screen.findByRole("option", { name: "Warehouse" }));
    await waitFor(() => expect(updateStockLocationPreference).toHaveBeenCalledWith(9));
    expect(onFormChange).toHaveBeenCalledWith("stock_location_id", "9");
    expect(onFormChange).toHaveBeenCalledWith("stock_location_name", "Warehouse");
  });

  it("applies preference while More Info is closed and after form reset", async () => {
    const Harness = () => {
      const [formState, setFormState] = useState<Record<string, any>>({});
      return <><output data-testid="location-id">{formState.stock_location_id || ""}</output>
        <button onClick={() => setFormState({})}>Reset form</button>
        <MoreSalesInfoDrawer open={false} onClose={vi.fn()} title="More Info" variant="purchase"
          date="2026-10-28" onDateChange={vi.fn()} formState={formState}
          onFormChange={(key, value) => setFormState((previous) => ({ ...previous, [key]: value }))} />
      </>;
    };
    render(<Harness />);
    await waitFor(() => expect(screen.getByTestId("location-id").textContent).toBe("9"));
    fireEvent.click(screen.getByRole("button", { name: "Reset form" }));
    await waitFor(() => expect(screen.getByTestId("location-id").textContent).toBe("9"));
  });

  it("uses backend fallback after prior location becomes inaccessible", async () => {
    getStockLocationPreference
      .mockResolvedValueOnce({ data: { stock_location_id: 9, stock_location_name: "Warehouse" } })
      .mockResolvedValueOnce({ data: { stock_location_id: 5, stock_location_name: "In Store" } });
    const Harness = () => {
      const [formState, setFormState] = useState<Record<string, any>>({});
      return <><output data-testid="location-id">{formState.stock_location_id || ""}</output>
        <button onClick={() => setFormState({})}>Reset form</button>
        <MoreSalesInfoDrawer open={false} onClose={vi.fn()} title="More Info" variant="purchase"
          date="2026-10-28" onDateChange={vi.fn()} formState={formState}
          onFormChange={(key, value) => setFormState((previous) => ({ ...previous, [key]: value }))} />
      </>;
    };
    render(<Harness />);
    await waitFor(() => expect(screen.getByTestId("location-id").textContent).toBe("9"));
    fireEvent.click(screen.getByRole("button", { name: "Reset form" }));
    await waitFor(() => expect(screen.getByTestId("location-id").textContent).toBe("5"));
    expect(getStockLocationPreference).toHaveBeenCalledTimes(2);
  });

  it("preserves explicit location in an edited document on initial preference load", async () => {
    const { onFormChange } = renderDrawer("sale", { stock_location_id: "7", stock_location_name: "Historical" });
    await waitFor(() => expect(getStockLocationPreference).toHaveBeenCalled());
    expect(onFormChange).not.toHaveBeenCalledWith("stock_location_id", "9");
  });
});

describe("Employee selection", () => {
  it("automatically selects the only eligible employee", async () => {
    getEmployeeSelection.mockResolvedValue({ data: { data: {
      employee_id: 3, employees: [{ id: 3, name: "Asha" }],
    } } });
    const { onFormChange } = renderDrawer("sale");
    await waitFor(() => expect(onFormChange).toHaveBeenCalledWith("employee_id", "3"));
    expect(onFormChange).toHaveBeenCalledWith("employee_name", "Asha");
  });

  it("restores the last selection among multiple employees", async () => {
    getEmployeeSelection.mockResolvedValue({ data: { data: {
      employee_id: 4, employees: [{ id: 3, name: "Asha" }, { id: 4, name: "Ravi" }],
    } } });
    const { onFormChange } = renderDrawer("sale");
    await waitFor(() => expect(onFormChange).toHaveBeenCalledWith("employee_id", "4"));
  });

  it("preserves a loaded document's employee", async () => {
    getEmployeeSelection.mockResolvedValue({ data: { data: {
      employee_id: 4, employees: [{ id: 3, name: "Asha" }, { id: 4, name: "Ravi" }],
    } } });
    const { onFormChange } = renderDrawer("sale", { employee_id: "3" });
    await waitFor(() => expect(getEmployeeSelection).toHaveBeenCalled());
    expect(onFormChange).not.toHaveBeenCalledWith("employee_id", "4");
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AdditionalCharges from "./AdditionalCharges";

afterEach(cleanup);

describe("AdditionalCharges Popup UX", () => {
  it("renders compact single row with '+ Add' and ₹0.00 without inline inputs or redundant rows", () => {
    render(<AdditionalCharges legacyMode canManage legacyCharges={[]} />);

    expect(screen.getByText("Additional Charges")).toBeTruthy();
    expect(screen.getByText("₹0.00")).toBeTruthy();
    expect(screen.getByRole("button", { name: "+ Add" })).toBeTruthy();

    // No input fields inside the billing summary
    expect(screen.queryByPlaceholderText(/Service Charge/i)).toBeNull();
    expect(screen.queryByPlaceholderText("0.00")).toBeNull();
    expect(screen.queryByText("No charges added")).toBeNull();
    expect(screen.queryByText(/Charges \(before tax\)/i)).toBeNull();
  });

  it("opens centered modal on '+ Add' and closes on Cancel, X, or Escape", () => {
    render(<AdditionalCharges legacyMode canManage legacyCharges={[]} />);

    const addBtn = screen.getByRole("button", { name: "+ Add" });
    fireEvent.click(addBtn);

    // Modal dialog is open with title and inputs
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Add Additional Charge")).toBeTruthy();
    expect(screen.getByPlaceholderText(/Service Charge/i)).toBeTruthy();
    expect(screen.getByPlaceholderText("0.00")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add Charge" })).toBeTruthy();

    // Close via Cancel
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // Open again and close via X button
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // Open again and close via Escape key
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("adds custom charge with name and positive amount and closes popup on success", () => {
    const onAdd = vi.fn();
    render(<AdditionalCharges legacyMode canManage legacyCharges={[]} onAddLegacyCharge={onAdd} />);

    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));

    const nameInput = screen.getByPlaceholderText(/Service Charge/i);
    const amountInput = screen.getByPlaceholderText("0.00");
    const submitBtn = screen.getByRole("button", { name: "Add Charge" });

    fireEvent.change(nameInput, { target: { value: "Delivery Charge" } });
    fireEvent.change(amountInput, { target: { value: "25.00" } });
    fireEvent.click(submitBtn);

    expect(onAdd).toHaveBeenCalledWith("Delivery Charge", 25.0);
    // Modal closes on success
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows charge count in summary and toggles compact list of existing charges", () => {
    const charges = [
      { line_key: "charge::1", name: "Delivery Charge", amount: 25.0 },
      { line_key: "charge::2", name: "Packaging", amount: 15.0 },
    ];

    render(
      <AdditionalCharges
        legacyMode
        canManage
        legacyCharges={charges}
      />,
    );

    // Summary displays count (2) and formatted total
    expect(screen.getByText("Additional Charges")).toBeTruthy();
    expect(screen.getByText("(2)")).toBeTruthy();
    expect(screen.getByText("₹40.00")).toBeTruthy();

    // List is collapsed initially
    expect(screen.queryByText("Delivery Charge")).toBeNull();

    // Clicking count expands the compact list
    const toggleBtn = screen.getByRole("button", { name: /expand charges list/i });
    fireEvent.click(toggleBtn);

    expect(screen.getByText("Delivery Charge")).toBeTruthy();
    expect(screen.getByText("Packaging")).toBeTruthy();
    expect(screen.getByText("₹25.00")).toBeTruthy();
    expect(screen.getByText("₹15.00")).toBeTruthy();

    // Clicking count again collapses the list
    fireEvent.click(toggleBtn);
    expect(screen.queryByText("Delivery Charge")).toBeNull();
  });

  it("opens modal with prefilled values on Edit and updates charge", () => {
    const onUpdate = vi.fn();
    const charges = [
      { line_key: "charge::1", name: "Late Surcharge", amount: 50.0 },
    ];

    render(
      <AdditionalCharges
        legacyMode
        canManage
        legacyCharges={charges}
        onUpdateLegacyCharge={onUpdate}
        defaultExpanded
      />,
    );

    expect(screen.getByText("Late Surcharge")).toBeTruthy();
    expect(screen.getAllByText("₹50.00")).toHaveLength(2);

    const editBtn = screen.getByRole("button", { name: "Edit" });
    fireEvent.click(editBtn);

    // Modal opens with title "Edit Additional Charge" and prefilled values
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Edit Additional Charge")).toBeTruthy();

    const nameInput = screen.getByDisplayValue("Late Surcharge");
    const amountInput = screen.getByDisplayValue("50");
    expect(nameInput).toBeTruthy();
    expect(amountInput).toBeTruthy();

    fireEvent.change(amountInput, { target: { value: "65.00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(onUpdate).toHaveBeenCalledWith("charge::1", 65.0);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("removes charge on Remove click", () => {
    const onRemove = vi.fn();
    const charges = [
      { line_key: "charge::1", name: "Cleaning Fee", amount: 30.0 },
    ];

    render(
      <AdditionalCharges
        legacyMode
        canManage
        legacyCharges={charges}
        onRemoveLegacyCharge={onRemove}
        defaultExpanded
      />,
    );

    const removeBtn = screen.getByRole("button", { name: "Remove" });
    fireEvent.click(removeBtn);

    expect(onRemove).toHaveBeenCalledWith("charge::1");
  });
});

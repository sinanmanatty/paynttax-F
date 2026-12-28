// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdditionalCharges from "./AdditionalCharges";

const svc = vi.hoisted(() => ({
  addPosCharge: vi.fn(),
  createPosChargeType: vi.fn(),
  listPosChargeTypes: vi.fn(),
  updatePosCharge: vi.fn(),
}));
vi.mock("../../../services/billing/posOrderService", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  addPosCharge: svc.addPosCharge,
  createPosChargeType: svc.createPosChargeType,
  listPosChargeTypes: svc.listPosChargeTypes,
  updatePosCharge: svc.updatePosCharge,
}));

const ct = (o: Record<string, unknown>) => ({
  id: 1, code: "X", name: "X", kind: "other", default_amount: "0.00", tax_id: 14,
  tax_exempt: false, accounting_treatment: "income", revenue_ledger_id: 175, auto_apply_modes: [], suggest_modes: [],
  is_active: true, configured: true, tax_label: "GST 5%", tax_rate: 5, tax_inclusive: false, ...o,
});

afterEach(cleanup);

describe("AdditionalCharges: save a new charge for later orders", () => {
  it("a charge that fails after its type was saved is tried again without a second type", async () => {
    const other = ct({ id: 5, name: "Other" });
    svc.listPosChargeTypes.mockResolvedValue([other]);
    svc.createPosChargeType.mockResolvedValue(ct({ id: 9, name: "Candle" }));
    const order = { id: 3, version: 7, status: "open", charges: [] };
    svc.addPosCharge.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ...order, version: 8 });
    render(<AdditionalCharges order={order as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect(svc.listPosChargeTypes).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    fireEvent.change(await screen.findByPlaceholderText(/Service Charge/i), { target: { value: "Candle" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "20" } });
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Add Charge" }));
    await waitFor(() => expect(svc.addPosCharge).toHaveBeenCalledTimes(1));
    expect(svc.createPosChargeType.mock.calls[0][0]).toMatchObject({ name: "Candle", tax_id: 14, revenue_ledger_id: 175 });

    await waitFor(() => expect((screen.getByRole("button", { name: "Add Charge" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Add Charge" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(svc.createPosChargeType).toHaveBeenCalledTimes(1);
    expect(svc.addPosCharge).toHaveBeenLastCalledWith(3, 9, 7, "20", "Candle");
  });
});

describe("AdditionalCharges: a fee collected for others", () => {
  it("comes with its name and amount, says it is not sales, and a charge saved from it stays a fee", async () => {
    const fee = ct({ id: 6, name: "Municipality Fee", default_amount: "7.00", accounting_treatment: "liability", revenue_ledger_id: 30, tax_id: null, tax_exempt: true, tax_label: null });
    svc.listPosChargeTypes.mockReset().mockResolvedValue([fee]);
    svc.createPosChargeType.mockReset().mockResolvedValue({ ...fee, id: 8, name: "Tourism Fee" });
    svc.addPosCharge.mockReset().mockResolvedValue({ id: 3, version: 8, status: "open", charges: [] });
    const charge = { id: 1, charge_type_id: 6, kind: "other", name: "Municipality Fee", description: null, amount: "7.00", tax_id: null, tax_exempt: true,
      tax_rate: null, accounting_treatment: "liability", revenue_ledger_id: 30, source: "manual", status: "active" };
    render(<AdditionalCharges order={{ id: 3, version: 7, status: "open", charges: [charge] } as never} orderMode="dine_in" canManage defaultExpanded onChange={vi.fn()} ensureOrder={vi.fn()} />);
    expect(screen.getByText(/fee we pay on/)).toBeTruthy();
    await waitFor(() => expect((screen.getByRole("button", { name: "+ Add" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    const name = screen.getByPlaceholderText(/Service Charge/i) as HTMLInputElement;
    expect([name.value, (screen.getByPlaceholderText("0.00") as HTMLInputElement).value]).toEqual(["Municipality Fee", "7"]);
    expect(screen.getByText(/Not counted as sales/)).toBeTruthy();

    fireEvent.change(name, { target: { value: "Tourism Fee" } });
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Add Charge" }));
    await waitFor(() => expect(svc.addPosCharge).toHaveBeenCalledWith(3, 8, 7, "7", "Tourism Fee"));
    expect(svc.createPosChargeType.mock.calls[0][0]).toMatchObject({ name: "Tourism Fee", accounting_treatment: "liability", revenue_ledger_id: 30, tax_exempt: true });
  });
});

describe("AdditionalCharges: name and amount of the picked type", () => {
  it("a type with a default amount fills both in, the free-text one stays empty and is where the dialog opens", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValue([
      ct({ id: 2, name: "Service Charge", default_amount: "10.00" }), ct({ id: 5, name: "Other" }), ct({ id: 6, name: "Fee", accounting_treatment: "liability" })]);
    render(<AdditionalCharges order={{ id: 3, version: 1, status: "open", charges: [] } as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect((screen.getByRole("button", { name: "+ Add" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    const type = screen.getByLabelText("Charge Type") as HTMLSelectElement;
    const typed = () => [screen.getByPlaceholderText(/Service Charge/i), screen.getByPlaceholderText("0.00")].map((i) => (i as HTMLInputElement).value);
    expect([type.value, ...typed()]).toEqual(["5", "", ""]);
    fireEvent.change(type, { target: { value: "2" } });
    expect(typed()).toEqual(["Service Charge", "10"]);
    fireEvent.change(type, { target: { value: "6" } });
    expect(typed()).toEqual(["Fee", ""]);
  });
});

describe("AdditionalCharges: charge types changed elsewhere", () => {
  it("shows a type added after the page opened, and the new default amount", async () => {
    const pack = ct({ id: 1, name: "Packaging", kind: "packaging", default_amount: "5.00" });
    svc.listPosChargeTypes.mockReset().mockResolvedValueOnce([pack])
      .mockResolvedValue([{ ...pack, default_amount: "7.00" }, ct({ id: 2, name: "Service Charge", kind: "service" })]);
    render(<AdditionalCharges order={{ id: 3, version: 1, status: "open", charges: [] } as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect((screen.getByRole("button", { name: "+ Add" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    expect(await screen.findByRole("option", { name: "Service Charge" })).toBeTruthy();
    expect((screen.getByPlaceholderText("0.00") as HTMLInputElement).value).toBe("7");
  });

  it("turns the button on when the first type is set up in another tab", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValueOnce([]).mockResolvedValue([ct({ name: "Other" })]);
    render(<AdditionalCharges order={null} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect(svc.listPosChargeTypes).toHaveBeenCalledTimes(1));
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect((screen.getByRole("button", { name: "+ Add" }) as HTMLButtonElement).disabled).toBe(false));
  });
});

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
    expect((nameInput as HTMLInputElement).disabled).toBe(true);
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

  it("V2: picker lists configured types, prefills Packaging and submits its charge_type_id", async () => {
    svc.listPosChargeTypes.mockResolvedValue([
      ct({ id: 3, code: "OTHER", name: "Other Charge", kind: "other" }),
      ct({ id: 1, code: "PACKAGING", name: "Packaging Charge", kind: "packaging", default_amount: "10.00" }),
      ct({ id: 2, code: "DELIVERY", name: "Delivery Charge", kind: "delivery", default_amount: "30.00", configured: false }),
    ]);
    svc.addPosCharge.mockResolvedValue({ id: 9, version: 2, status: "draft", charges: [] });
    const order = { id: 9, version: 1, status: "draft", charges: [] } as never;
    render(
      <AdditionalCharges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} />,
    );

    const add = await screen.findByRole("button", { name: "+ Add" });
    await waitFor(() => expect((add as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(add);

    const select = screen.getByLabelText("Charge Type") as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.text)).toEqual(["Other Charge", "Packaging Charge"]);

    fireEvent.change(select, { target: { value: "1" } });
    expect((screen.getByLabelText("Charge Name") as HTMLInputElement).value).toBe("Packaging Charge");
    expect(screen.getByDisplayValue("10")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Add Charge" }));
    await waitFor(() => expect(svc.addPosCharge).toHaveBeenCalledWith(9, 1, 1, "10", "Packaging Charge"));
  });

  it("V2: editing a charge sends the new name with the amount", async () => {
    svc.listPosChargeTypes.mockResolvedValue([ct({ id: 3, name: "Other Charge" })]);
    const order = {
      id: 9, version: 4, status: "draft",
      charges: [{ id: 7, charge_type_id: 3, name: "Other Charge", description: "Corkage", amount: "10.00", status: "active" }],
    } as never;
    svc.updatePosCharge.mockResolvedValue(order);
    render(<AdditionalCharges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} defaultExpanded />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByDisplayValue("Corkage"), { target: { value: "Cake cutting" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(svc.updatePosCharge).toHaveBeenCalledWith(9, 7, "10", 4, "Cake cutting"));
  });

  it("V2: a billed charge is marked, left out of the total and cannot be edited or removed", async () => {
    svc.listPosChargeTypes.mockResolvedValue([ct({ id: 3 })]);
    const order = {
      id: 9, version: 5, status: "open",
      charges: [{ id: 7, charge_type_id: 3, name: "Packaging Charge", description: null, amount: "10.00", status: "active", billed: true }],
    } as never;
    render(<AdditionalCharges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} defaultExpanded />);

    expect(await screen.findByText("Billed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    // Header total: the billed 10.00 is not payable again.
    expect(screen.getByTestId("additional-charges").firstElementChild?.textContent).not.toContain("10.00");
  });

  it("V2: + Add stays disabled with a warning when no type is configured", async () => {
    svc.listPosChargeTypes.mockResolvedValue([ct({ id: 1, kind: "packaging", configured: false })]);
    const order = { id: 9, version: 1, status: "draft", charges: [] } as never;
    render(<AdditionalCharges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("button", { name: "+ Add" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("V2: the line shows the tax saved on the charge, not the type's current setup", async () => {
    // The type is taxed now; this charge was added while it was exempt.
    svc.listPosChargeTypes.mockResolvedValue([ct({ id: 3 })]);
    const order = {
      id: 9, version: 2, status: "open",
      charges: [{ id: 7, charge_type_id: 3, name: "Packaging Charge", description: null, amount: "10.00", status: "active", tax_id: null, tax_exempt: true, tax_rate: null }],
    } as never;
    render(<AdditionalCharges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} defaultExpanded />);

    expect(await screen.findByText("Exempt")).toBeTruthy();
    expect(screen.queryByText(/GST 5%/)).toBeNull();
  });
});

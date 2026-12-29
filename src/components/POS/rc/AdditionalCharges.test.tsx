// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { useAuthStore } from "../../../store/authStore";
import AdditionalCharges from "./AdditionalCharges";
import { useChargeTypes } from "./useChargeTypes";

const svc = vi.hoisted(() => ({
  addPosCharge: vi.fn(),
  createPosChargeType: vi.fn(),
  listPosChargeTypes: vi.fn(),
  updatePosCharge: vi.fn(),
  voidPosCharge: vi.fn(),
}));
vi.mock("../../../services/billing/posOrderService", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  addPosCharge: svc.addPosCharge,
  createPosChargeType: svc.createPosChargeType,
  listPosChargeTypes: svc.listPosChargeTypes,
  updatePosCharge: svc.updatePosCharge,
  voidPosCharge: svc.voidPosCharge,
}));

const ct = (o: Record<string, unknown>) => ({
  id: 1, code: "X", name: "X", kind: "other", default_amount: "0.00", tax_id: 14,
  tax_exempt: false, accounting_treatment: "income", revenue_ledger_id: 175, auto_apply_modes: [], suggest_modes: [], auto_modes: [],
  calculation: "fixed", percent: null, basis: "after_discount",
  is_active: true, configured: true, tax_label: "GST 5%", tax_rate: 5, tax_inclusive: false, ...o,
});

/** As on the POS screen, which reads the charge types and hands them down. */
function Charges(props: ComponentProps<typeof AdditionalCharges>) {
  return <AdditionalCharges {...props} chargeTypes={useChargeTypes(true)} />;
}

beforeEach(() => useAuthStore.setState({ role: "admin" }));
afterEach(cleanup);

describe("AdditionalCharges: save a new charge for later orders", () => {
  it("a charge that fails after its type was saved is tried again without a second type", async () => {
    const other = ct({ id: 5, name: "Other" });
    svc.listPosChargeTypes.mockResolvedValue([other]);
    svc.createPosChargeType.mockResolvedValue(ct({ id: 9, name: "Candle" }));
    const order = { id: 3, version: 7, status: "open", charges: [] };
    svc.addPosCharge.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ...order, version: 8 });
    render(<Charges order={order as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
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
    render(<Charges order={{ id: 3, version: 7, status: "open", charges: [charge] } as never} orderMode="dine_in" canManage defaultExpanded onChange={vi.fn()} ensureOrder={vi.fn()} />);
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
    render(<Charges order={{ id: 3, version: 1, status: "open", charges: [] } as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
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

describe("AdditionalCharges: a percentage, and charges added by themselves", () => {
  const service = ct({ id: 4, name: "Service Charge", calculation: "percent", percent: "10", suggest_modes: ["dine_in"], tax_label: "VAT 5%", tax_rate: "5.0" });
  const row = (over: Record<string, unknown> = {}) => ({ id: -4, charge_type_id: 4, kind: "other", name: "Service Charge", description: null, amount: "18", calculation: "percent",
    percent: "10", basis: "after_discount", tax_id: 14, tax_exempt: false, tax_rate: "5.0", tax_inclusive: false, accounting_treatment: "income", source: "auto", status: "active", ...over });
  const button = (name: string) => screen.queryByRole("button", { name }) as HTMLButtonElement | null;

  it("is offered first where it is suggested, and is added without an amount", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValue([ct({ id: 5, name: "Other" }), service]);
    svc.addPosCharge.mockReset().mockResolvedValue({ id: 3, version: 2, status: "open", charges: [] });
    render(<Charges order={{ id: 3, version: 1, status: "open", charges: [] } as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect(button("+ Add")!.disabled).toBe(false));
    fireEvent.click(button("+ Add")!);
    expect((screen.getByLabelText("Charge Type") as HTMLSelectElement).value).toBe("4");
    expect(screen.getByText(/10% of the food after discount, without tax/)).toBeTruthy();
    expect([screen.queryByLabelText("Charge Name"), screen.queryByPlaceholderText("0.00"), screen.queryByRole("checkbox")]).toEqual([null, null, null]);
    fireEvent.click(button("Add Charge")!);
    await waitFor(() => expect(svc.addPosCharge).toHaveBeenCalledExactlyOnceWith(3, 4, 1));
  });

  it("is not offered first again once it is on the bill, nor on another kind of order", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValue([ct({ id: 5, name: "Other" }), service]);
    const order = { id: 3, version: 1, status: "open", charges: [row({ id: 9 })] } as never;
    const { rerender } = render(<Charges order={order} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    const preselected = async () => {
      await waitFor(() => expect(button("+ Add")!.disabled).toBe(false));
      fireEvent.click(button("+ Add")!);
      const { value } = screen.getByLabelText("Charge Type") as HTMLSelectElement;
      fireEvent.click(button("Cancel")!);
      return value;
    };
    expect(await preselected()).toBe("5");
    rerender(<Charges order={{ id: 3, version: 1, status: "open", charges: [] } as never} orderMode="takeaway" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    expect(await preselected()).toBe("5");
  });

  it("shows what will be added before the order exists, and taking it off starts the order first", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValue([service]);
    const opened = { id: 3, version: 1, status: "draft", charges: [row({ id: 70, status: "voided" }), row({ id: 71 })] };
    const gone = { ...opened, version: 2, charges: [] };
    svc.voidPosCharge.mockReset().mockResolvedValue(gone);
    const ensureOrder = vi.fn().mockResolvedValue(opened);
    const onChange = vi.fn();
    render(<Charges order={null} charges={[row()] as never} canManage defaultExpanded onChange={onChange} ensureOrder={ensureOrder} />);
    expect((await screen.findByText(/10% of the food after discount · VAT 5% · 5% excl. · automatic/)).textContent).toBeTruthy();
    expect(screen.getByTestId("additional-charges").firstElementChild?.textContent).toContain("18.00");
    expect(button("Edit")).toBeNull();                                                   // a percentage has no amount to type
    fireEvent.click(button("Remove")!);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(gone));
    expect(ensureOrder).toHaveBeenCalledTimes(1);
    expect(svc.voidPosCharge).toHaveBeenCalledExactlyOnceWith(3, 71, 1, "removed at POS");
  });

  it("shows the order as it is when the server did not add the charge after all", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValue([service]);
    svc.voidPosCharge.mockReset();
    const opened = { id: 3, version: 1, status: "draft", charges: [] };
    const onChange = vi.fn();
    render(<Charges order={null} charges={[row()] as never} canManage defaultExpanded onChange={onChange} ensureOrder={async () => opened as never} />);
    fireEvent.click(button("Remove")!);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(opened));
    expect(svc.voidPosCharge).not.toHaveBeenCalled();
  });

  it("changes the amount of a fixed one for this order, and leaves out the part of a percentage on an earlier bill", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValue([ct({ id: 6, name: "Bag", kind: "packaging", default_amount: "2.00" })]);
    const bag = row({ id: -6, charge_type_id: 6, name: "Bag", amount: "2.00", calculation: "fixed", percent: null });
    const opened = { id: 3, version: 1, status: "draft", charges: [{ ...bag, id: 80 }] };
    svc.updatePosCharge.mockReset().mockResolvedValue(opened);
    render(<Charges order={null} charges={[bag, row({ id: 60, status: "billed", billed: true, amount: "10.00" })] as never} canManage defaultExpanded onChange={vi.fn()}
      ensureOrder={async () => opened as never} />);
    expect(screen.getByText("(1)")).toBeTruthy();
    expect(screen.getByTestId("additional-charges").firstElementChild?.textContent).toMatch(/2\.00$/);
    fireEvent.click(button("Edit")!);
    fireEvent.change(screen.getByDisplayValue("2"), { target: { value: "4" } });
    fireEvent.click(button("Save Changes")!);
    await waitFor(() => expect(svc.updatePosCharge).toHaveBeenCalledExactlyOnceWith(3, 80, "4", 1, "Bag"));
  });

  it("lets only the administrator save a charge for later orders", async () => {
    useAuthStore.setState({ role: "user" });
    svc.listPosChargeTypes.mockReset().mockResolvedValue([ct({ id: 5, name: "Other" })]);
    render(<Charges order={{ id: 3, version: 1, status: "open", charges: [] } as never} canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect(button("+ Add")!.disabled).toBe(false));
    fireEvent.click(button("+ Add")!);
    fireEvent.change(screen.getByLabelText("Charge Name"), { target: { value: "Candle" } });
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});

describe("AdditionalCharges: charge types changed elsewhere", () => {
  it("shows a type added after the page opened, and the new default amount", async () => {
    const pack = ct({ id: 1, name: "Packaging", kind: "packaging", default_amount: "5.00" });
    svc.listPosChargeTypes.mockReset().mockResolvedValueOnce([pack])
      .mockResolvedValue([{ ...pack, default_amount: "7.00" }, ct({ id: 2, name: "Service Charge", kind: "service" })]);
    render(<Charges order={{ id: 3, version: 1, status: "open", charges: [] } as never} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
    await waitFor(() => expect((screen.getByRole("button", { name: "+ Add" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    expect(await screen.findByRole("option", { name: "Service Charge" })).toBeTruthy();
    expect((screen.getByPlaceholderText("0.00") as HTMLInputElement).value).toBe("7");
  });

  it("turns the button on when the first type is set up in another tab", async () => {
    svc.listPosChargeTypes.mockReset().mockResolvedValueOnce([]).mockResolvedValue([ct({ name: "Other" })]);
    render(<Charges order={null} orderMode="dine_in" canManage onChange={vi.fn()} ensureOrder={vi.fn()} />);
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
      <Charges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} />,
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
    render(<Charges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} defaultExpanded />);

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
    render(<Charges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} defaultExpanded />);

    expect(await screen.findByText("Billed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    // Header total: the billed 10.00 is not payable again.
    expect(screen.getByTestId("additional-charges").firstElementChild?.textContent).not.toContain("10.00");
  });

  it("V2: + Add stays disabled with a warning when no type is configured", async () => {
    svc.listPosChargeTypes.mockResolvedValue([ct({ id: 1, kind: "packaging", configured: false })]);
    const order = { id: 9, version: 1, status: "draft", charges: [] } as never;
    render(<Charges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} />);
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
    render(<Charges order={order} canManage onChange={vi.fn()} ensureOrder={async () => order} defaultExpanded />);

    expect(await screen.findByText("Exempt")).toBeTruthy();
    expect(screen.queryByText(/GST 5%/)).toBeNull();
  });
});

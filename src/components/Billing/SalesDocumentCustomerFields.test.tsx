import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SalesDocumentCustomerFields from "./SalesDocumentCustomerFields";

afterEach(cleanup);
const reloadCustomers = vi.fn();
vi.mock("./useCustomers", () => ({
  useCustomers: () => ({
    customers: [{ id: 7, name: "Ameen Supermarket", trn: "TRN7", phone: "555", email: "a@x.com" }],
    reloadCustomers,
  }),
  useCustomerLedgerBalance: () => ({ balance: { customerId: null, status: "idle" } }),
  customerLedgerBalanceTone: () => "",
  formatCustomerLedgerBalance: () => "",
}));
vi.mock("./CustomerCreationDrawer", () => ({
  default: ({ open, onCreated }: any) =>
    open ? (
      <button onClick={() => onCreated({ id: 9, name: "New Co", trn: "T9", phone: "999", email: "n@x.com" })}>create</button>
    ) : null,
}));
vi.mock("../../utils/printCompanyProfile", () => ({ usePrintCompanyProfile: () => ({ country: "IN" }) }));

const setup = (props: Record<string, any> = {}) => {
  const onFormChange = vi.fn();
  render(<SalesDocumentCustomerFields formState={{}} onFormChange={onFormChange} open {...props} />);
  return onFormChange;
};

describe("SalesDocumentCustomerFields", () => {
  it("shows nothing while the header section is closed", () => {
    setup({ open: false });
    expect(screen.queryByText("Customer *")).toBeNull();
  });

  it("fills customer, tax number, phone and email from the chosen customer, and never offers Cash Sale", () => {
    const onFormChange = setup();
    fireEvent.focus(screen.getByPlaceholderText("Type to search"));
    expect(screen.queryByText("Cash Sale")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("Type to search"), { target: { value: "Ameen" } });
    fireEvent.click(screen.getByText("Ameen Supermarket"));
    expect(onFormChange.mock.calls).toEqual([
      ["customer_id", "7"],
      ["customer_name", "Ameen Supermarket"],
      ["trn_no", "TRN7"],
      ["phone", "555"],
      ["email", "a@x.com"],
    ]);
  });

  it("clears every customer field", () => {
    const onFormChange = setup({ formState: { customer_id: "7", customer_name: "Ameen Supermarket" } });
    fireEvent.click(screen.getByRole("button", { name: "" }));
    expect(onFormChange.mock.calls).toEqual([
      ["customer_id", ""],
      ["customer_name", ""],
      ["trn_no", ""],
      ["phone", ""],
      ["email", ""],
    ]);
  });

  it("edits the phone number", () => {
    const onFormChange = setup();
    fireEvent.change(screen.getByPlaceholderText("Phone Number"), { target: { value: "12" } });
    expect(onFormChange).toHaveBeenCalledWith("phone", "12");
  });

  it("shows the tax number and source reference only when asked", () => {
    const { unmount } = render(
      <SalesDocumentCustomerFields formState={{}} onFormChange={vi.fn()} open />,
    );
    expect(screen.queryByText("Quotation Ref")).toBeNull();
    unmount();
    render(
      <SalesDocumentCustomerFields
        formState={{ quotation_no: "QUO-0001", trn_no: "T1" }}
        onFormChange={vi.fn()}
        open
        showTaxNumber
        reference={{ label: "Quotation Ref", value: "QUO-0001", placeholder: "Auto-filled from Quotation" }}
      />,
    );
    expect(screen.getByDisplayValue("QUO-0001")).toHaveProperty("readOnly", true);
    expect(screen.getByDisplayValue("T1")).toBeTruthy();
  });

  it("puts a customer created in the drawer on the form and reloads the list", () => {
    const onFormChange = setup();
    fireEvent.click(screen.getByText("New Customer"));
    fireEvent.click(screen.getByText("create"));
    expect(reloadCustomers).toHaveBeenCalled();
    expect(onFormChange).toHaveBeenCalledWith("customer_id", "9");
    expect(onFormChange).toHaveBeenCalledWith("customer_name", "New Co");
    expect(onFormChange).toHaveBeenCalledWith("phone", "999");
  });
});
